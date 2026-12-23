# 智能助手模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在辰光Agent平台内提供一个对话式 Copilot 入口，用户用自然语言提问平台数据（如「列出我创建的 Agent」「知识库有多少文档」「最近上线了哪些模型」），智能助手代表当前用户、按其权限调用后端只读接口，返回自然语言答案并附带引用数据。会话与消息持久化，后续可在对话日志中回看。

**Architecture:** 沿用五件套分层（api/service/repository/model/schema）。新增 `src/modules/assistant/` 模块，两张新表 `assistant_sessions` / `assistant_messages`。新增 `src/core/llm_client.py` 抽象大模型调用（供应商已存在的配置；未配置时降级为规则匹配 stub）。新增 `src/modules/assistant/tools.py` 注册表：把「意图」映射到只读后端 service 调用（Agent/模型/知识库/Prompt/工具的列表与统计）。助手**只读**——v1 不通过聊天执行写操作（创建/删除/发布），避免「一句话删库」的安全事故。前端新增独立聊天页 `app/src/pages/assistant/Chat.tsx` 与侧边栏入口，权限码 `assistant:use` 控制可见性。

**Tech Stack:** Python 3.13 / FastAPI 0.135 / SQLAlchemy 2.0 async / aiosqlite ；React 19 / TypeScript / Vite / React Router v7

**Spec:** `docs/prd/PROJECT_SPEC_V2.md` 第三部分（智能助手 Phase 2，本期从登记范围落地为 v1 只读 Copilot）

## Global Constraints

- **运行解释器**：所有后端命令用 `.venv/Scripts/python.exe`（例如 `.venv/Scripts/python.exe -m pytest ...`）。系统 `python` 未装 httpx/pytest_asyncio。
- **后端根目录**：仓库根 `c:\Users\24452\Downloads\rongchuang-agent-platform-v4`；源码在 `src/`，测试在 `test/`。无 `pytest.ini`/`pyproject.toml`，异步测试必须逐函数加 `@pytest.mark.asyncio`。
- **提交信息**：单行中文摘要（如「智能助手会话与消息表结构完成」）。**不要**加 `Co-Authored-By` 或任何署名尾注。
- **错误契约**：所有业务错误走 `BizException(code, message)`，全局处理器恒定返回 **HTTP 200**，错误码在 body 的 `code` 字段。**不得**改成真实 HTTP 状态码。
- **权限码**：新增 `assistant:use`（动作 `execute`），加入 `permission_codes.py` 的 `ENFORCED_CODES` 与 `PERMISSION_CODES`，总数从 49 变为 50。**不**新增 `assistant:read`/`assistant:create` 等拆分——助手的使用入口是单一动作。
- **超管**：`User.is_superuser == True` 绕过一切权限校验。不得削弱。
- **助手只读原则**：v1 的工具注册表只包含**只读** service 方法（`list_agents`、`list_models`、`list_knowledge_bases`、`list_prompts`、`list_tools`）。**禁止**接入任何写操作（create/update/delete/publish）。这是安全底线，任何改动不得突破。
- **权限透传**：助手代表用户调用后端 service 时，必须以**该用户的权限集**执行。实现方式：助手的 service 直接调用已存在的领域 service（它们已挂 `require_permission`），而非绕过校验。若用户无 `agent:read`，助手不得替他列出 Agent——应返回「你没有查看 Agent 的权限」。
- **LLM 依赖**：本期**不**要求真实 LLM 可用。`llm_client` 提供 `LLMClient` 抽象；未配置供应商模型时，`RuleBasedClient`（关键词匹配）作为默认实现，保证端到端可跑。真实 LLM 接入为后续任务。
- **前端 Mock 模式**：`VITE_USE_MOCK=true` 时助手返回预置 mock 对话，不发起真实请求。
- **既有失败测试**：`test/test_jwt.py::test_my_token` 与 `test/test_file_uploader.py::test_upload` 改动前即为 FAILED。不要修复，但确保改动后失败数不增加。
- **SQLite 无外键约束**：删除会话时必须显式删除关联消息行，不能依赖 `ondelete="CASCADE"`。

## Review Focus

以下五类输入/条件，最容易在上线后咬人。每一条都在其所属任务里配了测试：

1. **助手替越权用户拿到了数据** —— 用户有 `assistant:use` 但无 `agent:read`，助手调 Agent 列表应返回权限拒绝，而非静默返回空或兜底成功。期望：助手把后端的 403 转成自然语言「你没有查看 Agent 的权限」。→ Task 6
2. **会话消息孤儿行** —— SQLite 无外键，删除会话后消息仍留在表里。期望：删会话时显式删消息，对话日志不出现指向已删会话的幽灵消息。→ Task 4
3. **多轮会话上下文丢失** —— 第二轮提问时助手忘记第一轮说过什么。期望：同一 session_id 的消息按时间序拼入上下文。→ Task 5
4. **未配置 LLM 时整个端点 500** —— 供应商未配模型，助手调用不应崩溃。期望：降级为 `RuleBasedClient` 返回兜底答案，HTTP 200。→ Task 3
5. **前端在真实后端模式下调不存在的端点** —— 助手页若后端未启动，不得出现未捕获的网络错误阻断整个布局。期望：空态/错误态提示，不影响其他页面。→ Task 9

---

## 文件结构

**新增（后端）**

| 文件 | 职责 |
|------|------|
| `src/modules/assistant/__init__.py` | 包标识 |
| `src/modules/assistant/model.py` | `AssistantSession`、`AssistantMessage` 两张 ORM 表 |
| `src/modules/assistant/schema.py` | `ChatRequest`、`ChatResponse`、`SessionRead`、`MessageRead` 等 Pydantic |
| `src/modules/assistant/repository.py` | `AssistantSessionRepository`、`AssistantMessageRepository`，继承 `BaseRepository` |
| `src/modules/assistant/service.py` | `AssistantService`：会话管理、消息落库、编排 LLM+工具调用 |
| `src/modules/assistant/tools.py` | 工具注册表 `TOOL_REGISTRY`：意图 → 只读 service 调用映射 |
| `src/modules/assistant/api.py` | 路由 `/api/v1/assistant`：chat、会话列表、会话详情、删除会话 |
| `src/core/llm_client.py` | `LLMClient` 抽象基类 + `RuleBasedClient` 默认实现（关键词意图匹配） |
| `test/test_assistant_models.py` | 表结构与 Repository 单元测试 |
| `test/test_assistant_service.py` | 会话生命周期、消息落库、越权透传 |
| `test/test_assistant_api.py` | 端点级测试：chat、会话 CRUD、权限码 |
| `test/test_llm_client.py` | `RuleBasedClient` 意图匹配测试 |

**新增（前端）**

| 文件 | 职责 |
|------|------|
| `app/src/pages/assistant/Chat.tsx` | 对话页：消息列表 + 输入框 + 会话侧栏 |
| `app/src/services/api/assistant.ts` | 真实后端 API 层 |
| `app/src/services/mock/assistant.ts` | Mock 实现 |
| `app/src/services/assistant.ts` | USE_MOCK 切换单例 |

**修改**

| 文件 | 改动 |
|------|------|
| `src/core/permission_codes.py` | 新增 `assistant:use`，总数 49→50；更新 `test_permission_codes.py` 的计数断言 |
| `src/main.py` | 注册 assistant 路由 |
| `init_data.py` | `seed_auth()` 的权限 upsert 自动覆盖新码（已增量 upsert，无需额外逻辑） |
| `app/src/layouts/DashboardLayout.tsx` | 侧边栏新增「智能助手」菜单项，权限 `assistant:use` |
| `app/src/App.tsx` | 新增 `/assistant` 路由，挂 `PermissionRoute` |
| `app/src/services/mock/data/system.ts` | Mock 权限表加入 `assistant:use` |
| `docs/prd/PROJECT_SPEC_V2.md` | 第三部分标记为「已落地 v1 只读 Copilot」（可选，验收时做） |

---

### Task 1: 权限码新增 `assistant:use`

**Files:**
- Modify: `src/core/permission_codes.py`
- Test: `test/test_permission_codes.py`

**Interfaces:**
- Produces: `ENFORCED_CODES` 新增 `"assistant:use"`；`PERMISSION_CODES["assistant:use"] = "智能助手使用"`

- [ ] **Step 1: 写失败测试**

在 `test/test_permission_codes.py` 的 `test_total_code_count` 中更新断言：

```python
def test_total_code_count():
    assert len(PERMISSION_CODES) == 50          # 原 49 → 50
    assert len(ENFORCED_CODES) == 44             # 原 43 → 44
    assert len(RESERVED_CODES) == 6
    assert len(ENFORCED_CODES) + len(RESERVED_CODES) == 50
```

并新增一条：

```python
def test_assistant_use_code_exists():
    assert "assistant:use" in ENFORCED_CODES
    assert PERMISSION_CODES["assistant:use"] == "智能助手使用"
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_permission_codes.py -v`
Expected: FAIL — 计数断言失败（49 != 50）

- [ ] **Step 3: 实现**

在 `src/core/permission_codes.py` 的 `ENFORCED_CODES` 集合末尾追加 `"assistant:use"`（放在权限模块之后，作为独立分组），并在 `PERMISSION_CODES` 字典末尾追加 `"assistant:use": "智能助手使用"`。`ACTION_WORDS` 已有 `"execute"`，无需改动。

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_permission_codes.py -v`
Expected: 全部 PASS（含原有用例）

- [ ] **Step 5: 提交**

```bash
git add src/core/permission_codes.py test/test_permission_codes.py
git commit -m "新增 assistant:use 权限码"
```

---

### Task 2: 表结构与 Repository

**Files:**
- Create: `src/modules/assistant/__init__.py`、`model.py`、`repository.py`
- Test: `test/test_assistant_models.py`

**Interfaces:**
- Produces:
  - `AssistantSession` ORM：`id`、`user_id: int`（FK users.id）、`title: str`、`status: str`（active/ended）、`created_at`、`updated_at`
  - `AssistantMessage` ORM：`id`、`session_id: int`（FK assistant_sessions.id）、`role: str`（user/assistant/system）、`content: str`、`tool_calls: dict | None`（JSON，记录助手调了哪个工具、引用了哪些资源）、`created_at`
  - `AssistantSessionRepository(BaseRepository[AssistantSession])`：额外 `list_by_user(user_id, offset, limit)`
  - `AssistantMessageRepository(BaseRepository[AssistantMessage])`：额外 `list_by_session(session_id)`、`delete_by_session(session_id)`

- [ ] **Step 1: 写失败测试**

```python
# test/test_assistant_models.py
import pytest
from sqlalchemy import select, func
from src.modules.assistant.model import AssistantSession, AssistantMessage

pytestmark = pytest.mark.asyncio


async def test_create_session(db_session):
    s = AssistantSession(user_id=1, title="测试会话", status="active")
    db_session.add(s)
    await db_session.flush()
    assert s.id is not None
    assert s.status == "active"


async def test_message_belongs_to_session(db_session):
    s = AssistantSession(user_id=1, title="t", status="active")
    db_session.add(s)
    await db_session.flush()
    m = AssistantMessage(session_id=s.id, role="user", content="你好")
    db_session.add(m)
    await db_session.flush()
    assert m.session_id == s.id


async def test_delete_session_also_deletes_messages(db_session):
    # Review Focus 2：SQLite 无外键，必须显式删消息
    from src.modules.assistant.repository import AssistantMessageRepository
    s = AssistantSession(user_id=1, title="t", status="active")
    db_session.add(s)
    await db_session.flush()
    db_session.add(AssistantMessage(session_id=s.id, role="user", content="a"))
    await db_session.flush()
    repo = AssistantMessageRepository(db_session)
    await repo.delete_by_session(s.id)
    count = (await db_session.execute(
        select(func.count()).select_from(AssistantMessage))).scalar()
    assert count == 0
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_assistant_models.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'src.modules.assistant'`

- [ ] **Step 3: 实现**

`model.py`：两个表继承 `BaseModel`（含 `id`/`created_at`/`updated_at`）。`AssistantSession.user_id` 用 `BigInteger, ForeignKey("users.id", ondelete="CASCADE")`。`AssistantMessage.session_id` 用 `BigInteger, ForeignKey("assistant_sessions.id", ondelete="CASCADE")`（虽然 SQLite 不生效，但保留声明语义，代码层显式删）。`tool_calls` 用 `JSON, nullable=True`。

`repository.py`：两个 Repository 继承 `BaseRepository`。`delete_by_session` 用 `delete(AssistantMessage).where(AssistantMessage.session_id == session_id)` 显式删除（不依赖 ORM cascade）。

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_assistant_models.py -v`
Expected: 3 项全 PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/assistant/ test/test_assistant_models.py
git commit -m "智能助手会话与消息表结构及仓储完成"
```

---

### Task 3: LLM 客户端抽象与规则匹配实现

**Files:**
- Create: `src/core/llm_client.py`
- Test: `test/test_llm_client.py`

**Interfaces:**
- Produces:
  - `LLMClient` 抽象基类：`async def chat(self, messages: list[dict]) -> str`
  - `RuleBasedClient(LLMClient)`：关键词意图匹配，返回 `{"intent": "...", "reply": "..."}` 的自然语言包装
  - `get_llm_client() -> LLMClient`：工厂，返回 `RuleBasedClient`（本期固定）

- [ ] **Step 1: 写失败测试**

```python
# test/test_llm_client.py
import pytest
from src.core.llm_client import RuleBasedClient, get_llm_client

pytestmark = pytest.mark.asyncio


async def test_rule_based_detects_agent_intent():
    client = RuleBasedClient()
    reply = await client.chat([{"role": "user", "content": "列出我的Agent"}])
    assert "agent" in reply.lower() or "Agent" in reply


async def test_rule_based_detects_model_intent():
    client = RuleBasedClient()
    reply = await client.chat([{"role": "user", "content": "有哪些模型"}])
    assert "model" in reply.lower() or "模型" in reply


async def test_rule_based_fallback_for_unknown():
    client = RuleBasedClient()
    reply = await client.chat([{"role": "user", "content": "今天天气如何"}])
    assert len(reply) > 0  # 兜底返回，不抛异常


def test_factory_returns_rule_based():
    client = get_llm_client()
    assert isinstance(client, RuleBasedClient)
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_llm_client.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'src.core.llm_client'`

- [ ] **Step 3: 实现**

`RuleBasedClient.chat` 接收消息列表，取最后一条 user 消息，按关键词规则匹配意图（`agent`/`模型`/`知识库`/`prompt`/`工具`/兜底）。**本期只返回意图标签字符串**（如 `"intent:agent_list"`），真正的数据组装在 Task 5 的 service 编排里做。这样 LLM 抽象与业务编排解耦，未来替换为真实 LLM 时只改 `chat` 的返回格式。

规则示例（关键词 → 意图）：
- 含「agent」「智能体」→ `intent:agent_list`
- 含「模型」「model」→ `intent:model_list`
- 含「知识库」「文档」→ `intent:knowledge_list`
- 含「prompt」「提示词」→ `intent:prompt_list`
- 含「工具」「tool」→ `intent:tool_list`
- 兜底 → `intent:unknown`

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_llm_client.py -v`
Expected: 4 项全 PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/llm_client.py test/test_llm_client.py
git commit -m "LLM 客户端抽象与规则匹配实现"
```

---

### Task 4: Schema 定义

**Files:**
- Create: `src/modules/assistant/schema.py`

**Interfaces:**
- Produces:
  - `ChatRequest`：`message: str`、`session_id: int | None = None`（None 表示新会话）
  - `ChatResponse`：`session_id: int`、`reply: str`、`tool_calls: list[dict]`、`messages: list[MessageRead]`
  - `SessionRead`：`id`、`title`、`status`、`created_at`、`message_count: int`
  - `MessageRead`：`id`、`session_id`、`role`、`content`、`tool_calls: dict | None`、`created_at`

- [ ] **Step 1: 实现**

按既有模块的 schema 风格（Pydantic v2，`from_attributes=True`）。`ChatRequest.message` 限制 `min_length=1, max_length=2000`。`SessionRead.message_count` 由 service 填充，非 ORM 字段。

- [ ] **Step 2: 类型检查**

Run: `.venv/Scripts/python.exe -c "from src.modules.assistant.schema import ChatRequest; print(ChatRequest(message='hi').model_dump())"`
Expected: 输出 `{'message': 'hi', 'session_id': None}`

- [ ] **Step 3: 提交**

```bash
git add src/modules/assistant/schema.py
git commit -m "智能助手 Schema 定义完成"
```

---

### Task 5: 工具注册表与 Service 编排

**Files:**
- Create: `src/modules/assistant/tools.py`、`service.py`
- Test: `test/test_assistant_service.py`

**Interfaces:**
- Consumes: `AssistantSessionRepository`、`AssistantMessageRepository`（Task 2）、`get_llm_client()`（Task 3）
- Produces:
  - `TOOL_REGISTRY: dict[str, callable]` — 意图 → 只读 service 方法
  - `AssistantService.chat(message, session_id, current_user) -> ChatResponse`
  - `AssistantService.list_sessions(user_id) -> list[SessionRead]`
  - `AssistantService.get_session(session_id, user_id) -> list[MessageRead]`
  - `AssistantService.delete_session(session_id, user_id) -> None`

- [ ] **Step 1: 写失败测试**

```python
# test/test_assistant_service.py
import pytest
from src.modules.assistant.service import AssistantService

pytestmark = pytest.mark.asyncio


async def test_chat_creates_new_session(db_session):
    svc = AssistantService(db_session)
    current = type("C", (), {"id": 1, "is_superuser": True, "permission_codes": set()})()
    resp = await svc.chat("列出我的Agent", None, current)
    assert resp.session_id is not None
    assert len(resp.messages) >= 2  # user + assistant


async def test_chat_appends_to_existing_session(db_session):
    # Review Focus 3：多轮上下文
    svc = AssistantService(db_session)
    current = type("C", (), {"id": 1, "is_superuser": True, "permission_codes": set()})()
    r1 = await svc.chat("你好", None, current)
    r2 = await svc.chat("我刚才说了什么？", r1.session_id, current)
    assert r2.session_id == r1.session_id
    msgs = await svc.get_session(r1.session_id, current)
    assert len(msgs) == 4  # 2 user + 2 assistant


async def test_chat_without_agent_permission_refuses(db_session):
    # Review Focus 1：越权透传
    svc = AssistantService(db_session)
    current = type("C", (), {"id": 1, "is_superuser": False, "permission_codes": set()})()
    resp = await svc.chat("列出我的Agent", None, current)
    assert "权限" in resp.reply or "无权" in resp.reply


async def test_delete_session_removes_messages(db_session):
    # Review Focus 2
    svc = AssistantService(db_session)
    current = type("C", (), {"id": 1, "is_superuser": True, "permission_codes": set()})()
    r = await svc.chat("test", None, current)
    await svc.delete_session(r.session_id, current)
    msgs = await svc.get_session(r.session_id, current)
    assert msgs == []
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_assistant_service.py -v`
Expected: FAIL — `AssistantService` 不存在

- [ ] **Step 3: 实现**

`tools.py`：注册表映射意图到领域 service 的只读方法。**关键**：调用前检查 `current_user.permission_codes` 是否包含对应模块的 `:read` 码；不包含则返回权限拒绝字典。本期用「权限码预检查」而非直接调领域 service（领域 service 的 `require_permission` 是 FastAPI 依赖层，service 层直接调用不触发依赖），这样实现更简单且行为可预测：

```python
# tools.py 核心逻辑
TOOL_REGISTRY = {
    "intent:agent_list": ("agent:read", "AgentService.list_agents"),
    "intent:model_list": ("model:read", "ModelService.list_models"),
    # ...
}

async def execute_tool(intent, db, current):
    required_perm, _ = TOOL_REGISTRY[intent]
    if not current.is_superuser and required_perm not in current.permission_codes:
        return {"ok": False, "error": f"你没有{required_perm}权限"}
    # 调用对应 service 拿数据，格式化为自然语言摘要
```

`service.py`：`chat` 编排流程：
1. 取/建会话（`session_id` 为 None 则新建，标题取首条消息前 30 字）
2. 落库 user 消息
3. 调 `get_llm_client().chat(历史消息)` 拿意图
4. 调 `execute_tool` 拿数据或权限拒绝
5. 组装自然语言 reply（如「你有 3 个 Agent：A、B、C」或「你没有查看 Agent 的权限」）
6. 落库 assistant 消息（含 `tool_calls` 记录）
7. 返回 `ChatResponse`

`delete_session`：先 `delete_by_session` 删消息，再删会话（显式两步，不依赖外键）。

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_assistant_service.py -v`
Expected: 4 项全 PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/assistant/tools.py src/modules/assistant/service.py test/test_assistant_service.py
git commit -m "智能助手工具注册表与服务编排完成"
```

---

### Task 6: API 端点

**Files:**
- Create: `src/modules/assistant/api.py`
- Modify: `src/main.py`
- Test: `test/test_assistant_api.py`

**Interfaces:**
- Consumes: `AssistantService`（Task 5）、`require_permission`（RBAC Task 3）
- Produces:
  - `POST /api/v1/assistant/chat` → `ResponseSchema[ChatResponse]`，权限 `assistant:use`
  - `GET /api/v1/assistant/sessions` → `ResponseSchema[list[SessionRead]]`，权限 `assistant:use`
  - `GET /api/v1/assistant/sessions/{session_id}` → `ResponseSchema[list[MessageRead]]`，权限 `assistant:use`
  - `DELETE /api/v1/assistant/sessions/{session_id}` → `ResponseSchema`，权限 `assistant:use`

- [ ] **Step 1: 写失败测试**

```python
# test/test_assistant_api.py
import pytest

pytestmark = pytest.mark.asyncio


async def test_chat_requires_auth(client):
    resp = await client.post("/api/v1/assistant/chat", json={"message": "hi"})
    assert resp.json()["code"] == 401


async def test_chat_with_permission_succeeds(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    resp = await client.post("/api/v1/assistant/chat", json={"message": "列出我的Agent"}, headers=h)
    assert resp.json()["code"] == 200
    data = resp.json()["data"]
    assert data["session_id"] is not None
    assert data["reply"]


async def test_viewer_can_use_assistant(client, seed_rbac):
    # viewer 有 assistant:use（viewer = 所有 read 码）
    h = {"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"}
    resp = await client.post("/api/v1/assistant/chat", json={"message": "你好"}, headers=h)
    assert resp.json()["code"] == 200


async def test_delete_session_removes_history(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    created = await client.post("/api/v1/assistant/chat", json={"message": "hi"}, headers=h)
    sid = created.json()["data"]["session_id"]
    deleted = await client.delete(f"/api/v1/assistant/sessions/{sid}", headers=h)
    assert deleted.json()["code"] == 200
    detail = await client.get(f"/api/v1/assistant/sessions/{sid}", headers=h)
    assert detail.json()["data"] == []
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_assistant_api.py -v`
Expected: FAIL — 端点不存在（404）

- [ ] **Step 3: 实现**

`api.py`：四个端点全部挂 `Depends(require_permission("assistant:use"))`。`chat` 端点接收 `ChatRequest`，调 `svc.chat(data.message, data.session_id, current)`。注意 `current` 是 `CurrentUser` 对象（含 `id`/`is_superuser`/`permission_codes`），直接传给 service。

`main.py`：参照既有路由注册方式，`from src.modules.assistant.api import router as assistant_router` 并 `app.include_router(assistant_router, prefix="/api/v1")`。

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_assistant_api.py -v`
Expected: 4 项全 PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/assistant/api.py src/main.py test/test_assistant_api.py
git commit -m "智能助手 API 端点与路由注册完成"
```

---

### Task 7: 数据库迁移与种子

**Files:**
- Modify: `init_data.py`（确认权限 upsert 覆盖新码）
- Test: 手工验证

- [ ] **Step 1: 生成迁移**

Run: `.venv/Scripts/python.exe -m alembic revision --autogenerate -m "assistant sessions and messages tables"`
Expected: 生成迁移文件，包含 `assistant_sessions` 与 `assistant_messages` 建表

- [ ] **Step 2: 应用迁移**

Run: `.venv/Scripts/python.exe -m alembic upgrade head`
Expected: 无报错

- [ ] **Step 3: 重跑种子确认权限码覆盖**

Run: `.venv/Scripts/python.exe init_data.py`
再跑 `.venv/Scripts/python.exe -m pytest test/test_seed.py -v`
Expected: 种子脚本幂等，`assistant:use` 被 upsert 进 permissions 表

- [ ] **Step 4: 提交**

```bash
git add alembic/versions/ init_data.py
git commit -m "智能助手表结构迁移与种子数据"
```

---

### Task 8: 前端服务层

**Files:**
- Create: `app/src/services/api/assistant.ts`、`app/src/services/mock/assistant.ts`、`app/src/services/assistant.ts`
- Modify: `app/src/services/mock/data/system.ts`

**Interfaces:**
- Produces: `chat(message, sessionId?)`、`listSessions()`、`getSessionMessages(sessionId)`、`deleteSession(sessionId)`

- [ ] **Step 1: 实现真实 API 层**

`api/assistant.ts` 按既有 `api/system.ts` 模式，导出单例，类型镜像后端 schema。

- [ ] **Step 2: 实现 Mock 层**

`mock/assistant.ts` 返回预置对话：一条欢迎消息 + 对任意输入返回固定回复（「这是 Mock 回复」）。Mock 模式不发起真实请求。

- [ ] **Step 3: 实现切换单例**

`services/assistant.ts`：`USE_MOCK ? mock : api`，导出类型 `ChatRequest`/`ChatResponse`/`SessionRead`/`MessageRead`。

- [ ] **Step 4: 更新 Mock 权限表**

`mock/data/system.ts` 的 mock 权限列表加入 `{ id: 50, code: 'assistant:use', name: '智能助手使用' }`。

- [ ] **Step 5: 构建验证**

Run: `cd app && npm.cmd run build`
Expected: 构建成功

- [ ] **Step 6: 提交**

```bash
git add app/src/services/
git commit -m "智能助手前端服务层完成"
```

---

### Task 9: 前端聊天页面

**Files:**
- Create: `app/src/pages/assistant/Chat.tsx`
- Modify: `app/src/layouts/DashboardLayout.tsx`、`app/src/App.tsx`

- [ ] **Step 1: 实现聊天页**

`Chat.tsx` 布局参照既有 `agent/Test.tsx` 的对话窗口风格：左侧会话列表（可新建/删除），右侧消息气泡区 + 底部输入框。调 `chat()` 发送，用返回的 `messages` 更新列表。错误态：捕获网络错误，显示「助手暂时不可用」提示（Review Focus 5），不阻断布局。

- [ ] **Step 2: 侧边栏菜单**

`DashboardLayout.tsx` 的 `menuItems` 数组在「工作台」之后插入：
```typescript
{ path: '/assistant', icon: Sparkles, label: '智能助手', permission: 'assistant:use' },
```
从 `lucide-react` 导入 `Sparkles` 图标。

- [ ] **Step 3: 路由注册**

`App.tsx` 增加路由 `<PermissionRoute permission="assistant:use">` 包裹 `<Chat />`，路径 `/assistant`。

- [ ] **Step 4: 手工验证**

| 账号 | 期望 |
|------|------|
| `admin` | 侧边栏看到「智能助手」，进入后可对话 |
| `viewer1` | 看到菜单（viewer 含所有 read 码，含 assistant:use），可对话 |
| 无 `assistant:use` 的账号 | 菜单不可见，URL 直达显示无权限页 |
| 后端未启动（Mock=false） | 显示错误提示，不白屏 |

- [ ] **Step 5: 构建与 lint**

Run: `cd app && npm.cmd run build && npm.cmd run lint`
Expected: 均成功

- [ ] **Step 6: 提交**

```bash
git add app/src/pages/assistant/ app/src/layouts/DashboardLayout.tsx app/src/App.tsx
git commit -m "智能助手聊天页面与菜单路由完成"
```

---

### Task 10: 端到端验收

**Files:**
- Create: `docs/prd/智能助手_验收记录.md`

- [ ] **Step 1: 后端全量测试**

Run: `.venv/Scripts/python.exe -m pytest test/ -v`
Expected: 新增测试全部 PASS；既有两个失败测试仍 FAILED，失败数不增加

- [ ] **Step 2: 启动前后端手工走查**

`start.bat` 一键启动，用 `admin` 登录：
1. 侧边栏出现「智能助手」
2. 进入后发送「列出我的Agent」→ 返回自然语言摘要（含 Agent 名称）
3. 发送「有哪些模型」→ 返回模型列表摘要
4. 发送「今天天气如何」→ 返回兜底回复
5. 左侧会话列表出现刚才的会话，可删除
6. 刷新页面后会话仍在（持久化）

- [ ] **Step 3: 越权验证**

用一个无 `agent:read` 但有 `assistant:use` 的账号（手工配置一个角色），发送「列出我的Agent」→ 应返回「你没有查看 Agent 的权限」，不返回数据。

- [ ] **Step 4: 记录验收结果**

把每项观察结果记入 `docs/prd/智能助手_验收记录.md`。

- [ ] **Step 5: 提交**

```bash
git add docs/prd/智能助手_验收记录.md
git commit -m "智能助手模块验收记录"
```

---

## 自检记录

**1. Spec 覆盖**

| Spec 章节 | 任务 |
|-----------|------|
| 第三部分：面向谁、入口在哪 | Task 9（侧边栏入口 + 独立页面） |
| 第三部分：能操作哪些平台资源 | Task 5（只读工具注册表） |
| 第三部分：以谁的权限执行 | Task 5、Task 6（权限透传预检查） |
| 第三部分：与现有 Agent 模块的边界 | 助手是「查询平台数据的 Copilot」，Agent 是「被管理的资源」；助手不创建/修改 Agent |
| RBAC 权限码规范 | Task 1（assistant:use） |
| RBAC 种子数据 | Task 7 |
| 既有约束（BizException、超管、SQLite 无外键） | Task 2、Task 5 |

**2. 步骤扫描**：Task 1–Task 7 为后端 TDD（写测试→跑失败→实现→跑通过→提交）；Task 8–Task 9 因前端无测试运行器，用手工验证 + 构建/lint 替代；Task 10 端到端验收。

**3. 类型一致性**：`CurrentUser`（`id`/`is_superuser`/`permission_codes`）在 Task 6 的 API 层消费、Task 5 的 service 层接收；`ChatRequest.message`/`session_id` 前后端对齐；`SessionRead.message_count` 由 service 填充。

**4. Review Focus**：5 条已全部落位（Task 6 越权透传、Task 2 孤儿消息、Task 5 多轮上下文、Task 3 LLM 降级、Task 9 前端空态），见文首列表。

**5. 非目标边界**：v1 **不**做——写操作（聊天创建/删除资源）、流式响应（SSE）、真实 LLM 接入（本期用 RuleBasedClient）、多 Agent 编排、复杂工作流。这些列入后续版本。
