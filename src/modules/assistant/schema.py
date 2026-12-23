from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    """发送消息请求"""
    message: str = Field(..., min_length=1, max_length=2000)
    model: str | None = None  # 预设模型 id，如 "deepseek-chat"；None 用默认


class ChatResponse(BaseModel):
    """聊天响应"""
    reply: str


class ModelOption(BaseModel):
    """前端下拉选项"""
    id: str
    name: str
