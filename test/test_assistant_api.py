"""MVP 版 Assistant API 测试。"""
import pytest
from unittest.mock import patch, AsyncMock
from httpx import AsyncClient, ASGITransport
from src.main import app
from src.utils.jwt_utils import encode_jwt
from src.modules.user.repository import UserRepository
from src.infra.database import AsyncSessionLocal


async def _token_for(username: str) -> str:
    async with AsyncSessionLocal() as s:
        user = await UserRepository(s).get_by_username(username)
    return encode_jwt({"sub": str(user.id), "username": user.username, "email": user.email})


@pytest.mark.asyncio
async def test_chat_requires_auth():
    """未登录访问 /assistant/chat 应返回 401。"""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        r = await client.post("/api/v1/assistant/chat", json={"message": "hi"})
        assert r.status_code == 401


@pytest.mark.asyncio
async def test_chat_with_admin_succeeds():
    """admin（超管）应能调通聊天端点。"""
    token = await _token_for("admin")
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        with patch("src.modules.assistant.service.chat_completion", new=AsyncMock(return_value="你好")):
            r = await client.post(
                "/api/v1/assistant/chat",
                json={"message": "hi"},
                headers={"Authorization": f"Bearer {token}"},
            )
        assert r.status_code == 200
        body = r.json()
        assert body["code"] == 200
        assert body["data"]["reply"] == "你好"
