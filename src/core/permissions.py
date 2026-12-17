"""RBAC 授权核心：权限集计算与权限校验依赖。

设计要点（见 docs/prd/PROJECT_SPEC_V2.md §2.5.3）：
- 用户的有效权限 = 其全部角色所拥有权限码的并集；超管不参与计算，直接绕过。
- 每次请求查库而非把权限写进 JWT，换取「权限变更立即生效」。
  代价是每个受保护请求多 2 次 SELECT（角色一次、权限一次，由 selectin 自动触发）。
"""

from fastapi import Depends
from src.core.deps import CurrentUser, get_current_user
from src.core.exceptions import BizException
from src.modules.user.model import User


def get_user_permission_codes(user: User) -> set[str]:
    """计算用户的有效权限码集合。

    超管返回空集 —— 这是刻意的：超管的通行能力来自 User.is_superuser，
    由 require_permission 单独判断，不通过权限码表达。
    """
    if user.is_superuser:
        return set()
    return {p.code for role in user.roles for p in role.permissions}


def require_permission(code: str):
    """依赖工厂：要求当前用户具备指定权限码。

    用法：
        async def endpoint(current: CurrentUser = Depends(require_permission("agent:create"))):
            ...

    未登录 → 401（由 get_current_user 抛出）
    已登录但缺权限 → 403
    """

    async def _checker(current: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if current.is_superuser:
            return current
        if code not in current.permission_codes:
            raise BizException(code=403, message=f"无权限执行该操作（缺少 {code}）")
        return current

    return _checker
