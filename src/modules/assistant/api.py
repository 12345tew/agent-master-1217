from fastapi import APIRouter, Depends
from src.core.base_schema import ResponseSchema
from src.core.deps import CurrentUser
from src.core.permissions import require_permission
from src.modules.assistant.schema import ChatRequest, ChatResponse, ModelOption
from src.modules.assistant.service import AssistantService

router = APIRouter(prefix="/assistant", tags=["智能助手"])


def get_assistant_service() -> AssistantService:
    return AssistantService()


@router.post("/chat", response_model=ResponseSchema[ChatResponse], summary="发送消息")
async def chat(
    data: ChatRequest,
    svc: AssistantService = Depends(get_assistant_service),
    current: CurrentUser = Depends(require_permission("assistant:execute")),
):
    """把用户消息直接转发给大模型，返回回复文本。"""
    result = await svc.chat(data.message, model=data.model)
    return ResponseSchema(data=result)


@router.get("/models", response_model=ResponseSchema[list[ModelOption]], summary="可用模型列表")
async def list_models(
    svc: AssistantService = Depends(get_assistant_service),
    current: CurrentUser = Depends(require_permission("assistant:execute")),
):
    """返回已配置 API Key 的可用预设模型。"""
    result = await svc.list_models()
    return ResponseSchema(data=result)
