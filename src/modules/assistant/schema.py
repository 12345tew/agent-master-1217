from pydantic import BaseModel, Field
from datetime import datetime


class ChatRequest(BaseModel):
    """发送消息请求"""
    message: str = Field(..., min_length=1, max_length=2000)
    session_id: int | None = None  # None 表示新会话


class MessageRead(BaseModel):
    """消息读取"""
    id: int
    session_id: int
    role: str
    content: str
    tool_calls: dict | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatResponse(BaseModel):
    """聊天响应"""
    session_id: int
    reply: str
    tool_calls: list[dict] = []
    messages: list[MessageRead] = []


class SessionRead(BaseModel):
    """会话读取"""
    id: int
    title: str
    status: str
    created_at: datetime
    message_count: int = 0

    model_config = {"from_attributes": True}
