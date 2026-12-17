"""删除实体时不得留下悬空绑定（评审批次发现 C1）。

SQLite 未启用外键约束，`role_permissions` / `user_roles` 上的 ondelete=CASCADE 不生效，
而 SQLite 会**复用刚空出的 rowid**。于是「删权限/删用户 → 留下悬空绑定 →
新建实体恰好拿到同一个 id」会让某个角色/用户凭空获得它从未被授予的权限。
这不只是脏数据，是一次真实的越权授权，必须堵住。

注意：不能只用「悬空绑定计数为 0」来断言 —— id 被复用后计数会变成 0，
而 bug 恰好就藏在那时。所以下面的断言都盯**实际授予结果**。
"""

import pytest
from sqlalchemy import delete, func, select

from src.modules.permission.model import Permission
from src.modules.permission.service import PermissionService
from src.modules.role.model import Role, role_permissions
from src.modules.role.service import RoleService
from src.modules.user.model import User, user_roles
from src.modules.user.service import UserService

pytestmark = pytest.mark.asyncio


async def _codes_for_role(db, role_id: int) -> set[str]:
    rows = (await db.execute(
        select(Permission.code)
        .select_from(role_permissions)
        .join(Permission, Permission.id == role_permissions.c.permission_id)
        .where(role_permissions.c.role_id == role_id)
    )).scalars().all()
    return set(rows)


async def _role_codes_for_user(db, user_id: int) -> set[str]:
    rows = (await db.execute(
        select(Role.code)
        .select_from(user_roles)
        .join(Role, Role.id == user_roles.c.role_id)
        .where(user_roles.c.user_id == user_id)
    )).scalars().all()
    return set(rows)


async def test_deleting_permission_removes_its_role_bindings(db_session):
    svc = PermissionService(db_session)
    perm = Permission(code="custom:thing", name="临时权限")
    db_session.add(perm)
    role = Role(code="probe_role", name="探测角色")
    db_session.add(role)
    await db_session.flush()
    await db_session.execute(
        role_permissions.insert().values(role_id=role.id, permission_id=perm.id))
    await db_session.flush()

    await svc.delete_permission(perm.id)
    await db_session.flush()

    assert await _codes_for_role(db_session, role.id) == set(), \
        "删除权限后，角色仍能读到这个权限"

    # 再建一个全新权限，验证 id 复用时角色不会「继承」旧绑定
    new_perm = Permission(code="user:export", name="用户导出")
    db_session.add(new_perm)
    await db_session.flush()
    assert await _codes_for_role(db_session, role.id) == set(), \
        "新权限复用了被删权限的 id，角色被凭空授予了该权限"


async def test_deleting_role_removes_its_junction_rows(db_session):
    role = Role(code="doomed", name="待删角色")
    db_session.add(role)
    perm = Permission(code="x:read", name="x")
    db_session.add(perm)
    await db_session.flush()
    await db_session.execute(
        role_permissions.insert().values(role_id=role.id, permission_id=perm.id))

    await RoleService(db_session).delete_role(role.id)
    await db_session.flush()

    left = (await db_session.execute(
        select(func.count()).select_from(role_permissions)
        .where(role_permissions.c.role_id == role.id))).scalar()
    assert left == 0, "删除角色后 role_permissions 仍留有该角色的绑定"


async def test_deleting_user_removes_its_role_bindings(db_session):
    role = Role(code="keeper", name="保留角色")
    db_session.add(role)
    await db_session.flush()

    victim = User(username="victim", email="v@e.com", hashed_password="x",
                  is_active=True, is_superuser=False)
    db_session.add(victim)
    await db_session.flush()
    await db_session.execute(
        user_roles.insert().values(user_id=victim.id, role_id=role.id))
    await db_session.flush()
    victim_id = victim.id

    await UserService(db_session).delete_user(victim_id)
    await db_session.flush()

    # 新建用户，检验 id 复用时不会「继承」被删用户的角色
    fresh = User(username="fresh", email="f@e.com", hashed_password="x",
                 is_active=True, is_superuser=False)
    db_session.add(fresh)
    await db_session.flush()

    assert await _role_codes_for_user(db_session, fresh.id) == set(), \
        "新用户复用了被删用户的 id，凭空继承了他的角色"


async def test_seed_does_not_leave_stale_grants_on_other_roles(db_session):
    """种子脚本只能清理「真正悬空」的绑定；已被 id 复用的陈旧绑定无法事后分辨，
    因此这里断言的是：种子跑完后，非预置角色不会凭空拿到权限。"""
    from init_data import seed_auth
    from src.core.permission_codes import PERMISSION_CODES

    role = Role(code="stale_holder", name="陈旧持有者")
    db_session.add(role)
    await db_session.flush()
    await seed_auth(db_session)

    codes = await _codes_for_role(db_session, role.id)
    assert codes == set(), f"非预置角色凭空获得权限: {codes}"
    assert len(PERMISSION_CODES) == 49
