"""MVP 版 llm_client 测试。"""
import pytest
from unittest.mock import patch, AsyncMock
from src.core import llm_client


class _FakeMsg:
    content = "你好，我是 AI。"


class _FakeChoice:
    message = _FakeMsg()


class _FakeResp:
    choices = [_FakeChoice()]


@pytest.mark.asyncio
async def test_chat_completion_returns_reply():
    """chat_completion 应把 LLM 返回的文本原样返回。"""
    mock_create = AsyncMock(return_value=_FakeResp())
    fake_client = type("FakeClient", (), {})()
    fake_client.chat = type("FakeChat", (), {})()
    fake_client.chat.completions = type("FakeCompletions", (), {})()
    fake_client.chat.completions.create = mock_create

    with patch.object(llm_client, "_get_client", return_value=(fake_client, "deepseek-chat")):
        reply = await llm_client.chat_completion("你好")

        assert reply == "你好，我是 AI。"
        mock_create.assert_awaited_once()


def test_get_client_raises_when_no_key_configured():
    """所有厂商 key 都为空时应抛 RuntimeError。"""
    with patch.object(llm_client, "get_settings") as mock_settings:
        mock_settings.return_value.DEEPSEEK_API_KEY = ""
        mock_settings.return_value.ZHIPU_API_KEY = ""
        mock_settings.return_value.DASHSCOPE_API_KEY = ""
        mock_settings.return_value.MOONSHOT_API_KEY = ""
        mock_settings.return_value.OPENAI_API_KEY = ""
        with pytest.raises(RuntimeError, match="API Key"):
            llm_client._get_client()
