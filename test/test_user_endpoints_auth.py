import pytest


@pytest.mark.asyncio
async def test_viewer_cannot_create_user(client, seed_rbac):
    resp = await client.post("/api/v1/users", json={
        "username": "newbie", "email": "n@e.com", "password": "123456"},
        headers={"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"})
    assert resp.json()["code"] == 403


@pytest.mark.asyncio
async def test_viewer_can_read_user_list(client, seed_rbac):
    resp = await client.get("/api/v1/users/search",
                            headers={"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"})
    assert resp.json()["code"] == 200


@pytest.mark.asyncio
async def test_viewer_cannot_assign_roles(client, seed_rbac):
    resp = await client.put(
        f"/api/v1/users/{seed_rbac['viewer1']['user'].id}/roles",
        json={"role_ids": []},
        headers={"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"})
    assert resp.json()["code"] == 403


@pytest.mark.asyncio
async def test_me_returns_current_user(client, seed_rbac):
    resp = await client.get("/api/v1/users/me",
                            headers={"Authorization": f"Bearer {seed_rbac['admin']['token']}"})
    body = resp.json()
    assert body["code"] == 200
    assert body["data"]["username"] == "admin"


@pytest.mark.asyncio
async def test_me_permissions_lists_superuser_with_all_codes(client, seed_rbac):
    # Review Focus 1：超管必须拿到全部权限码，否则前端会显示空侧边栏
    from src.core.permission_codes import PERMISSION_CODES
    resp = await client.get("/api/v1/users/me/permissions",
                            headers={"Authorization": f"Bearer {seed_rbac['admin']['token']}"})
    data = resp.json()["data"]
    assert data["is_superuser"] is True
    assert set(data["permissions"]) == set(PERMISSION_CODES)
    assert "super_admin" in data["roles"]


@pytest.mark.asyncio
async def test_me_permissions_for_normal_user_is_its_template(client, seed_rbac):
    from src.core.permission_codes import role_permission_template
    resp = await client.get("/api/v1/users/me/permissions",
                            headers={"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"})
    data = resp.json()["data"]
    assert data["is_superuser"] is False
    assert set(data["permissions"]) == role_permission_template("viewer")
    assert data["roles"] == ["viewer"]


@pytest.mark.asyncio
async def test_me_permissions_requires_login_only(client, seed_rbac):
    # 无权限码要求：任何登录用户都能查自己的权限，否则会死锁
    resp = await client.get("/api/v1/users/me/permissions",
                            headers={"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"})
    assert resp.json()["code"] == 200


@pytest.mark.asyncio
async def test_me_permissions_rejects_anonymous(client):
    resp = await client.get("/api/v1/users/me/permissions")
    assert resp.status_code == 401 or resp.json().get("code") == 401
