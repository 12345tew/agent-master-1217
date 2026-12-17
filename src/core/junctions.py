"""关联表的显式清理。

**为什么需要这个模块**：SQLite 连接未启用外键约束（`src/infra/database.py` 没有
`PRAGMA foreign_keys`），因此 `role_permissions` / `user_roles` 上声明的
`ondelete="CASCADE"` **不生效**。只删主表行会留下悬空绑定，而 SQLite 会复用
刚空出的 rowid —— 于是新实体一旦拿到同一个 id，那条陈旧绑定就变成了
「它凭空获得了从未被授予的权限」。这不是脏数据问题，是越权问题。

所以凡是要删除 Permission / Role / User 的地方，都要显式调用这里的函数。
"""

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.role.model import role_permissions, user_roles


async def purge_role_permissions(
    db: AsyncSession,
    *,
    permission_id: int | None = None,
    role_id: int | None = None,
) -> None:
    """按权限 id 或角色 id 清理 role_permissions 关联行。"""
    stmt = delete(role_permissions)
    if permission_id is not None:
        stmt = stmt.where(role_permissions.c.permission_id == permission_id)
    if role_id is not None:
        stmt = stmt.where(role_permissions.c.role_id == role_id)
    if permission_id is None and role_id is None:
        raise ValueError("至少要指定 permission_id 或 role_id")
    await db.execute(stmt)


async def purge_user_roles(
    db: AsyncSession,
    *,
    user_id: int | None = None,
    role_id: int | None = None,
) -> None:
    """按用户 id 或角色 id 清理 user_roles 关联行。"""
    stmt = delete(user_roles)
    if user_id is not None:
        stmt = stmt.where(user_roles.c.user_id == user_id)
    if role_id is not None:
        stmt = stmt.where(user_roles.c.role_id == role_id)
    if user_id is None and role_id is None:
        raise ValueError("至少要指定 user_id 或 role_id")
    await db.execute(stmt)
