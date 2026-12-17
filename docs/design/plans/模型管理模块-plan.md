# 模型管理模块设计计划书

> 模块路径：`src/modules/model/`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 附录 A.1（模型）
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| LLM 模型条目 CRUD（查询/添加/编辑/删除） | `model/{api,service,repository,schema}.py` | 已实现；ORM 类名 `LLMModel`，表名 `models` |
| 端点级权限码挂载 | model 模块 api | 4 个码（附录 A.1） |

**不在本模块范围**：供应商管理（供应商管理模块）、Agent 绑定模型（Agent 模块通过 `model_id` 引用）。

---

## 二、数据库设计

### 2.1 概念模型（类图）

```mermaid
classDiagram
    class LLMModel {
        +int id
        +string name
        +string model_id
        +int provider_id
        +string? capabilities
        +int context_length
        +string status
        +float input_price
        +float output_price
        +string currency
        +bool is_default
        +string? description
        +datetime created_at
        +datetime updated_at
    }
    class ModelProvider {
        +int id
        +string name
    }
    class Agent {
        +int id
        +string name
        +int? model_id
    }
    ModelProvider "1" --> "0..*" LLMModel : provider_id
    LLMModel "1" --> "0..*" Agent : model_id
```

### 2.2 物理模型（ER 模型）

```mermaid
erDiagram
    models {
        bigint id PK "自增主键（SQLite 为 INTEGER）"
        varchar(100) name "模型显示名称"
        varchar(100) model_id UK "外部模型标识（唯一，如 gpt-4o）"
        bigint provider_id FK "所属供应商（CASCADE）"
        varchar(500) capabilities "能力标签，逗号分隔（可空）"
        int context_length "上下文窗口大小（默认 4096）"
        varchar(50) status "状态：available/unavailable/rate_limited（默认 available）"
        decimal input_price "输入价格（Numeric(10,6)，每 1K tokens）"
        decimal output_price "输出价格（Numeric(10,6)，每 1K tokens）"
        varchar(10) currency "币种（默认 USD）"
        bool is_default "是否默认模型（默认 false）"
        text description "模型描述（可空）"
        datetime created_at
        datetime updated_at
    }
    model_providers {
        bigint id PK
        varchar(100) name
    }
    agents {
        bigint id PK
        bigint model_id FK "可空，SET NULL"
    }
    model_providers ||--o{ models : "provider_id"
    models |o--o{ agents : "model_id（可空）"
```

字段来源：`src/modules/model/model.py`（`LLMModel` 继承 `BaseModel`）。`agents.model_id` 的 FK 为 `ondelete="SET NULL"`、nullable（见 `src/modules/agent/model.py`）。

---

## 三、认证与权限契约（端点清单）

| 方法 | 路径 | 权限码 |
|------|------|--------|
| GET | `/api/v1/models` | `model:read` |
| GET | `/api/v1/models/{id}` | `model:read` |
| POST | `/api/v1/models` | `model:create` |
| PUT | `/api/v1/models/{id}` | `model:update` |
| DELETE | `/api/v1/models/{id}` | `model:delete` |

---

## 四、UI 设计（静态原型，HTML+CSS+JS）

页面归属：`/models`（列表）、`/models/create`、`/models/:id/edit`、`/models/:id/test`。

| 页面 | 路由 | 原型产出 | 要点 |
|------|------|---------|------|
| 模型列表 | `/models` | `docs/design/ui/prototype/models-list.html` | 表格列：名称、模型标识、供应商、状态、上下文长度、价格、默认标记、操作；顶部「添加模型」；删除确认弹窗 |
| 模型表单 | `/models/create`、`/models/:id/edit` | `docs/design/ui/prototype/models-form.html` | 字段：名称、模型标识、供应商下拉、能力、上下文长度、输入/输出价格、币种、状态、是否默认、描述 |
| 模型测试 | `/models/:id/test` | `docs/design/ui/prototype/models-test.html` | 输入 prompt、发送测试、展示响应/延迟结果 |

视觉规范沿用 `docs/design/ui/ChenguangAgentDesign.md` 与 `docs/ui/v3_models.html`。
**权限显隐**：添加（`model:create`）、编辑（`model:update`）、删除（`model:delete`）。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 1 | 无 token 调受保护端点 | 401 语义 |
| 2 | `viewer1` 调写接口 | 403 |
| 5 | `admin` 调任一接口 | 全部成功 |
| 7 | `viewer1` 前端 | 无添加/编辑/删除按钮 |

---

## 六、风险与注意事项

1. `model_id` 与 `name` 命名区分：`model_id` 是外部模型标识（如 `gpt-4o`），`name` 是显示名；接口/原型不要混淆。
2. 删除模型时 `agents.model_id` 置空（`ondelete="SET NULL"`），但 SQLite 未启用外键约束，service 层应显式处理，避免悬空引用。
3. `is_default` 只应有一个默认模型（service 层约束由既有实现保证，计划记录约定）。

---

## 七、与其他计划书的关系

- 《供应商管理模块-plan.md》：`provider_id` 外键来源。
- 《Agent模块-plan.md》：Agent 引用 `model_id`。
- 《前端权限控制-plan.md》：按钮显隐机制。
