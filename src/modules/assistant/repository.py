from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.base_repository import BaseRepository
from src.modules.assistant.model import AssistantSession, AssistantMessage


class AssistantSessionRepository(BaseRepository[AssistantSession]):
    def __init__(self, db: AsyncSession):
        super().__init__(AssistantSession, db)

    async def list_by_user(self, user_id: int, offset: int = 0, limit: int = 20) -> list[AssistantSession]:
        stmt = (
            select(AssistantSession)
            .where(AssistantSession.user_id == user_id)
            .order_by(AssistantSession.id.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())


class AssistantMessageRepository(BaseRepository[AssistantMessage]):
    def __init__(self, db: AsyncSession):
        super().__init__(AssistantMessage, db)

    async def list_by_session(self, session_id: int) -> list[AssistantMessage]:
        stmt = (
            select(AssistantMessage)
            .where(AssistantMessage.session_id == session_id)
            .order_by(AssistantMessage.id.asc())
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def delete_by_session(self, session_id: int) -> None:
        """显式删除会话下所有消息。SQLite 未开外键约束，不能依赖 CASCADE。"""
        stmt = delete(AssistantMessage).where(AssistantMessage.session_id == session_id)
        await self.db.execute(stmt)
