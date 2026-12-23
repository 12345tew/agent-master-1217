"""require_permission 依赖工厂与 CurrentUser 判定的单元测试。

对应 RBAC-授权模块-plan.md T3 验收：超管放行、有码放行、无码 403。
"""

import pytest

from src.core.deps import CurrentUser
from src.core.exceptions import BizException
from src.core.permissions import require_permission
from src.modules.user.model import User


def _current(*, is_superuser: bool = False, codes: set[str] | None = None) -> CurrentUser:
    user = User(
        id=1, username="u", email="u@example.com", hashed_password="x",
        is_active=True, is_superuser=is_superuser,
    )
    user.roles = []
    return CurrentUser(user=user, permission_codes=set(codes or set()))


@pytest.mark.asyncio
async def test_require_permission_allows_superuser_even_without_codes():
    current = _current(is_superuser=True)
    result = await require_permission("agent:read")(current=current)
    assert result is current


@pytest.mark.asyncio
async def test_require_permission_allows_matching_code():
    current = _current(codes={"agent:read", "tool:read"})
    result = await require_permission("agent:read")(current=current)
    assert result is current


@pytest.mark.asyncio
async def test_require_permission_rejects_missing_code_with_403_and_names_code():
    current = _current(codes={"tool:read"})
    with pytest.raises(BizException) as exc:
        await require_permission("agent:read")(current=current)
    assert exc.value.code == 403
    assert "agent:read" in exc.value.message


@pytest.mark.asyncio
async def test_require_permission_rejects_empty_permissions():
    current = _current()
    with pytest.raises(BizException) as exc:
        await require_permission("user:create")(current=current)
    assert exc.value.code == 403
    assert "user:create" in exc.value.message
