"""RBAC 端点级授权矩阵。

覆盖全部 78 个受保护端点（76 个挂权限码 + 2 个仅需登录）：
- 无任何权限的用户访问每个挂码端点 → body.code == 403、消息含缺少的权限码、无数据变更；
- viewer 角色矩阵：只读端点放行，所有写端点 403 且无数据变更；
- operator 角色矩阵：业务模块读写（不含 delete）放行，delete 与系统管理域（user/role/permission）全部 403；
- admin（超管）全通；
- 超管身份不依赖角色权限码（无角色超管依然放行）；
- operator 可写但不可删：创建/更新 Agent 后删除被拒，资源仍在。
"""

import re
from dataclasses import dataclass
from typing import Any

import pytest
from sqlalchemy import func, select

from src.core.permission_codes import (
    ENFORCED_CODES, PERMISSION_CODES, role_permission_template,
)
from src.modules.agent.model import Agent, AgentVersion
from src.modules.knowledge.model import Document, KnowledgeBase, Segment
from src.modules.model.model import LLMModel
from src.modules.permission.model import Permission
from src.modules.prompt.model import Prompt, PromptVersion
from src.modules.provider.model import ModelProvider
from src.modules.role.model import Role, role_permissions, user_roles
from src.modules.tool.model import Tool
from src.modules.user.model import User
from src.utils.jwt_utils import encode_jwt
from src.utils.password_utils import hash_password
from test.conftest import PUBLIC_ENDPOINTS, protected_routes


@dataclass(frozen=True)
class EndpointSpec:
    method: str
    path: str
    code: str | None
    json: dict[str, Any] | None = None
    files: dict[str, tuple[str, bytes, str]] | None = None
    expect_ok: bool = False          # 有权限时业务码应为 200
    concrete: str | None = None      # 覆盖默认的“把 {x} 替换成 9999”
    raw_response: bool = False       # SSE/非JSON端点：矩阵只验证 status_code，不解析 body

    def build_concrete(self, ctx: dict[str, int]) -> str:
        if self.concrete is not None:
            return self.concrete.format(**ctx)
        return re.sub(r"\{[^}]+\}", "9999", self.path)


ENDPOINTS: list[EndpointSpec] = [
    # ===== 用户管理（9 端点：2 免码 + 7 挂码） =====
    EndpointSpec(
        "POST", "/api/v1/users", "user:create",
        json={"username": "rbac_created_user", "email": "rbac_created@example.com",
              "password": "123456"},
    ),
    EndpointSpec("GET", "/api/v1/users/search", "user:read", expect_ok=True),
    EndpointSpec("GET", "/api/v1/users/me", None, expect_ok=True),
    EndpointSpec("GET", "/api/v1/users/me/permissions", None, expect_ok=True),
    EndpointSpec(
        "GET", "/api/v1/users/{user_id}", "user:read", expect_ok=True,
        concrete="/api/v1/users/{viewer_user_id}",
    ),
    EndpointSpec("GET", "/api/v1/users", "user:read", expect_ok=True),
    EndpointSpec(
        "PUT", "/api/v1/users/{user_id}/roles", "user:assign-role",
        json={"role_ids": []},
    ),
    EndpointSpec(
        "GET", "/api/v1/users/{user_id}/roles", "user:read", expect_ok=True,
        concrete="/api/v1/users/{viewer_user_id}/roles",
    ),
    EndpointSpec("DELETE", "/api/v1/users/{user_id}", "user:delete"),

    # ===== 权限管理（6 端点） =====
    EndpointSpec("GET", "/api/v1/permissions/search", "permission:read", expect_ok=True),
    EndpointSpec(
        "GET", "/api/v1/permissions/{permission_id}", "permission:read", expect_ok=True,
        concrete="/api/v1/permissions/{first_perm_id}",
    ),
    EndpointSpec("GET", "/api/v1/permissions/", "permission:read", expect_ok=True),
    EndpointSpec(
        "POST", "/api/v1/permissions", "permission:create",
        json={"code": "rbac:temp", "name": "RBAC 临时权限"},
    ),
    EndpointSpec(
        "PUT", "/api/v1/permissions/{permission_id}", "permission:update",
        json={"name": "更新名称"},
    ),
    EndpointSpec("DELETE", "/api/v1/permissions/{permission_id}", "permission:delete"),

    # ===== 角色管理（7 端点） =====
    EndpointSpec("GET", "/api/v1/roles/search", "role:read", expect_ok=True),
    EndpointSpec(
        "POST", "/api/v1/roles", "role:create",
        json={"code": "rbac_temp_role", "name": "RBAC 临时角色"},
    ),
    EndpointSpec(
        "GET", "/api/v1/roles/{role_id}", "role:read", expect_ok=True,
        concrete="/api/v1/roles/{viewer_role_id}",
    ),
    EndpointSpec("GET", "/api/v1/roles/", "role:read", expect_ok=True),
    EndpointSpec(
        "PUT", "/api/v1/roles/{role_id}", "role:update",
        json={"name": "更新角色"},
    ),
    EndpointSpec("DELETE", "/api/v1/roles/{role_id}", "role:delete"),
    EndpointSpec(
        "PUT", "/api/v1/roles/{role_id}/permissions", "role:assign-permission",
        json={"permission_ids": []},
    ),

    # ===== 供应商（6 端点） =====
    EndpointSpec(
        "POST", "/api/v1/providers", "provider:create",
        json={"name": "RBAC 供应商", "type": "custom", "endpoint": "https://example.com"},
    ),
    EndpointSpec("GET", "/api/v1/providers", "provider:read", expect_ok=True),
    EndpointSpec("GET", "/api/v1/providers/{provider_id}", "provider:read"),
    EndpointSpec(
        "PUT", "/api/v1/providers/{provider_id}", "provider:update",
        json={"description": "更新描述"},
    ),
    EndpointSpec("DELETE", "/api/v1/providers/{provider_id}", "provider:delete"),
    EndpointSpec("POST", "/api/v1/providers/{provider_id}/test", "provider:test"),

    # ===== 模型（5 端点） =====
    EndpointSpec(
        "POST", "/api/v1/models", "model:create",
        json={"name": "RBAC 模型", "model_id": "rbac-model", "provider_id": 9999},
    ),
    EndpointSpec("GET", "/api/v1/models", "model:read", expect_ok=True),
    EndpointSpec("GET", "/api/v1/models/{model_id}", "model:read"),
    EndpointSpec(
        "PUT", "/api/v1/models/{model_id}", "model:update",
        json={"name": "更新模型"},
    ),
    EndpointSpec("DELETE", "/api/v1/models/{model_id}", "model:delete"),

    # ===== Prompt（8 端点） =====
    EndpointSpec(
        "POST", "/api/v1/prompts", "prompt:create",
        json={"name": "RBAC Prompt", "content": "hello"},
    ),
    EndpointSpec("GET", "/api/v1/prompts", "prompt:read", expect_ok=True),
    EndpointSpec("GET", "/api/v1/prompts/{prompt_id}", "prompt:read"),
    EndpointSpec(
        "PUT", "/api/v1/prompts/{prompt_id}", "prompt:update",
        json={"description": "更新描述"},
    ),
    EndpointSpec("DELETE", "/api/v1/prompts/{prompt_id}", "prompt:delete"),
    EndpointSpec(
        "POST", "/api/v1/prompts/{prompt_id}/publish", "prompt:publish",
        json={"changelog": "rbac"},
    ),
    EndpointSpec("GET", "/api/v1/prompts/{prompt_id}/versions", "prompt:read"),
    EndpointSpec(
        "POST", "/api/v1/prompts/{prompt_id}/rollback", "prompt:publish",
        json={"version_id": 1},
    ),

    # ===== 知识库（15 端点） =====
    EndpointSpec(
        "POST", "/api/v1/knowledge-bases", "knowledge:create",
        json={"name": "RBAC 知识库"},
    ),
    EndpointSpec("GET", "/api/v1/knowledge-bases", "knowledge:read", expect_ok=True),
    EndpointSpec("GET", "/api/v1/knowledge-bases/{kb_id}", "knowledge:read"),
    EndpointSpec(
        "PUT", "/api/v1/knowledge-bases/{kb_id}", "knowledge:update",
        json={"description": "更新描述"},
    ),
    EndpointSpec(
        "PUT", "/api/v1/knowledge-bases/{kb_id}/config", "knowledge:update",
        json={"top_k": 3},
    ),
    EndpointSpec("DELETE", "/api/v1/knowledge-bases/{kb_id}", "knowledge:delete"),
    EndpointSpec(
        "POST", "/api/v1/knowledge-bases/{kb_id}/documents", "knowledge:upload",
        files={"file": ("rbac.txt", b"hello rbac", "text/plain")},
    ),
    EndpointSpec(
        "GET", "/api/v1/knowledge-bases/{kb_id}/documents", "knowledge:read",
        expect_ok=True,
    ),
    EndpointSpec(
        "DELETE", "/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}", "knowledge:delete",
    ),
    EndpointSpec(
        "POST", "/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/retry",
        "knowledge:upload",
    ),
    EndpointSpec(
        "GET", "/api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/segments",
        "knowledge:read", expect_ok=True,
    ),
    EndpointSpec(
        "GET", "/api/v1/knowledge-bases/{kb_id}/segments", "knowledge:read",
        expect_ok=True,
    ),
    EndpointSpec(
        "PUT", "/api/v1/knowledge-bases/{kb_id}/segments/{seg_id}", "knowledge:update",
        json={"content": "更新分段"},
    ),
    EndpointSpec(
        "DELETE", "/api/v1/knowledge-bases/{kb_id}/segments/{seg_id}", "knowledge:delete",
    ),
    EndpointSpec(
        "POST", "/api/v1/knowledge-bases/{kb_id}/retrieval-test", "knowledge:test",
        json={"query": "hello"},
    ),

    # ===== 工具（8 端点） =====
    EndpointSpec(
        "POST", "/api/v1/tools", "tool:create",
        json={"name": "RBAC 工具", "type": "builtin"},
    ),
    EndpointSpec("GET", "/api/v1/tools", "tool:read", expect_ok=True),
    EndpointSpec("GET", "/api/v1/tools/{tool_id}", "tool:read"),
    EndpointSpec(
        "PUT", "/api/v1/tools/{tool_id}", "tool:update",
        json={"description": "更新描述"},
    ),
    EndpointSpec("DELETE", "/api/v1/tools/{tool_id}", "tool:delete"),
    EndpointSpec("POST", "/api/v1/tools/{tool_id}/enable", "tool:update"),
    EndpointSpec("POST", "/api/v1/tools/{tool_id}/disable", "tool:update"),
    EndpointSpec(
        "POST", "/api/v1/tools/{tool_id}/test", "tool:execute",
        json={"input": {}},
    ),

    # ===== Agent（10 端点） =====
    EndpointSpec(
        "POST", "/api/v1/agents", "agent:create",
        json={"name": "RBAC Agent", "type": "conversation"},
    ),
    EndpointSpec("GET", "/api/v1/agents", "agent:read", expect_ok=True),
    EndpointSpec("GET", "/api/v1/agents/{agent_id}", "agent:read"),
    EndpointSpec(
        "PUT", "/api/v1/agents/{agent_id}", "agent:update",
        json={"description": "更新描述"},
    ),
    EndpointSpec("DELETE", "/api/v1/agents/{agent_id}", "agent:delete"),
    EndpointSpec("POST", "/api/v1/agents/{agent_id}/start", "agent:publish"),
    EndpointSpec("POST", "/api/v1/agents/{agent_id}/stop", "agent:publish"),
    EndpointSpec(
        "POST", "/api/v1/agents/{agent_id}/publish", "agent:publish",
        json={"changelog": "rbac"},
    ),
    EndpointSpec("GET", "/api/v1/agents/{agent_id}/versions", "agent:read"),
    EndpointSpec(
        "POST", "/api/v1/agents/{agent_id}/rollback", "agent:publish",
        json={"version_id": 1},
    ),

    # ===== 智能助手（5 端点） =====
    EndpointSpec(
        "POST", "/api/v1/assistant/chat", "assistant:execute",
        json={"message": "你好"},
    ),
    EndpointSpec(
        "POST", "/api/v1/assistant/chat/stream", "assistant:execute",
        json={"message": "你好"},
        raw_response=True,
    ),
    EndpointSpec("GET", "/api/v1/assistant/sessions", "assistant:execute", expect_ok=True),
    EndpointSpec("GET", "/api/v1/assistant/sessions/{session_id}", "assistant:execute"),
    EndpointSpec("DELETE", "/api/v1/assistant/sessions/{session_id}", "assistant:execute"),
]

COUNTED_TABLES = [
    Permission, Role, User, role_permissions, user_roles,
    ModelProvider, LLMModel, Prompt, PromptVersion,
    KnowledgeBase, Document, Segment, Tool, Agent, AgentVersion,
]


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _safe_json(spec: EndpointSpec, resp):
    """SSE/非JSON端点：先尝试解析 JSON（权限拦截时返回的是 JSON 错误体），
    解析失败才用伪 body（说明已进入流式生成器，权限已通过）。"""
    if spec.raw_response:
        try:
            return resp.json()
        except Exception:
            # 进入了 SSE 流，权限已通过
            return {"code": 200, "message": "ok", "data": None}
    return resp.json()


async def _call(client, spec: EndpointSpec, headers: dict[str, str],
                ctx: dict[str, int]):
    url = spec.build_concrete(ctx)
    if spec.files is not None:
        return await client.request(spec.method, url, files=spec.files, headers=headers)
    if spec.json is not None:
        return await client.request(spec.method, url, json=spec.json, headers=headers)
    return await client.request(spec.method, url, headers=headers)


async def _ctx(db_session, seed_rbac) -> dict[str, int]:
    rows = (await db_session.execute(select(Permission.code, Permission.id))).all()
    id_by_code = {code: pid for code, pid in rows}
    return {
        "viewer_user_id": seed_rbac["viewer1"]["user"].id,
        "viewer_role_id": seed_rbac["viewer1"]["role"].id,
        "first_perm_id": id_by_code["agent:read"],
    }


async def _counts(db_session) -> dict[str, int]:
    await db_session.flush()
    out: dict[str, int] = {}
    for table in COUNTED_TABLES:
        name = getattr(table, "__tablename__", getattr(table, "name", str(table)))
        out[name] = (await db_session.execute(
            select(func.count()).select_from(table)
        )).scalar() or 0
    return out


def test_endpoint_matrix_partitions_all_protected_routes():
    protected = set(protected_routes())
    mapped = {(spec.path, spec.method) for spec in ENDPOINTS}
    assert len(ENDPOINTS) == 79
    assert mapped == protected, (
        f"矩阵遗漏: {sorted(protected - mapped)}; 多出: {sorted(mapped - protected)}"
    )
    assert not (mapped & PUBLIC_ENDPOINTS)
    coded_codes = {spec.code for spec in ENDPOINTS if spec.code is not None}
    assert coded_codes == set(ENFORCED_CODES), (
        f"未映射的权限码: {set(ENFORCED_CODES) - coded_codes}; "
        f"多映射: {coded_codes - set(ENFORCED_CODES)}"
    )
    assert len(PERMISSION_CODES) == 50


@pytest.mark.asyncio
async def test_no_permission_user_gets_403_on_every_coded_endpoint_without_data_change(
    client, db_session, seed_rbac,
):
    nobody = User(
        username="nobody", email="nobody@example.com",
        hashed_password=hash_password("123456"),
        is_active=True, is_superuser=False,
    )
    nobody.roles = []
    db_session.add(nobody)
    await db_session.flush()
    await db_session.commit()
    headers = _headers(encode_jwt({"sub": str(nobody.id), "username": nobody.username}))

    ctx = await _ctx(db_session, seed_rbac)
    before = await _counts(db_session)

    coded = [spec for spec in ENDPOINTS if spec.code is not None]
    assert len(coded) == 77

    failures = []
    for spec in coded:
        resp = await _call(client, spec, headers, ctx)
        body = _safe_json(spec, resp)
        expected_msg = f"缺少 {spec.code}"
        if (
            resp.status_code != 200
            or body.get("code") != 403
            or expected_msg not in body.get("message", "")
            or body.get("data") is not None
        ):
            failures.append(
                f"{spec.method} {spec.path}: status={resp.status_code}, body={body}"
            )
    assert not failures, "以下端点未正确拦截无权限用户:\n" + "\n".join(failures)

    after = await _counts(db_session)
    assert after == before, f"403 请求造成数据变更:\nbefore={before}\nafter={after}"


@pytest.mark.asyncio
async def test_viewer_role_matrix(client, db_session, seed_rbac):
    headers = _headers(seed_rbac["viewer1"]["token"])
    ctx = await _ctx(db_session, seed_rbac)
    before = await _counts(db_session)
    allowed_codes = role_permission_template("viewer")

    failures = []
    allowed_count = 0
    for spec in ENDPOINTS:
        allowed = spec.code is None or spec.code in allowed_codes
        resp = await _call(client, spec, headers, ctx)
        body = _safe_json(spec, resp)
        if allowed:
            allowed_count += 1
            if resp.status_code != 200 or body.get("code") == 403:
                failures.append(
                    f"viewer 应可访问 {spec.method} {spec.path}，实际 status={resp.status_code}, body={body}"
                )
            elif spec.expect_ok and body.get("code") != 200:
                failures.append(
                    f"viewer 应得到 200：{spec.method} {spec.path}，实际 {body}"
                )
        else:
            if (
                resp.status_code != 200
                or body.get("code") != 403
                or f"缺少 {spec.code}" not in body.get("message", "")
                or body.get("data") is not None
            ):
                failures.append(
                    f"viewer 应被拒绝 {spec.method} {spec.path}({spec.code})，"
                    f"实际 status={resp.status_code}, body={body}"
                )
    assert not failures, "viewer 角色矩阵不符合预期:\n" + "\n".join(failures)
    # 27 个只读端点 + 2 个仅需登录端点
    assert allowed_count == 29

    after = await _counts(db_session)
    assert after == before, f"viewer 被拒的写请求造成数据变更:\nbefore={before}\nafter={after}"


@pytest.mark.asyncio
async def test_operator_role_matrix(client, db_session, seed_rbac):
    headers = _headers(seed_rbac["operator1"]["token"])
    ctx = await _ctx(db_session, seed_rbac)
    before = await _counts(db_session)
    allowed_codes = role_permission_template("operator")

    failures = []
    allowed_count = 0
    for spec in ENDPOINTS:
        allowed = spec.code is None or spec.code in allowed_codes
        resp = await _call(client, spec, headers, ctx)
        body = _safe_json(spec, resp)
        if allowed:
            allowed_count += 1
            if resp.status_code != 200 or body.get("code") == 403:
                failures.append(
                    f"operator 应可访问 {spec.method} {spec.path}，实际 status={resp.status_code}, body={body}"
                )
            elif spec.expect_ok and body.get("code") != 200:
                failures.append(
                    f"operator 应得到 200：{spec.method} {spec.path}，实际 {body}"
                )
        else:
            if (
                resp.status_code != 200
                or body.get("code") != 403
                or f"缺少 {spec.code}" not in body.get("message", "")
                or body.get("data") is not None
            ):
                failures.append(
                    f"operator 应被拒绝 {spec.method} {spec.path}({spec.code})，"
                    f"实际 status={resp.status_code}, body={body}"
                )
    assert not failures, "operator 角色矩阵不符合预期:\n" + "\n".join(failures)
    # 49 个业务模块挂码端点 + 2 个仅需登录端点
    assert allowed_count == 51

    # operator 对系统管理域（user/role/permission）的写请求全部被拒，关联表与主表不得变化
    after = await _counts(db_session)
    for table in (User, Role, Permission, role_permissions, user_roles):
        name = getattr(table, "__tablename__", getattr(table, "name", str(table)))
        assert after[name] == before[name], (
            f"operator 的越权请求改动了 {name}: {before[name]} -> {after[name]}"
        )


@pytest.mark.asyncio
async def test_admin_superuser_matrix(client, db_session, seed_rbac):
    headers = _headers(seed_rbac["admin"]["token"])
    ctx = await _ctx(db_session, seed_rbac)

    failures = []
    for spec in ENDPOINTS:
        resp = await _call(client, spec, headers, ctx)
        body = _safe_json(spec, resp)
        if resp.status_code != 200 or body.get("code") == 403:
            failures.append(
                f"超管被拦截 {spec.method} {spec.path}: status={resp.status_code}, body={body}"
            )
        elif spec.expect_ok and body.get("code") != 200:
            failures.append(f"超管应得到 200：{spec.method} {spec.path}，实际 {body}")
    assert not failures, "admin（超管）未全通:\n" + "\n".join(failures)


@pytest.mark.asyncio
async def test_non_superuser_with_required_codes_is_not_blocked(
    client, db_session, seed_rbac,
):
    """非超管用户只要角色具备所需权限码就放行（验证 code in permission_codes 分支）。"""
    all_perms = list((await db_session.execute(select(Permission))).scalars().all())
    full_role = Role(code="full_role", name="全权限角色")
    full_role.permissions = all_perms
    db_session.add(full_role)
    await db_session.flush()
    user = User(
        username="full_user", email="full_user@example.com",
        hashed_password=hash_password("123456"),
        is_active=True, is_superuser=False,
    )
    user.roles = [full_role]
    db_session.add(user)
    await db_session.flush()
    await db_session.commit()
    headers = _headers(encode_jwt({"sub": str(user.id)}))

    ctx = await _ctx(db_session, seed_rbac)
    failures = []
    for spec in ENDPOINTS:
        resp = await _call(client, spec, headers, ctx)
        body = _safe_json(spec, resp)
        if resp.status_code != 200 or body.get("code") == 403:
            failures.append(
                f"{spec.method} {spec.path}: status={resp.status_code}, body={body}"
            )
        elif spec.expect_ok and body.get("code") != 200:
            failures.append(f"应得到 200：{spec.method} {spec.path}，实际 {body}")
    assert not failures, "具备所需权限码的非超管用户被误拦:\n" + "\n".join(failures)


@pytest.mark.asyncio
async def test_superuser_without_roles_passes_permission_checks(client, db_session):
    superuser = User(
        username="root_no_role", email="root_no_role@example.com",
        hashed_password=hash_password("123456"),
        is_active=True, is_superuser=True,
    )
    superuser.roles = []
    db_session.add(superuser)
    await db_session.flush()
    await db_session.commit()
    headers = _headers(encode_jwt({"sub": str(superuser.id)}))

    created = await client.post(
        "/api/v1/roles", json={"code": "su_created_role", "name": "超管建角色"},
        headers=headers,
    )
    assert created.json()["code"] == 200
    listed = await client.get("/api/v1/agents", headers=headers)
    assert listed.json()["code"] == 200


@pytest.mark.asyncio
async def test_operator_can_write_business_but_cannot_delete_agent(client, seed_rbac):
    op = _headers(seed_rbac["operator1"]["token"])
    admin = _headers(seed_rbac["admin"]["token"])

    created = await client.post(
        "/api/v1/agents", json={"name": "operator-agent", "type": "conversation"},
        headers=op,
    )
    body = created.json()
    assert body["code"] == 200
    agent_id = body["data"]["id"]

    updated = await client.put(
        f"/api/v1/agents/{agent_id}", json={"name": "operator-agent-v2"}, headers=op,
    )
    assert updated.json()["code"] == 200
    assert updated.json()["data"]["name"] == "operator-agent-v2"

    denied = await client.delete(f"/api/v1/agents/{agent_id}", headers=op)
    dbody = denied.json()
    assert dbody["code"] == 403
    assert "agent:delete" in dbody["message"]

    still = await client.get(f"/api/v1/agents/{agent_id}", headers=op)
    assert still.json()["code"] == 200
    assert still.json()["data"]["name"] == "operator-agent-v2"

    removed = await client.delete(f"/api/v1/agents/{agent_id}", headers=admin)
    assert removed.json()["code"] == 200
