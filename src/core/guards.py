"""RBAC 守卫：防止权限体系被自己破坏。

三道守卫对应 PROJECT_SPEC_V2 附录 D.4：
1. 预置角色不可删除 —— 否则角色模板会被删除，权限体系失去参照；
2. 仍被用户持有的角色不可删除 —— 否则这些用户的权限会静默变化；
3. 至少保留一个启用的超级管理员 —— 否则平台彻底失去管理入口。

注意：init_data.py 的「保底提升 admin」只在重跑脚本时生效，而平台被锁死后
未必还有人知道要跑脚本。守卫把这件事从「事后补救」变成「事前不可能发生」。
"""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.exceptions import BizException
from src.core.permission_codes import PRESET_ROLE_CODES
from src.modules.user.model import User, user_roles


def ensure_preset_role_not_deleted(role_code: str) -> None:
    """预置角色（super_admin / admin / operator / viewer）不可删除。"""
    if role_code in PRESET_ROLE_CODES:
        name = PRESET_ROLE_CODES[role_code]
        raise BizException(code=403, message=f"系统预置角色不可删除（{name}）")


async def ensure_role_not_in_use(db: AsyncSession, role_id: int) -> None:
    """仍被用户持有的角色不可删除。"""
    count = (
        await db.execute(
            select(func.count())
            .select_from(user_roles)
            .where(user_roles.c.role_id == role_id)
        )
    ).scalar() or 0
    if count:
        raise BizException(
            code=403,
            message=f"该角色仍被 {count} 个用户持有，请先解除绑定",
        )


async def ensure_superuser_floor(
    db: AsyncSession,
    *,
    changing_user: User,
    deleting: bool = False,
    new_is_superuser: bool | None = None,
    new_is_active: bool | None = None,
) -> None:
    """必须至少保留一个「启用的」超管。

    deleting=True 表示删除该用户；否则用 new_* 参数推演改动后的状态，
    未传则沿用当前值。
    """
    if not changing_user.is_superuser:
        return

    if deleting:
        will_remain_active_superuser = False
    else:
        is_superuser = (
            changing_user.is_superuser if new_is_superuser is None else new_is_superuser
        )
        is_active = changing_user.is_active if new_is_active is None else new_is_active
        will_remain_active_superuser = bool(is_superuser and is_active)

    if will_remain_active_superuser:
        return

    others = (
        await db.execute(
            select(func.count())
            .select_from(User)
            .where(
                User.is_superuser == True,  # noqa: E712
                User.is_active == True,  # noqa: E712
                User.id != changing_user.id,
            )
        )
    ).scalar() or 0

    if others == 0:
        raise BizException(
            code=403,
            message="系统必须保留至少一个启用的超级管理员，该操作已被拒绝",
        )
