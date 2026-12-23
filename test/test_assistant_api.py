import pytest

pytestmark = pytest.mark.asyncio


async def test_chat_requires_auth(client):
    resp = await client.post("/api/v1/assistant/chat", json={"message": "hi"})
    body = resp.json()
    assert resp.status_code == 401 or body.get("code") == 401


async def test_chat_with_permission_succeeds(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    resp = await client.post("/api/v1/assistant/chat", json={"message": "列出我的Agent"}, headers=h)
    assert resp.json()["code"] == 200
    data = resp.json()["data"]
    assert data["session_id"] is not None
    assert data["reply"]


async def test_viewer_cannot_use_assistant_without_permission(client, seed_rbac):
    # viewer 角色只有 :read 结尾的权限码，assistant:execute 不在其集合中
    h = {"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"}
    resp = await client.post("/api/v1/assistant/chat", json={"message": "你好"}, headers=h)
    assert resp.json()["code"] == 403


async def test_delete_session_removes_history(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    created = await client.post("/api/v1/assistant/chat", json={"message": "hi"}, headers=h)
    sid = created.json()["data"]["session_id"]
    deleted = await client.delete(f"/api/v1/assistant/sessions/{sid}", headers=h)
    assert deleted.json()["code"] == 200
    detail = await client.get(f"/api/v1/assistant/sessions/{sid}", headers=h)
    assert detail.json()["data"] == []
