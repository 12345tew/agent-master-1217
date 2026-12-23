"""智能助手 LLM 调用层（OpenAI 兼容）。

内置常用 OpenAI 兼容模型注册表，按 model_id 路由到对应厂商的
base_url / api_key。每个厂商的 key 从 Settings 读（来源 .env）。
"""

from openai import AsyncOpenAI
from loguru import logger
from pydantic import BaseModel
from src.core.config import get_settings


class LLMModel(BaseModel):
    """预设模型定义。"""
    id: str           # 前端传给后端的标识，如 "deepseek-chat"
    name: str         # 前端下拉显示名，如 "DeepSeek Chat"
    base_url: str     # OpenAI 兼容端点
    model: str        # 实际调 API 时传的 model 参数
    api_key_env: str  # Settings 中对应 key 的字段名（如 "DEEPSEEK_API_KEY"）


# ---- 预设模型注册表 ----
# 每个模型对应一个厂商的 OpenAI 兼容端点
PRESET_MODELS: list[LLMModel] = [
    LLMModel(
        id="deepseek-chat",
        name="DeepSeek Chat",
        base_url="https://api.deepseek.com/v1",
        model="deepseek-chat",
        api_key_env="DEEPSEEK_API_KEY",
    ),
    LLMModel(
        id="deepseek-reasoner",
        name="DeepSeek Reasoner (R1)",
        base_url="https://api.deepseek.com/v1",
        model="deepseek-reasoner",
        api_key_env="DEEPSEEK_API_KEY",
    ),
    LLMModel(
        id="glm-4-flash",
        name="智谱 GLM-4 Flash",
        base_url="https://open.bigmodel.cn/api/paas/v4",
        model="glm-4-flash",
        api_key_env="ZHIPU_API_KEY",
    ),
    LLMModel(
        id="qwen-turbo",
        name="通义千问 Turbo",
        base_url="https://dashscope.aliyuncs.com/compatible-mode/v1",
        model="qwen-turbo",
        api_key_env="DASHSCOPE_API_KEY",
    ),
    LLMModel(
        id="moonshot-v1-8k",
        name="Kimi (Moonshot) 8K",
        base_url="https://api.moonshot.cn/v1",
        model="moonshot-v1-8k",
        api_key_env="MOONSHOT_API_KEY",
    ),
    LLMModel(
        id="gpt-4o-mini",
        name="GPT-4o Mini",
        base_url="https://api.openai.com/v1",
        model="gpt-4o-mini",
        api_key_env="OPENAI_API_KEY",
    ),
]


def list_available_models() -> list[LLMModel]:
    """返回当前已配置 key 的可用模型列表。"""
    settings = get_settings()
    available = []
    for m in PRESET_MODELS:
        key = getattr(settings, m.api_key_env, "")
        if key:
            available.append(m)
    return available


def _get_client(model_id: str | None = None) -> tuple[AsyncOpenAI, str]:
    """根据 model_id 构造对应的 AsyncOpenAI 客户端。

    Returns: (client, actual_model_name)
    """
    settings = get_settings()

    # 未指定 → 用第一个可用的模型
    model = None
    if model_id:
        model = next((m for m in PRESET_MODELS if m.id == model_id), None)
    if not model:
        available = list_available_models()
        if not available:
            raise RuntimeError(
                "未配置任何厂商 API Key。请在 .env 中至少配置一个："
                "DEEPSEEK_API_KEY / ZHIPU_API_KEY / DASHSCOPE_API_KEY / "
                "MOONSHOT_API_KEY / OPENAI_API_KEY"
            )
        model = available[0]

    api_key = getattr(settings, model.api_key_env, "")
    if not api_key:
        raise RuntimeError(
            f"模型 {model.name} 需要配置 {model.api_key_env}，但当前为空。"
        )

    return AsyncOpenAI(
        api_key=api_key,
        base_url=model.base_url,
        timeout=30.0,
    ), model.model


async def chat_completion(message: str, model_id: str | None = None) -> str:
    """把用户消息发给大模型，返回回复文本。

    - 不保存会话、不拼历史、不做工具调用
    """
    client, actual_model = _get_client(model_id)

    try:
        resp = await client.chat.completions.create(
            model=actual_model,
            messages=[{"role": "user", "content": message}],
            stream=False,
        )
        return resp.choices[0].message.content or ""
    except Exception as e:
        logger.error(f"OpenAI 兼容调用失败 (model={actual_model}): {e}")
        raise
