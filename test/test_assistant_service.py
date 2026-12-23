import pytest
from src.modules.assistant.service import AssistantService

pytestmark = pytest.mark.asyncio


async def test_chat_creates_new_session(db_session):
    svc = AssistantService(db_session)
    current = type("C", (), {"id": 1, "is_superuser": True, "permission_codes": set()})()
    resp = await svc.chat("列出我的Agent", None, current)
    assert resp.session_id is not None
    assert len(resp.messages) >= 2  # user + assistant


async def test_chat_appends_to_existing_session(db_session):
    # Review Focus 3：多轮上下文
    svc = AssistantService(db_session)
    current = type("C", (), {"id": 1, "is_superuser": True, "permission_codes": set()})()
    r1 = await svc.chat("你好", None, current)
    r2 = await svc.chat("我刚才说了什么？", r1.session_id, current)
    assert r2.session_id == r1.session_id
    msgs = await svc.get_session(r1.session_id, current)
    assert len(msgs) == 4  # 2 user + 2 assistant


async def test_chat_without_agent_permission_refuses(db_session):
    # Review Focus 1：越权透传
    svc = AssistantService(db_session)
    current = type("C", (), {"id": 1, "is_superuser": False, "permission_codes": set()})()
    resp = await svc.chat("列出我的Agent", None, current)
    assert "权限" in resp.reply or "无权" in resp.reply


async def test_delete_session_removes_messages(db_session):
    # Review Focus 2
    svc = AssistantService(db_session)
    current = type("C", (), {"id": 1, "is_superuser": True, "permission_codes": set()})()
    r = await svc.chat("test", None, current)
    await svc.delete_session(r.session_id, current)
    msgs = await svc.get_session(r.session_id, current)
    assert msgs == []
