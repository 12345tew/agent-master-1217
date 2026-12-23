from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from src.infra.database import get_db
from src.core.base_schema import ResponseSchema
from src.core.deps import CurrentUser
from src.core.permissions import require_permission
from src.modules.assistant.schema import ChatRequest, ChatResponse, SessionRead, MessageRead
from src.modules.assistant.service import AssistantService

router = APIRouter(prefix="/assistant", tags=["智能助手"])


def get_assistant_service(db: AsyncSession = Depends(get_db)) -> AssistantService:
    return AssistantService(db)


@router.post("/chat", response_model=ResponseSchema[ChatResponse], summary="发送消息")
async def chat(
    data: ChatRequest,
    svc: AssistantService = Depends(get_assistant_service),
    current: CurrentUser = Depends(require_permission("assistant:execute")),
):
    result = await svc.chat(data.message, data.session_id, current)
    return ResponseSchema(data=result)


@router.post("/chat/stream", summary="流式发送消息（SSE）")
async def chat_stream(
    data: ChatRequest,
    svc: AssistantService = Depends(get_assistant_service),
    current: CurrentUser = Depends(require_permission("assistant:execute")),
):
    async def generate():
        async for chunk in svc.chat_stream(data.message, data.session_id, current):
            yield f"data: {chunk}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/sessions", response_model=ResponseSchema[list[SessionRead]], summary="会话列表")
async def list_sessions(
    svc: AssistantService = Depends(get_assistant_service),
    current: CurrentUser = Depends(require_permission("assistant:execute")),
):
    result = await svc.list_sessions(current)
    return ResponseSchema(data=result)


@router.get("/sessions/{session_id}", response_model=ResponseSchema[list[MessageRead]], summary="会话详情")
async def get_session(
    session_id: int,
    svc: AssistantService = Depends(get_assistant_service),
    current: CurrentUser = Depends(require_permission("assistant:execute")),
):
    result = await svc.get_session(session_id, current)
    return ResponseSchema(data=result)


@router.delete("/sessions/{session_id}", response_model=ResponseSchema, summary="删除会话")
async def delete_session(
    session_id: int,
    svc: AssistantService = Depends(get_assistant_service),
    current: CurrentUser = Depends(require_permission("assistant:execute")),
):
    await svc.delete_session(session_id, current)
    return ResponseSchema(message="删除成功")
