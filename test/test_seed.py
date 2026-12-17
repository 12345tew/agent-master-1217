import pytest
from sqlalchemy import select, func
from src.modules.permission.model import Permission
from src.modules.role.model import Role, role_permissions
from src.modules.user.model import User
from src.core.permission_codes import (
    PERMISSION_CODES, PRESET_ROLE_CODES, role_permission_template,
)

pytestmark = pytest.mark.asyncio


async def _codes(db) -> set[str]:
    return set((await db.execute(select(Permission.code))).scalars().all())


async def test_seed_creates_exactly_the_spec_codes(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    assert await _codes(db_session) == set(PERMISSION_CODES)


async def test_seed_is_idempotent(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    before = (await db_session.execute(select(func.count()).select_from(Permission))).scalar()
    await seed_auth(db_session)
    after = (await db_session.execute(select(func.count()).select_from(Permission))).scalar()
    assert before == after == len(PERMISSION_CODES)


async def test_legacy_codes_and_their_bindings_are_cleaned_up(db_session):
    """Review Focus 4：SQLite 未启用外键约束，只删权限行会留下幽灵绑定。"""
    from init_data import seed_auth

    legacy_perm = Permission(code="agent:*", name="Agent管理", description=None)
    legacy_unused = Permission(code="user:update", name="修改用户", description=None)
    db_session.add_all([legacy_perm, legacy_unused])
    await db_session.flush()

    legacy_role = Role(code="legacy_role", name="历史角色")
    legacy_role.permissions = [legacy_perm, legacy_unused]
    db_session.add(legacy_role)
    await db_session.flush()

    await seed_auth(db_session)

    codes = await _codes(db_session)
    assert "agent:*" not in codes
    assert "user:update" not in codes

    orphan = (await db_session.execute(
        select(func.count()).select_from(role_permissions).where(
            role_permissions.c.permission_id.notin_(select(Permission.id)))
    )).scalar()
    assert orphan == 0, f"存在 {orphan} 条指向已删除权限的悬空绑定"


async def test_preset_roles_match_their_templates(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    for role_code in PRESET_ROLE_CODES:
        role = (await db_session.execute(
            select(Role).where(Role.code == role_code))).scalar_one()
        assert {p.code for p in role.permissions} == role_permission_template(role_code), \
            f"{role_code} 的权限绑定与模板不一致"


async def test_custom_role_permissions_survive_reseed(db_session):
    """Review Focus 3：重跑种子不得破坏自建角色的有效授权。"""
    from init_data import seed_auth
    await seed_auth(db_session)

    perm = (await db_session.execute(
        select(Permission).where(Permission.code == "tool:create"))).scalar_one()
    custom = Role(code="custom", name="自建角色")
    custom.permissions = [perm]
    db_session.add(custom)
    await db_session.flush()

    await seed_auth(db_session)

    refreshed = (await db_session.execute(
        select(Role).where(Role.code == "custom"))).scalar_one()
    assert "tool:create" in {p.code for p in refreshed.permissions}


async def test_admin_user_is_superuser_bound_to_super_admin_role(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    admin = (await db_session.execute(
        select(User).where(User.username == "admin"))).scalar_one()
    assert admin.is_superuser is True
    assert "super_admin" in {r.code for r in admin.roles}


async def test_demo_accounts_exist_with_expected_roles(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    expected = {"admin": "super_admin", "operator1": "operator", "viewer1": "viewer"}
    for username, role_code in expected.items():
        user = (await db_session.execute(
            select(User).where(User.username == username))).scalar_one()
        assert role_code in {r.code for r in user.roles}, f"{username} 未绑定 {role_code}"
