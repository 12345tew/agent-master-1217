from sqlalchemy import String, Text, Integer, JSON, BigInteger, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from src.core.base_model import BaseModel


class AssistantSession(BaseModel):
    """智能助手会话表"""
    __tablename__ = "assistant_sessions"

    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"),
        comment="会话所属用户 ID",
    )
    title: Mapped[str] = mapped_column(
        String(200), default="新会话", comment="会话标题（取首条消息前 30 字）",
    )
    status: Mapped[str] = mapped_column(
        String(50), default="active",
        comment="状态: active/ended",
    )


class AssistantMessage(BaseModel):
    """智能助手消息表"""
    __tablename__ = "assistant_messages"

    session_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("assistant_sessions.id", ondelete="CASCADE"),
        comment="所属会话 ID",
    )
    role: Mapped[str] = mapped_column(
        String(50), comment="角色: user/assistant/system",
    )
    content: Mapped[str] = mapped_column(Text, comment="消息内容")
    tool_calls: Mapped[dict | None] = mapped_column(
        JSON, nullable=True,
        comment="助手调用的工具记录（意图、引用资源、权限结果）",
    )
