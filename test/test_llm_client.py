import pytest
from src.core.llm_client import RuleBasedClient, get_llm_client

pytestmark = pytest.mark.asyncio


async def test_rule_based_detects_agent_intent():
    client = RuleBasedClient()
    reply = await client.chat([{"role": "user", "content": "列出我的Agent"}])
    assert "agent" in reply.lower() or "Agent" in reply


async def test_rule_based_detects_model_intent():
    client = RuleBasedClient()
    reply = await client.chat([{"role": "user", "content": "有哪些模型"}])
    assert "model" in reply.lower() or "模型" in reply


async def test_rule_based_fallback_for_unknown():
    client = RuleBasedClient()
    reply = await client.chat([{"role": "user", "content": "今天天气如何"}])
    assert len(reply) > 0  # 兜底返回，不抛异常


async def test_factory_returns_rule_based_when_no_model(db_session):
    """无默认模型时，工厂返回 RuleBasedClient（兜底）"""
    client = await get_llm_client(db_session)
    assert isinstance(client, RuleBasedClient)
