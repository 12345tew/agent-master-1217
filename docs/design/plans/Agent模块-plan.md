# Agent 管理模块设计计划书

> 模块路径：`src/modules/agent/`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 附录 A.1（Agent）、§2.5.1–2.5.3
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| Agent CRUD（列表/详情/创建/编辑/删除） | `agent/{api,service,repository}.py` | 已实现 |
| 发布 / 回滚（版本快照） | agent 模块 | `POST /agents/{id}/publish`、`POST /agents/{id}/rollback` |
| 启动 / 停止 | agent 模块 | `POST /agents/{id}/start`、`POST /agents/{id}/stop` → `agent:publish` |
| 版本列表 | agent 模块 | `GET /agents/{id}/versions` → `agent:read` |
| 端点级权限码挂载 | agent 模块 api | 5 个码（附录 A.1） |

**不在本模块范围**：模型/供应商/知识库/工具/Prompt 自身 CRUD；智能助手（Phase 2，仅登记）。

---

## 二、数据库设计

### 2.1 概念模型（类图）

```mermaid
classDiagram
    class Agent {
        +int id
        +string name
        +string? description
        +string type
        +string status
        +int? model_id
        +dict? config
        +float success_rate
        +int call_count_7d
        +string version
        +string? created_by
        +datetime created_at
        +datetime updated_at
        +list~AgentVersion~ versions
    }
    class AgentVersion {
        +int id
        +int agent_id
        +string version
        +dict? config
        +string? changelog
        +bool is_current
        +string? published_by
        +datetime? published_at
    }
    class LLMModel {
        +int id
        +string name
    }
    Agent "1" --> "0..*" AgentVersion : 版本快照
    LLMModel "1" --> "0..*" Agent : model_id
```

- 版本控制：Agent 用语义化版本字符串（`v1.0`）；发布创建 `AgentVersion` 快照；`is_current` 标记当前版本；回滚把目标版本配置回写到 Agent。
- 一个 Agent 恰好一个 `is_current=True` 版本（service 层约束）。
- Agent 的 `config`（JSON）可引用模型/知识库/工具/Prompt（引用关系在 JSON 内，无独立关联表）。

### 2.2 物理模型（ER 模型）

```mermaid
erDiagram
    agents {
        bigint id PK "自增主键（SQLite 为 INTEGER）"
        varchar(200) name "Agent 名称"
        text description "描述（可空）"
        varchar(50) type "conversation/tool/analysis/creative/workflow"
        varchar(50) status "active/inactive/error/draft"
        bigint model_id FK "关联模型（可空，SET NULL）"
        json config "Agent 完整配置（可空）"
        decimal success_rate "成功率 %（Numeric(5,2)）"
        int call_count_7d "近7天调用次数"
        varchar(50) version "当前版本号（默认 v0.1）"
        varchar(100) created_by "创建者（可空）"
        datetime created_at
        datetime updated_at
    }
    agent_versions {
        bigint id PK
        bigint agent_id FK "所属 Agent（CASCADE）"
        varchar(50) version "版本号"
        json config "该版本配置快照（可空）"
        varchar(500) changelog "变更说明（可空）"
        bool is_current "是否当前版本"
        varchar(100) published_by "发布者（可空）"
        datetime published_at "发布时间（可空）"
        datetime created_at
        datetime updated_at
    }
    models {
        bigint id PK
        varchar(100) name
    }
    models ||--o{ agents : "model_id（SET NULL）"
    agents ||--o{ agent_versions : "agent_id"
```

字段来源：`src/modules/agent/model.py`（`Agent`、`AgentVersion` 继承 `BaseModel`）。`versions` 关系 `order_by=AgentVersion.id.desc()`、`cascade="all, delete-orphan"`。

> ⚠️ SQLite 未启用外键约束：删除 Agent 时依赖 ORM 关系删除 `agent_versions`（或显式删除），不得只删 `agents` 行。

---

## 三、认证与权限契约（端点清单）

| 方法 | 路径 | 权限码 |
|------|------|--------|
| GET | `/api/v1/agents` | `agent:read` |
| GET | `/api/v1/agents/{id}` | `agent:read` |
| GET | `/api/v1/agents/{id}/versions` | `agent:read` |
| POST | `/api/v1/agents` | `agent:create` |
| PUT | `/api/v1/agents/{id}` | `agent:update` |
| DELETE | `/api/v1/agents/{id}` | `agent:delete` |
| POST | `/api/v1/agents/{id}/publish` | `agent:publish` |
| POST | `/api/v1/agents/{id}/rollback` | `agent:publish` |
| POST | `/api/v1/agents/{id}/start` | `agent:publish` |
| POST | `/api/v1/agents/{id}/stop` | `agent:publish` |

> 规则：一个端点恰好一个码，不叠加（`publish` 不额外要求 `update`）。

---

## 四、UI 设计（静态原型，HTML+CSS+JS）

| 页面 | 路由 | 原型产出 | 要点 |
|------|------|---------|------|
| Agent 列表 | `/agents` | `docs/design/ui/prototype/agents-list.html` | 表格/卡片：名称、类型、状态、版本、成功率、近7天调用、操作；顶部「创建 Agent」；筛选栏 |
| 创建/编辑 Agent | `/agents/create`、`/agents/:id/edit` | `docs/design/ui/prototype/agents-form.html` | 基本信息 + 模型选择 + 配置（Prompt/知识库/工具/参数）；分步或分区表单 |
| Agent 详情 | `/agents/:id` | `docs/design/ui/prototype/agents-detail.html` | 概览、配置、版本、发布/回滚/启停入口 |
| 版本历史 | `/agents/:id/versions` | `docs/design/ui/prototype/agents-versions.html` | 版本列表、变更说明、当前版本标记、回滚操作 |
| 测试 | `/agents/:id/test` | `docs/design/ui/prototype/agents-test.html` | 对话输入/输出、测试结果展示 |
| 监控 | `/agents/:id/monitor` | `docs/design/ui/prototype/agents-monitor.html` | 调用量/成功率趋势、错误日志（静态占位图表） |

视觉规范沿用 `docs/design/ui/ChenguangAgentDesign.md` 与 `docs/ui/v2_agents.html`。
**权限显隐**：创建（`agent:create`）、编辑（`agent:update`）、删除（`agent:delete`）、发布/回滚/启停（`agent:publish`）。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 1 | 无 token 调受保护端点 | 401 语义 |
| 2 | `viewer1` 调写接口 | 403，数据库无变更 |
| 3 | `operator1` 删除 Agent | `code=403`（operator 无 delete） |
| 4 | `operator1` 创建 Agent | 成功 |
| 5 | `admin` 调任一接口 | 全部成功 |
| 7 | `viewer1` 前端 | 无创建/删除按钮 |
| 9 | 直接输入 URL 访问 `/agents/1/test` 等子路由 | 显示「无权限」页，不跳登录 |

---

## 六、风险与注意事项

1. **operator 能改不能删**：`operator` 角色含 `agent:create`/`agent:update`/`agent:publish`，**不含** `agent:delete`（附录 B，验收 3）。
2. 发布/回滚的 `is_current` 切换需事务内完成，防多 current。
3. 子路由（`/agents/:id/test`、`/monitor`、`/versions`）继承 `agent:read` 路由拦截（PRD §2.5.7 第 4 条）。
4. 删除 Agent 要清理 `agent_versions`（SQLite 无外键级联）。

---

## 七、与其他计划书的关系

- 《模型管理模块-plan.md》：`model_id` 引用。
- 《Prompt管理模块-plan.md》、《知识库管理模块-plan.md》、《工具管理模块-plan.md》：`config` 内的引用关系。
- 《RBAC-授权模块-plan.md》：`agent:*` 权限码。
- 《前端权限控制-plan.md》：路由拦截与按钮显隐。
