"""其余 8 个模块的接口级权限映射。

ENDPOINT_PERMISSIONS 是 (method, path) -> 权限码 的完整表，逐条对照
PROJECT_SPEC_V2 附录 A.1。本文件同时验证三件事：
1. 这 8 个模块的每个受保护端点都在表里（无遗漏）；
2. 43 条强制权限码全部被用到（无死码）；
3. 权限为空集的用户访问任意一个端点都被拒（403）。
"""

import pytest
from test.conftest import protected_routes
from src.core.permission_codes import ENFORCED_CODES

MAPPED_MODULE_PREFIXES = (
    "/api/v1/agents", "/api/v1/knowledge-bases", "/api/v1/prompts",
    "/api/v1/tools", "/api/v1/providers", "/api/v1/models",
    "/api/v1/roles", "/api/v1/permissions", "/api/v1/assistant",
)

ENDPOINT_PERMISSIONS: dict[tuple[str, str], str] = {
    # Agent（10 端点 → 5 码）
    ("POST", "/api/v1/agents"): "agent:create",
    ("GET", "/api/v1/agents"): "agent:read",
    ("GET", "/api/v1/agents/{agent_id}"): "agent:read",
    ("PUT", "/api/v1/agents/{agent_id}"): "agent:update",
    ("DELETE", "/api/v1/agents/{agent_id}"): "agent:delete",
    ("POST", "/api/v1/agents/{agent_id}/start"): "agent:publish",
    ("POST", "/api/v1/agents/{agent_id}/stop"): "agent:publish",
    ("POST", "/api/v1/agents/{agent_id}/publish"): "agent:publish",
    ("GET", "/api/v1/agents/{agent_id}/versions"): "agent:read",
    ("POST", "/api/v1/agents/{agent_id}/rollback"): "agent:publish",

    # 知识库（15 端点 → 6 码）
    ("POST", "/api/v1/knowledge-bases"): "knowledge:create",
    ("GET", "/api/v1/knowledge-bases"): "knowledge:read",
    ("GET", "/api/v1/knowledge-bases/{kb_id}"): "knowledge:read",
    ("PUT", "/api/v1/knowledge-bases/{kb_id}"): "knowledge:update",
    ("PUT", "/api/v1/knowledge-bases/{kb_id}/config"): "knowledge:update",
    ("DELETE", "/api/v1/knowledge-bases/{kb_id}"): "knowledge:delete",
    ("POST", "/api/v1/knowledge-bases/{kb_id}/documents"): "knowledge:upload",
    ("GET", "/api/v1/knowledge-bases/{kb_id}/documents"): "knowledge:read",
    ("DELETE", "/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}"): "knowledge:delete",
    ("POST", "/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/retry"): "knowledge:upload",
    ("GET", "/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/segments"): "knowledge:read",
    ("GET", "/api/v1/knowledge-bases/{kb_id}/segments"): "knowledge:read",
    ("PUT", "/api/v1/knowledge-bases/{kb_id}/segments/{seg_id}"): "knowledge:update",
    ("DELETE", "/api/v1/knowledge-bases/{kb_id}/segments/{seg_id}"): "knowledge:delete",
    ("POST", "/api/v1/knowledge-bases/{kb_id}/retrieval-test"): "knowledge:test",

    # Prompt（8 端点 → 5 码）
    ("POST", "/api/v1/prompts"): "prompt:create",
    ("GET", "/api/v1/prompts"): "prompt:read",
    ("GET", "/api/v1/prompts/{prompt_id}"): "prompt:read",
    ("PUT", "/api/v1/prompts/{prompt_id}"): "prompt:update",
    ("DELETE", "/api/v1/prompts/{prompt_id}"): "prompt:delete",
    ("POST", "/api/v1/prompts/{prompt_id}/publish"): "prompt:publish",
    ("GET", "/api/v1/prompts/{prompt_id}/versions"): "prompt:read",
    ("POST", "/api/v1/prompts/{prompt_id}/rollback"): "prompt:publish",

    # 工具（8 端点 → 5 码）
    ("POST", "/api/v1/tools"): "tool:create",
    ("GET", "/api/v1/tools"): "tool:read",
    ("GET", "/api/v1/tools/{tool_id}"): "tool:read",
    ("PUT", "/api/v1/tools/{tool_id}"): "tool:update",
    ("DELETE", "/api/v1/tools/{tool_id}"): "tool:delete",
    ("POST", "/api/v1/tools/{tool_id}/enable"): "tool:update",
    ("POST", "/api/v1/tools/{tool_id}/disable"): "tool:update",
    ("POST", "/api/v1/tools/{tool_id}/test"): "tool:execute",

    # 供应商（6 端点 → 5 码）
    ("POST", "/api/v1/providers"): "provider:create",
    ("GET", "/api/v1/providers"): "provider:read",
    ("GET", "/api/v1/providers/{provider_id}"): "provider:read",
    ("PUT", "/api/v1/providers/{provider_id}"): "provider:update",
    ("DELETE", "/api/v1/providers/{provider_id}"): "provider:delete",
    ("POST", "/api/v1/providers/{provider_id}/test"): "provider:test",

    # 模型（5 端点 → 4 码）
    ("POST", "/api/v1/models"): "model:create",
    ("GET", "/api/v1/models"): "model:read",
    ("GET", "/api/v1/models/{model_id}"): "model:read",
    ("PUT", "/api/v1/models/{model_id}"): "model:update",
    ("DELETE", "/api/v1/models/{model_id}"): "model:delete",

    # 角色（7 端点 → 5 码）
    ("GET", "/api/v1/roles/search"): "role:read",
    ("POST", "/api/v1/roles"): "role:create",
    ("GET", "/api/v1/roles/{role_id}"): "role:read",
    ("GET", "/api/v1/roles/"): "role:read",
    ("PUT", "/api/v1/roles/{role_id}"): "role:update",
    ("DELETE", "/api/v1/roles/{role_id}"): "role:delete",
    ("PUT", "/api/v1/roles/{role_id}/permissions"): "role:assign-permission",

    # 权限（6 端点 → 4 码）
    ("GET", "/api/v1/permissions/search"): "permission:read",
    ("GET", "/api/v1/permissions/{permission_id}"): "permission:read",
    ("GET", "/api/v1/permissions/"): "permission:read",
    ("POST", "/api/v1/permissions"): "permission:create",
    ("PUT", "/api/v1/permissions/{permission_id}"): "permission:update",
    ("DELETE", "/api/v1/permissions/{permission_id}"): "permission:delete",

    # 智能助手（4 端点 → 1 码）
    ("POST", "/api/v1/assistant/chat"): "assistant:execute",
    ("POST", "/api/v1/assistant/chat/stream"): "assistant:execute",
    ("GET", "/api/v1/assistant/sessions"): "assistant:execute",
    ("GET", "/api/v1/assistant/sessions/{session_id}"): "assistant:execute",
    ("DELETE", "/api/v1/assistant/sessions/{session_id}"): "assistant:execute",
}


def _mapped_routes():
    return [(p, m) for (m, p) in ENDPOINT_PERMISSIONS if p.startswith(MAPPED_MODULE_PREFIXES)]


def test_mapping_covers_every_endpoint_of_these_modules():
    live = {(path, method) for path, method in protected_routes()
            if path.startswith(MAPPED_MODULE_PREFIXES)}
    mapped = {(path, method) for method, path in ENDPOINT_PERMISSIONS}
    missing = live - mapped
    assert not missing, f"这些端点没有在映射表里（会漏挂权限）: {sorted(missing)}"
    assert not (mapped - live), f"映射表里有不存在的端点: {sorted(mapped - live)}"


def test_every_enforced_code_is_used_by_some_endpoint():
    # user 模块的 4 条码由 Task 6 覆盖，此处补齐其余 39 条
    used = set(ENDPOINT_PERMISSIONS.values())
    user_codes = {"user:read", "user:create", "user:delete", "user:assign-role"}
    assert used | user_codes == set(ENFORCED_CODES), \
        f"未被任何端点使用的权限码: {set(ENFORCED_CODES) - used - user_codes}"


@pytest.mark.asyncio
async def test_user_with_no_permissions_is_rejected_everywhere(client, db_session, seed_rbac):
    """权限为空集的用户，访问这 65 个端点必须全部 403。"""
    from src.modules.user.model import User
    from src.modules.role.model import Role
    from src.utils.jwt_utils import encode_jwt
    from src.utils.password_utils import hash_password

    role = Role(code="nobody", name="无权限角色")
    role.permissions = []
    db_session.add(role)
    await db_session.flush()
    user = User(username="nobody", email="nobody@example.com",
                hashed_password=hash_password("123456"), is_active=True, is_superuser=False)
    user.roles = [role]
    db_session.add(user)
    await db_session.flush()
    await db_session.commit()

    headers = {"Authorization": f"Bearer {encode_jwt({'sub': str(user.id)})}"}

    failures = []
    for path, method in _mapped_routes():
        concrete = path
        for token in ("{agent_id}", "{kb_id}", "{doc_id}", "{seg_id}", "{model_id}",
                      "{prompt_id}", "{provider_id}", "{role_id}", "{permission_id}"):
            concrete = concrete.replace(token, "1")
        body = {} if method in ("POST", "PUT") else None
        resp = await client.request(method, concrete, json=body, headers=headers)
        payload = resp.json()
        if payload.get("code") != 403:
            failures.append(f"{method} {path} → code={payload.get('code')}")

    assert not failures, "以下端点未拦截无权限用户:\n" + "\n".join(failures)
