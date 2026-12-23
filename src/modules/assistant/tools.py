"""工具注册表：意图 -> 只读后端 service 调用映射。

安全底线：只允许只读操作（list/get），禁止任何写操作。
权限透传：调用前预检查 current_user 的权限集，不包含对应 :read 码则拒绝。
"""

from dataclasses import dataclass
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.deps import PageParams
from src.modules.agent.service import AgentService
from src.modules.model.service import ModelService
from src.modules.knowledge.service import KnowledgeService
from src.modules.prompt.service import PromptService
from src.modules.tool.service import ToolService


@dataclass
class ToolSpec:
    """一个只读工具的规格"""
    required_perm: str       # 需要的权限码（如 "agent:read"）
    label: str               # 中文标签（用于自然语言回复）
    # async def fetch(db) -> list[str]  返回名称列表


async def _fetch_agent_names(db: AsyncSession) -> list[str]:
    params = PageParams()
    params.page = 1
    params.page_size = 10
    result = await AgentService(db).list_agents(params)
    return [item.name for item in result.items]


async def _fetch_model_names(db: AsyncSession) -> list[str]:
    params = PageParams()
    params.page = 1
    params.page_size = 10
    result = await ModelService(db).list_models(params)
    return [item.name for item in result.items]


async def _fetch_knowledge_names(db: AsyncSession) -> list[str]:
    params = PageParams()
    params.page = 1
    params.page_size = 10
    result = await KnowledgeService(db).list_kbs(params)
    return [item.name for item in result.items]


async def _fetch_prompt_names(db: AsyncSession) -> list[str]:
    params = PageParams()
    params.page = 1
    params.page_size = 10
    result = await PromptService(db).list_prompts(params)
    return [item.name for item in result.items]


async def _fetch_tool_names(db: AsyncSession) -> list[str]:
    params = PageParams()
    params.page = 1
    params.page_size = 10
    result = await ToolService(db).list_tools(params)
    return [item.name for item in result.items]


# 意图 -> 工具规格
TOOL_REGISTRY: dict[str, ToolSpec] = {
    "intent:agent_list": ToolSpec(
        required_perm="agent:read",
        label="Agent",
    ),
    "intent:model_list": ToolSpec(
        required_perm="model:read",
        label="模型",
    ),
    "intent:knowledge_list": ToolSpec(
        required_perm="knowledge:read",
        label="知识库",
    ),
    "intent:prompt_list": ToolSpec(
        required_perm="prompt:read",
        label="Prompt",
    ),
    "intent:tool_list": ToolSpec(
        required_perm="tool:read",
        label="工具",
    ),
}

# 意图 -> 实际数据获取函数
_FETCHERS: dict[str, callable] = {
    "intent:agent_list": _fetch_agent_names,
    "intent:model_list": _fetch_model_names,
    "intent:knowledge_list": _fetch_knowledge_names,
    "intent:prompt_list": _fetch_prompt_names,
    "intent:tool_list": _fetch_tool_names,
}


async def execute_tool(intent: str, db: AsyncSession, current) -> dict:
    """执行意图对应的只读查询。

    返回: {"ok": bool, "reply": str, "tool_calls": dict}
    """
    if intent not in TOOL_REGISTRY:
        return {
            "ok": True,
            "reply": "抱歉，我暂时无法理解这个问题。你可以问我：列出 Agent、有哪些模型、知识库有哪些、Prompt 列表、工具有哪些。",
            "tool_calls": {"intent": intent, "skipped": True},
        }

    spec = TOOL_REGISTRY[intent]

    # 权限预检查
    if not current.is_superuser and spec.required_perm not in current.permission_codes:
        return {
            "ok": False,
            "reply": f"你没有查看{spec.label}的权限（缺少 {spec.required_perm}）。",
            "tool_calls": {"intent": intent, "blocked_by": spec.required_perm},
        }

    # 调用领域 service 获取数据
    fetcher = _FETCHERS[intent]
    names = await fetcher(db)

    if not names:
        reply = f"当前没有{spec.label}数据。"
    else:
        names_str = "、".join(names)
        reply = f"你当前有 {len(names)} 个{spec.label}：{names_str}"

    return {
        "ok": True,
        "reply": reply,
        "tool_calls": {"intent": intent, "count": len(names), "items": names[:10]},
    }
