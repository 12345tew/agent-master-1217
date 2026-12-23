"""智能助手：LLM 调用 + 模型选择。"""

from src.core.exceptions import BizException
from src.core.llm_client import chat_completion, list_available_models
from src.modules.assistant.schema import ChatResponse, ModelOption


class AssistantService:
    def __init__(self, db=None):
        self.db = db

    async def chat(self, message: str, model: str | None = None) -> ChatResponse:
        """最简聊天：把用户消息发给 LLM，返回回复。"""
        if not message or not message.strip():
            raise BizException(code=40001, message="消息不能为空")

        try:
            reply = await chat_completion(message, model_id=model)
        except RuntimeError as e:
            # 未配置 API Key 等环境问题
            raise BizException(code=50001, message=str(e))
        except Exception as e:
            # 脱敏：只给前端异常类型，不回显 SDK 原始响应
            raise BizException(code=50002, message=f"大模型调用失败：{type(e).__name__}")

        return ChatResponse(reply=reply)

    async def list_models(self) -> list[ModelOption]:
        """返回已配置 key 的可用模型列表。"""
        return [ModelOption(id=m.id, name=m.name) for m in list_available_models()]
