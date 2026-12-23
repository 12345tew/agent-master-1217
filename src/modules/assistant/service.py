from typing import AsyncIterator
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.exceptions import BizException
from src.core.llm_client import get_llm_client, RuleBasedClient
from src.modules.assistant.model import AssistantSession, AssistantMessage
from src.modules.assistant.repository import AssistantSessionRepository, AssistantMessageRepository
from src.modules.assistant.schema import ChatRequest, ChatResponse, SessionRead, MessageRead
from src.modules.assistant.tools import execute_tool


class AssistantService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.session_repo = AssistantSessionRepository(db)
        self.message_repo = AssistantMessageRepository(db)

    def _msg_to_read(self, msg: AssistantMessage) -> MessageRead:
        return MessageRead(
            id=msg.id,
            session_id=msg.session_id,
            role=msg.role,
            content=msg.content,
            tool_calls=msg.tool_calls,
            created_at=msg.created_at,
        )

    async def chat(self, message: str, session_id: int | None, current) -> ChatResponse:
        """处理一次对话：
        1. 落库 user 消息
        2. 获取 LLM 客户端（自动检测有无真实模型配置）
        3. 若为 RuleBasedClient（无真实模型）：走意图匹配 + 工具执行
        4. 若为真实 LLM：直接让 LLM 回复（附带平台上下文）
        5. 落库 assistant 消息并返回
        """

        # 1. 取/建会话
        if session_id is not None:
            session = await self.session_repo.get_by_id(session_id)
            if not session or session.user_id != current.id:
                raise BizException(code=40401, message="会话不存在")
        else:
            session = AssistantSession(
                user_id=current.id,
                title=message[:30],
                status="active",
            )
            session = await self.session_repo.create(session)

        # 2. 落库 user 消息
        user_msg = AssistantMessage(
            session_id=session.id,
            role="user",
            content=message,
        )
        await self.message_repo.create(user_msg)

        # 3. 取历史消息（拼上下文）
        history = await self.message_repo.list_by_session(session.id)
        llm_messages = [
            {"role": m.role, "content": m.content}
            for m in history
            if m.role in ("user", "assistant")
        ]

        # 4. 获取 LLM 客户端（自动检测）
        llm = await get_llm_client(self.db)

        # 5. 根据客户端类型走不同路径
        tool_calls_dict: dict | None = None

        if isinstance(llm, RuleBasedClient):
            # 无真实模型：走意图匹配 + 只读工具
            intent = await llm.chat(llm_messages)
            tool_result = await execute_tool(intent, self.db, current)
            reply = tool_result["reply"]
            tool_calls_dict = tool_result["tool_calls"]
        else:
            # 真实 LLM：直接让模型生成回复
            try:
                reply = await llm.chat(llm_messages)
            except Exception as e:
                reply = f"抱歉，AI 服务暂时不可用：{str(e)}"

        # 6. 落库 assistant 消息
        assistant_msg = AssistantMessage(
            session_id=session.id,
            role="assistant",
            content=reply,
            tool_calls=tool_calls_dict,
        )
        await self.message_repo.create(assistant_msg)

        # 7. 返回
        all_msgs = await self.message_repo.list_by_session(session.id)
        return ChatResponse(
            session_id=session.id,
            reply=reply,
            tool_calls=[tool_calls_dict] if tool_calls_dict else [],
            messages=[self._msg_to_read(m) for m in all_msgs],
        )

    async def chat_stream(self, message: str, session_id: int | None, current) -> AsyncIterator[str]:
        """流式对话：先落库 user 消息，然后逐 token yield，最后落库 assistant 消息。"""
        # 1. 取/建会话
        if session_id is not None:
            session = await self.session_repo.get_by_id(session_id)
            if not session or session.user_id != current.id:
                raise BizException(code=40401, message="会话不存在")
        else:
            session = AssistantSession(
                user_id=current.id,
                title=message[:30],
                status="active",
            )
            session = await self.session_repo.create(session)

        # 2. 落库 user 消息
        user_msg = AssistantMessage(
            session_id=session.id,
            role="user",
            content=message,
        )
        await self.message_repo.create(user_msg)

        # 3. 取历史
        history = await self.message_repo.list_by_session(session.id)
        llm_messages = [
            {"role": m.role, "content": m.content}
            for m in history
            if m.role in ("user", "assistant")
        ]

        # 4. 获取 LLM 客户端
        llm = await get_llm_client(self.db)

        # 5. 流式生成
        full_reply = ""
        async for chunk in llm.chat_stream(llm_messages):
            full_reply += chunk
            yield chunk

        # 6. 落库完整 assistant 消息
        assistant_msg = AssistantMessage(
            session_id=session.id,
            role="assistant",
            content=full_reply,
            tool_calls=None,
        )
        await self.message_repo.create(assistant_msg)

    async def list_sessions(self, current) -> list[SessionRead]:
        """列出当前用户的会话"""
        sessions = await self.session_repo.list_by_user(current.id)
        result = []
        for s in sessions:
            msgs = await self.message_repo.list_by_session(s.id)
            result.append(SessionRead(
                id=s.id,
                title=s.title,
                status=s.status,
                created_at=s.created_at,
                message_count=len(msgs),
            ))
        return result

    async def get_session(self, session_id: int, current) -> list[MessageRead]:
        """获取会话的全部消息。会话已删除时返回空列表。"""
        session = await self.session_repo.get_by_id(session_id)
        if not session or session.user_id != current.id:
            return []
        msgs = await self.message_repo.list_by_session(session_id)
        return [self._msg_to_read(m) for m in msgs]

    async def delete_session(self, session_id: int, current) -> None:
        """删除会话及其全部消息（显式两步，不依赖外键）"""
        session = await self.session_repo.get_by_id(session_id)
        if not session or session.user_id != current.id:
            raise BizException(code=40401, message="会话不存在")
        await self.message_repo.delete_by_session(session_id)
        await self.session_repo.delete(session)
