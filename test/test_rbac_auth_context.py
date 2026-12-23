"""RBAC 认证上下文、公开端点与权限即时生效测试。

覆盖：
- 公开端点（/health、/captcha GET/POST、/auth/login）无需 token；
- GET /users/me、GET /users/me/permissions 仅需登录，无权限码也可访问；
- 超管在 /users/me/permissions 返回全部 50 条权限码；
- 普通用户返回排序后的权限并集（多角色并集、去重）；
- 无 token / 非法 token / 过期 token / 用户不存在 / 账号禁用 的 401 语义；
- 权限撤销后同一 token 立即生效（无需重新登录），恢复后立即恢复。
"""

from datetime import datetime, timedelta, timezone

import jwt
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.core.config import get_settings
from src.core.permission_codes import PERMISSION_CODES, role_permission_template
from src.infra.database import get_db
from src.infra.redis_cache import _redis_client
from src.main import app
from src.modules.permission.model import Permission
from src.modules.role.model import Role, role_permissions
from src.modules.user.model import User
from src.utils.jwt_utils import encode_jwt
from src.utils.password_utils import hash_password


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def real_client(db_engine, seed_rbac):
    """每个请求使用独立 AsyncSession（与生产 get_db 一致），用于验证不缓存权限。"""
    maker = async_sessionmaker(db_engine, class_=AsyncSession, expire_on_commit=False)

    async def _override_get_db():
        async with maker() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = _override_get_db
    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as c:
            yield c
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_public_endpoints_work_without_token(client):
    health = await client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    captcha = await client.get("/api/v1/captcha")
    cbody = captcha.json()
    assert captcha.status_code == 200
    assert cbody["code"] == 200
    key = cbody["data"]["key"]
    assert key
    assert cbody["data"]["image"].startswith("data:image/png;base64,")

    verify = await client.post(
        "/api/v1/captcha", json={"key": key, "code": "!!!!"},
    )
    vbody = verify.json()
    assert vbody["code"] not in (401, 403)
    assert vbody["code"] == 10002

    login = await client.post("/api/v1/auth/login", json={
        "username": "admin", "password": "123456",
        "captcha_key": "missing-key", "captcha_code": "ABCD",
    })
    lbody = login.json()
    assert lbody["code"] not in (401, 403)
    assert lbody["code"] == 10001


@pytest.mark.asyncio
async def test_login_with_valid_captcha_issues_usable_token(client, seed_rbac):
    key = "rbac-login-key"
    await _redis_client.set(f"captcha:{key}", "ABCD", ex=60)
    resp = await client.post("/api/v1/auth/login", json={
        "username": "admin", "password": "123456",
        "captcha_key": key, "captcha_code": "abcd",
    })
    body = resp.json()
    assert body["code"] == 200
    token = body["data"]["access_token"]
    assert token

    me = await client.get("/api/v1/users/me", headers=_headers(token))
    assert me.json()["code"] == 200
    assert me.json()["data"]["username"] == "admin"


@pytest.mark.asyncio
async def test_me_requires_login_and_returns_any_authenticated_user(client, seed_rbac):
    anonymous = await client.get("/api/v1/users/me")
    abody = anonymous.json()
    assert anonymous.status_code == 401 or abody.get("code") == 401
    assert abody.get("data") is None

    for key, username in (
        ("viewer1", "viewer1"),
        ("operator1", "operator1"),
        ("admin", "admin"),
    ):
        resp = await client.get(
            "/api/v1/users/me", headers=_headers(seed_rbac[key]["token"]),
        )
        body = resp.json()
        assert body["code"] == 200
        assert body["data"]["username"] == username


@pytest.mark.asyncio
async def test_me_permissions_superuser_returns_all_codes(client, seed_rbac):
    resp = await client.get(
        "/api/v1/users/me/permissions",
        headers=_headers(seed_rbac["admin"]["token"]),
    )
    data = resp.json()["data"]
    assert data["is_superuser"] is True
    assert len(data["permissions"]) == len(PERMISSION_CODES)
    assert len(set(data["permissions"])) == len(PERMISSION_CODES)
    assert set(data["permissions"]) == set(PERMISSION_CODES)
    assert "super_admin" in data["roles"]


@pytest.mark.asyncio
async def test_me_permissions_normal_users_are_sorted_role_templates(client, seed_rbac):
    viewer = await client.get(
        "/api/v1/users/me/permissions",
        headers=_headers(seed_rbac["viewer1"]["token"]),
    )
    vdata = viewer.json()["data"]
    assert vdata["is_superuser"] is False
    assert vdata["roles"] == ["viewer"]
    assert vdata["permissions"] == sorted(role_permission_template("viewer"))

    operator = await client.get(
        "/api/v1/users/me/permissions",
        headers=_headers(seed_rbac["operator1"]["token"]),
    )
    odata = operator.json()["data"]
    assert odata["is_superuser"] is False
    assert odata["roles"] == ["operator"]
    assert odata["permissions"] == sorted(role_permission_template("operator"))
    assert len(odata["permissions"]) == len(role_permission_template("operator"))


@pytest.mark.asyncio
async def test_me_permissions_multi_role_union_is_sorted_and_deduplicated(
    client, db_session, seed_rbac,
):
    tool_create = (await db_session.execute(
        select(Permission).where(Permission.code == "tool:create")
    )).scalar_one()
    extra_role = Role(code="qa_mix", name="混合角色")
    extra_role.permissions = [tool_create]
    db_session.add(extra_role)
    await db_session.flush()

    user = User(
        username="mix_user", email="mix_user@example.com",
        hashed_password=hash_password("123456"),
        is_active=True, is_superuser=False,
    )
    user.roles = [seed_rbac["viewer1"]["role"], extra_role]
    db_session.add(user)
    await db_session.flush()
    await db_session.commit()

    resp = await client.get(
        "/api/v1/users/me/permissions",
        headers=_headers(encode_jwt({"sub": str(user.id)})),
    )
    data = resp.json()["data"]
    expected = role_permission_template("viewer") | {"tool:create"}
    assert data["is_superuser"] is False
    assert set(data["roles"]) == {"viewer", "qa_mix"}
    assert data["permissions"] == sorted(expected)
    assert data["permissions"] == sorted(set(data["permissions"]))


@pytest.mark.asyncio
async def test_me_endpoints_work_without_any_permissions_or_roles(
    client, db_session,
):
    user = User(
        username="no_perm", email="no_perm@example.com",
        hashed_password=hash_password("123456"),
        is_active=True, is_superuser=False,
    )
    user.roles = []
    db_session.add(user)
    await db_session.flush()
    await db_session.commit()
    headers = _headers(encode_jwt({"sub": str(user.id)}))

    me = await client.get("/api/v1/users/me", headers=headers)
    assert me.json()["code"] == 200
    assert me.json()["data"]["username"] == "no_perm"

    mine = await client.get("/api/v1/users/me/permissions", headers=headers)
    data = mine.json()["data"]
    assert mine.json()["code"] == 200
    assert data["roles"] == []
    assert data["permissions"] == []
    assert data["is_superuser"] is False


@pytest.mark.asyncio
async def test_anonymous_request_to_protected_endpoint_has_no_data(client):
    resp = await client.get("/api/v1/roles/")
    body = resp.json()
    assert resp.status_code == 401 or body.get("code") == 401
    assert body.get("data") is None


@pytest.mark.asyncio
async def test_invalid_expired_and_missing_user_tokens_return_401(client, seed_rbac):
    invalid = await client.get("/api/v1/users/me", headers=_headers("not-a-valid-jwt"))
    ibody = invalid.json()
    assert ibody.get("code") == 401
    assert ibody.get("data") is None

    settings = get_settings()
    viewer_id = seed_rbac["viewer1"]["user"].id
    expired_token = jwt.encode(
        {
            "sub": str(viewer_id),
            "exp": datetime.now(timezone.utc) - timedelta(minutes=1),
        },
        settings.JWT_SECRET_KEY,
        algorithm="HS256",
    )
    expired = await client.get("/api/v1/users/me", headers=_headers(expired_token))
    ebody = expired.json()
    assert ebody.get("code") == 401
    assert ebody.get("data") is None

    ghost = await client.get(
        "/api/v1/users/me",
        headers=_headers(encode_jwt({"sub": "999999"})),
    )
    gbody = ghost.json()
    assert gbody.get("code") == 401
    assert "用户不存在" in gbody.get("message", "")
    assert gbody.get("data") is None


@pytest.mark.asyncio
async def test_disabled_user_token_returns_401(client, db_session, seed_rbac):
    viewer = seed_rbac["viewer1"]["user"]
    viewer.is_active = False
    await db_session.flush()
    await db_session.commit()

    resp = await client.get(
        "/api/v1/users/me",
        headers=_headers(seed_rbac["viewer1"]["token"]),
    )
    body = resp.json()
    assert body.get("code") == 401
    assert "账号已被禁用" in body.get("message", "")
    assert body.get("data") is None


@pytest.mark.asyncio
async def test_revoking_role_permission_takes_effect_immediately_for_same_token(
    real_client, seed_rbac,
):
    admin = _headers(seed_rbac["admin"]["token"])
    viewer = _headers(seed_rbac["viewer1"]["token"])
    viewer_role_id = seed_rbac["viewer1"]["role"].id

    first = await real_client.get("/api/v1/roles/", headers=viewer)
    assert first.json()["code"] == 200

    perms = (await real_client.get("/api/v1/permissions/", headers=admin)).json()["data"]
    id_by_code = {p["code"]: p["id"] for p in perms}
    template = role_permission_template("viewer")
    without_role_read = [id_by_code[c] for c in sorted(template) if c != "role:read"]
    assert len(without_role_read) == len(template) - 1

    revoked = await real_client.put(
        f"/api/v1/roles/{viewer_role_id}/permissions",
        json={"permission_ids": without_role_read},
        headers=admin,
    )
    assert revoked.json()["code"] == 200

    denied = await real_client.get("/api/v1/roles/", headers=viewer)
    dbody = denied.json()
    assert dbody["code"] == 403
    assert "role:read" in dbody["message"]
    assert dbody.get("data") is None

    restored = await real_client.put(
        f"/api/v1/roles/{viewer_role_id}/permissions",
        json={"permission_ids": [id_by_code[c] for c in sorted(template)]},
        headers=admin,
    )
    assert restored.json()["code"] == 200

    allowed = await real_client.get("/api/v1/roles/", headers=viewer)
    assert allowed.json()["code"] == 200


@pytest.mark.asyncio
async def test_revoking_user_roles_takes_effect_immediately_for_same_token(
    real_client, seed_rbac,
):
    admin = _headers(seed_rbac["admin"]["token"])
    viewer = _headers(seed_rbac["viewer1"]["token"])
    viewer_id = seed_rbac["viewer1"]["user"].id
    viewer_role_id = seed_rbac["viewer1"]["role"].id

    assert (await real_client.get("/api/v1/roles/", headers=viewer)).json()["code"] == 200

    removed = await real_client.put(
        f"/api/v1/users/{viewer_id}/roles", json={"role_ids": []}, headers=admin,
    )
    assert removed.json()["code"] == 200

    denied = await real_client.get("/api/v1/roles/", headers=viewer)
    assert denied.json()["code"] == 403

    mine = await real_client.get("/api/v1/users/me/permissions", headers=viewer)
    data = mine.json()["data"]
    assert data["roles"] == []
    assert data["permissions"] == []

    restored = await real_client.put(
        f"/api/v1/users/{viewer_id}/roles",
        json={"role_ids": [viewer_role_id]},
        headers=admin,
    )
    assert restored.json()["code"] == 200
    assert (await real_client.get("/api/v1/roles/", headers=viewer)).json()["code"] == 200


@pytest.mark.asyncio
async def test_db_permission_revocation_is_seen_on_next_request_without_cache(
    real_client, db_session, seed_rbac,
):
    viewer = _headers(seed_rbac["viewer1"]["token"])
    viewer_role_id = seed_rbac["viewer1"]["role"].id

    assert (await real_client.get("/api/v1/roles/", headers=viewer)).json()["code"] == 200

    role_read_id = (await db_session.execute(
        select(Permission.id).where(Permission.code == "role:read")
    )).scalar_one()
    await db_session.execute(
        delete(role_permissions).where(
            role_permissions.c.role_id == viewer_role_id,
            role_permissions.c.permission_id == role_read_id,
        )
    )
    await db_session.commit()

    resp = await real_client.get("/api/v1/roles/", headers=viewer)
    body = resp.json()
    assert body["code"] == 403
    assert "role:read" in body["message"]
