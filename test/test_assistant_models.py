import pytest
from sqlalchemy import select, func
from src.modules.assistant.model import AssistantSession, AssistantMessage

pytestmark = pytest.mark.asyncio


async def test_create_session(db_session):
    s = AssistantSession(user_id=1, title="测试会话", status="active")
    db_session.add(s)
    await db_session.flush()
    assert s.id is not None
    assert s.status == "active"


async def test_message_belongs_to_session(db_session):
    s = AssistantSession(user_id=1, title="t", status="active")
    db_session.add(s)
    await db_session.flush()
    m = AssistantMessage(session_id=s.id, role="user", content="你好")
    db_session.add(m)
    await db_session.flush()
    assert m.session_id == s.id


async def test_delete_session_also_deletes_messages(db_session):
    # Review Focus 2：SQLite 无外键，必须显式删消息
    from src.modules.assistant.repository import AssistantMessageRepository
    s = AssistantSession(user_id=1, title="t", status="active")
    db_session.add(s)
    await db_session.flush()
    db_session.add(AssistantMessage(session_id=s.id, role="user", content="a"))
    await db_session.flush()
    repo = AssistantMessageRepository(db_session)
    await repo.delete_by_session(s.id)
    count = (await db_session.execute(
        select(func.count()).select_from(AssistantMessage))).scalar()
    assert count == 0
