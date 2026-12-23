"""MVP 版 AssistantService 测试。"""
import pytest
from unittest.mock import patch, AsyncMock
from src.modules.assistant.service import AssistantService
from src.core.exceptions import BizException


@pytest.mark.asyncio
async def test_chat_empty_message_raises():
    """空消息应抛 BizException。"""
    svc = AssistantService()
    with pytest.raises(BizException) as exc_info:
        await svc.chat("")
    assert "不能为空" in exc_info.value.message


@pytest.mark.asyncio
async def test_chat_returns_reply():
    """正常路径：返回 LLM 回复。"""
    svc = AssistantService()
    with patch("src.modules.assistant.service.chat_completion", new=AsyncMock(return_value="你好！")):
        resp = await svc.chat("hi")
        assert resp.reply == "你好！"


@pytest.mark.asyncio
async def test_chat_no_api_key_raises_friendly_error():
    """未配置 API Key 时抛友好 BizException。"""
    svc = AssistantService()
    with patch(
        "src.modules.assistant.service.chat_completion",
        new=AsyncMock(side_effect=RuntimeError("未配置 OPENAI_API_KEY")),
    ):
        with pytest.raises(BizException) as exc_info:
            await svc.chat("hi")
        assert "OPENAI_API_KEY" in exc_info.value.message
