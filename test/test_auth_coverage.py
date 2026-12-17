"""认证覆盖标尺：遍历全部受保护路由，断言无 token 一律被拒。

这是一把「故意全红」的标尺 —— 在 RBAC 改造完成前，本文件几乎全部用例都应当失败，
这正是「73 个端点裸奔」的证明。每完成一个模块的权限挂载，红色就减少一批。
当本文件全绿时，代表所有业务端点都装上了认证护栏。
"""

import re
import pytest
from test.conftest import protected_routes

ROUTES = protected_routes()


def test_route_inventory_is_the_expected_size():
    # PROJECT_SPEC_V2 §1.3：76 个端点 - 3 个公开端点 = 73 个需认证
    assert len(ROUTES) >= 73, f"受保护端点只有 {len(ROUTES)} 个，低于规格的 73"


def _concrete(path: str) -> str:
    """把 /agents/{agent_id} 这类模板路径换成可调用的具体路径。"""
    return re.sub(r"\{[^}]+\}", "1", path)


@pytest.mark.asyncio
@pytest.mark.parametrize("path,method", ROUTES, ids=[f"{m} {p}" for p, m in ROUTES])
async def test_endpoint_rejects_missing_token(client, path, method):
    resp = await client.request(method, _concrete(path))
    body = resp.json()
    assert resp.status_code == 401 or body.get("code") == 401, (
        f"{method} {path} 未拦截未认证请求（status={resp.status_code}, body={body}）"
    )
    assert body.get("data") is None, f"{method} {path} 在未认证时返回了数据"
