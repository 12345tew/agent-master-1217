"""LLM 客户端抽象与实现。

提供两层能力：
1. LLMClient 抽象基类 —— chat(messages) 返回回复文本
2. 工厂 get_llm_client(db) —— 自动检测有无可用的默认模型供应商，
   有则返回 OpenAICompatibleClient，无则降级 RuleBasedClient。

RuleBasedClient 兜底：关键词意图匹配，保证无外部依赖时端到端可跑。
OpenAICompatibleClient：调用 OpenAI 兼容协议的 /chat/completions 端点。
"""

from abc import ABC, abstractmethod
from typing import AsyncIterator

import httpx
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from loguru import logger
from src.modules.model.model import LLMModel
from src.modules.provider.model import ModelProvider


# ---- System Prompt ----

ASSISTANT_SYSTEM_PROMPT = """你是辰光Agent平台的智能助手。你的职责是：
1. 回答用户关于平台数据的问题（Agent、模型、知识库、Prompt、工具）
2. 用中文简洁自然地回复
3. 如果你不确定，诚实说明，不要编造数据
4. 你只能查询数据，不能执行任何修改操作
"""


class LLMClient(ABC):
    """LLM 客户端抽象基类。"""

    @abstractmethod
    async def chat(self, messages: list[dict]) -> str:
        """接收消息列表 [{role, content}, ...]，返回完整回复文本。"""
        ...

    async def chat_stream(self, messages: list[dict]) -> AsyncIterator[str]:
        """流式版本：逐 token yield。默认退化为非流式（一次性 yield 全文）。"""
        text = await self.chat(messages)
        yield text


# ---- 规则匹配（兜底） ----

_KEYWORD_RULES: list[tuple[tuple[str, ...], str]] = [
    (("agent", "智能体", "助手"), "intent:agent_list"),
    (("模型", "model"), "intent:model_list"),
    (("知识库", "文档", "knowledge"), "intent:knowledge_list"),
    (("prompt", "提示词"), "intent:prompt_list"),
    (("工具", "tool"), "intent:tool_list"),
]


class RuleBasedClient(LLMClient):
    """基于关键词匹配的规则客户端（兜底实现）。"""

    async def chat(self, messages: list[dict]) -> str:
        last_user_msg = ""
        for msg in reversed(messages):
            if msg.get("role") == "user":
                last_user_msg = msg.get("content", "")
                break

        text = last_user_msg.lower()
        for keywords, intent in _KEYWORD_RULES:
            for kw in keywords:
                if kw.lower() in text:
                    return intent
        return "intent:unknown"


# ---- OpenAI 兼容协议客户端 ----

class OpenAICompatibleClient(LLMClient):
    """调用 OpenAI 兼容协议 /chat/completions 的客户端。"""

    def __init__(self, endpoint: str, api_key: str, model_id: str):
        # endpoint 形如 https://api.openai.com/v1
        self.endpoint = endpoint.rstrip("/")
        self.api_key = api_key
        self.model_id = model_id

    async def chat(self, messages: list[dict]) -> str:
        """非流式调用，返回完整回复。"""
        # 注入 system prompt
        full_messages = [{"role": "system", "content": ASSISTANT_SYSTEM_PROMPT}] + messages

        url = f"{self.endpoint}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.model_id,
            "messages": full_messages,
            "stream": False,
        }

        try:
            async with httpx.AsyncClient(timeout=60) as client:
                resp = await client.post(url, json=payload, headers=headers)
                resp.raise_for_status()
                data = resp.json()
                return data["choices"][0]["message"]["content"]
        except Exception as e:
            logger.error(f"LLM API 调用失败: {e}")
            raise

    async def chat_stream(self, messages: list[dict]) -> AsyncIterator[str]:
        """流式调用，逐 token yield 回复片段。"""
        full_messages = [{"role": "system", "content": ASSISTANT_SYSTEM_PROMPT}] + messages

        url = f"{self.endpoint}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": self.model_id,
            "messages": full_messages,
            "stream": True,
        }

        try:
            async with httpx.AsyncClient(timeout=120) as client:
                async with client.stream("POST", url, json=payload, headers=headers) as resp:
                    resp.raise_for_status()
                    async for line in resp.aiter_lines():
                        if not line.startswith("data: "):
                            continue
                        data_str = line[6:]  # 去掉 "data: " 前缀
                        if data_str.strip() == "[DONE]":
                            break
                        try:
                            import json
                            chunk = json.loads(data_str)
                            delta = chunk["choices"][0].get("delta", {})
                            content = delta.get("content", "")
                            if content:
                                yield content
                        except (json.JSONDecodeError, KeyError, IndexError):
                            continue
        except Exception as e:
            logger.error(f"LLM 流式调用失败: {e}")
            raise


# ---- 工厂 ----

async def get_llm_client(db: AsyncSession) -> LLMClient:
    """LLM 客户端工厂。

    优先检测数据库中是否有默认模型 + 关联供应商（endpoint + api_key）。
    有则返回 OpenAICompatibleClient，无则降级 RuleBasedClient。
    """
    # 查询默认模型
    stmt = select(LLMModel).where(LLMModel.is_default == True)  # noqa: E712
    result = await db.execute(stmt)
    model = result.scalar_one_or_none()

    if not model:
        logger.info("未找到默认模型，降级为 RuleBasedClient")
        return RuleBasedClient()

    # 加载关联供应商
    provider_stmt = select(ModelProvider).where(ModelProvider.id == model.provider_id)
    provider_result = await db.execute(provider_stmt)
    provider = provider_result.scalar_one_or_none()

    if not provider or not provider.endpoint or not provider.api_key:
        logger.info("供应商配置不完整，降级为 RuleBasedClient")
        return RuleBasedClient()

    logger.info(f"使用真实 LLM: model={model.model_id}, provider={provider.name}")
    return OpenAICompatibleClient(
        endpoint=provider.endpoint,
        api_key=provider.api_key,
        model_id=model.model_id,
    )
