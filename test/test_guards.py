import pytest


@pytest.mark.asyncio
async def test_preset_role_cannot_be_deleted(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    roles = (await client.get("/api/v1/roles/", headers=h)).json()["data"]
    viewer_role = next(r for r in roles if r["code"] == "viewer")
    resp = await client.delete(f"/api/v1/roles/{viewer_role['id']}", headers=h)
    body = resp.json()
    assert body["code"] != 200
    assert "预置" in body["message"]


@pytest.mark.asyncio
async def test_role_in_use_cannot_be_deleted(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    created = await client.post("/api/v1/roles", json={"code": "tmp", "name": "临时"}, headers=h)
    role_id = created.json()["data"]["id"]
    await client.put(f"/api/v1/users/{seed_rbac['viewer1']['user'].id}/roles",
                     json={"role_ids": [role_id]}, headers=h)
    resp = await client.delete(f"/api/v1/roles/{role_id}", headers=h)
    body = resp.json()
    assert body["code"] != 200
    assert "持有" in body["message"]


@pytest.mark.asyncio
async def test_unused_non_preset_role_can_be_deleted(client, seed_rbac):
    # 守卫不能误伤：没人用、又非预置的角色应当可以正常删除
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    created = await client.post("/api/v1/roles", json={"code": "disposable", "name": "废弃"}, headers=h)
    role_id = created.json()["data"]["id"]
    resp = await client.delete(f"/api/v1/roles/{role_id}", headers=h)
    assert resp.json()["code"] == 200


@pytest.mark.asyncio
async def test_last_superuser_cannot_be_deleted(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    resp = await client.delete(f"/api/v1/users/{seed_rbac['admin']['user'].id}", headers=h)
    body = resp.json()
    assert body["code"] != 200
    assert "超级管理员" in body["message"]


@pytest.mark.asyncio
async def test_non_superuser_can_be_deleted(client, seed_rbac):
    # 守卫不能误伤普通用户
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    resp = await client.delete(f"/api/v1/users/{seed_rbac['viewer1']['user'].id}", headers=h)
    assert resp.json()["code"] == 200
