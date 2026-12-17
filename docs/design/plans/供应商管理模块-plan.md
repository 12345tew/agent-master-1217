# 供应商管理模块设计计划书

> 模块路径：`src/modules/provider/`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 附录 A.1（供应商）、第一部分完成度表
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| 模型供应商 CRUD（创建/查询/更新/删除） | `provider/{api,service,repository,schema}.py` | 已实现 |
| 连接测试 `POST /providers/{id}/test` | provider 模块 | 已实现，本期挂 `provider:test` |
| 端点级权限码挂载 | provider 模块 api | 5 个码（附录 A.1） |

**不在本模块范围**：具体模型条目管理（模型管理模块，通过 `provider_id` 关联）、API 密钥管理（后续模块，权限码 `system:apikey` 预留）。

---

## 二、数据库设计

### 2.1 概念模型（类图）

```mermaid
classDiagram
    class ModelProvider {
        +int id
        +string name
        +string type
        +string status
        +string endpoint
        +string? api_key
        +string? description
        +datetime created_at
        +datetime updated_at
    }
    class LLMModel {
        +int id
        +string name
        +string model_id
        +int provider_id
    }
    ModelProvider "1" --> "0..*" LLMModel : 提供
```

- 一个供应商可挂多个模型；`LLMModel.provider_id` 为外键指向 `model_providers.id`。
- `api_key` 为敏感字段：数据库 `Text` 列存储；`ProviderRead` **不返回** `api_key`（仅 `ProviderCreate`/`ProviderUpdate` 接收）；不得写入日志明文。

### 2.2 物理模型（ER 模型）

```mermaid
erDiagram
    model_providers {
        bigint id PK "自增主键（SQLite 为 INTEGER）"
        varchar(100) name "供应商名称"
        varchar(50) type "供应商类型：openai/anthropic/aliyun/azure/local/custom"
        varchar(50) status "连接状态：connected/disconnected/error（默认 disconnected）"
        varchar(500) endpoint "API 端点地址"
        text api_key "API 密钥（可空，不随接口响应返回）"
        varchar(500) description "描述（可空）"
        datetime created_at "创建时间"
        datetime updated_at "更新时间"
    }
    models {
        bigint id PK
        bigint provider_id FK "所属供应商"
        varchar(100) name
        varchar(100) model_id "外部模型标识（唯一）"
    }
    model_providers ||--o{ models : "provider_id"
```

字段与 `src/modules/provider/model.py` 对齐（`name`、`type`、`status`、`endpoint`、`api_key`、`description` + 基类三字段）。`models` 仅列与本模块关联的关键列，完整定义见《模型管理模块-plan.md》。

---

## 三、认证与权限契约（端点清单）

| 方法 | 路径 | 权限码 |
|------|------|--------|
| GET | `/api/v1/providers` | `provider:read` |
| GET | `/api/v1/providers/{id}` | `provider:read` |
| POST | `/api/v1/providers` | `provider:create` |
| PUT | `/api/v1/providers/{id}` | `provider:update` |
| DELETE | `/api/v1/providers/{id}` | `provider:delete` |
| POST | `/api/v1/providers/{id}/test` | `provider:test` |

---

## 四、UI 设计（静态原型，HTML+CSS+JS）

页面归属：前端 `/system` 之外无独立路由，供应商管理位于 **模型管理页面的供应商页签/子页**（前端已有 `app/src/pages/model/Providers.tsx`）。

| 页面 | 路由 | 原型产出 | 要点 |
|------|------|---------|------|
| 供应商列表 | `/models/providers` | `docs/design/ui/prototype/providers-list.html` | 表格列：名称、类型、状态、端点、操作；顶部「新增供应商」按钮；「连接测试」行内操作；删除需确认弹窗 |
| 供应商表单 | 弹窗/抽屉 | 同上（内嵌 modal 状态） | 字段：名称、类型、端点、API Key（密码框）、状态、描述 |

原型规范沿用 `docs/design/ui/ChenguangAgentDesign.md` 设计系统（主色 #2C3E50、强调 #EFA47F、辅助 #1ABC9C、中性 #F5F5F5、余烬红 #D7393B）与 `docs/ui/v3_models.html` 的视觉风格。

**权限显隐**：新增（`provider:create`）、编辑（`provider:update`）、删除（`provider:delete`）、连接测试（`provider:test`）。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 1 | 无 token 调受保护端点 | 401 语义 |
| 2 | `viewer1` 调写接口 | POST/PUT/DELETE 403 |
| 5 | `admin` 调任一接口 | 全部成功 |
| 7 | `viewer1` 前端 | 无创建/删除按钮 |

---

## 六、风险与注意事项

1. `api_key` 为敏感字段：数据库明文存储、`ProviderRead` 响应不返回（`ProviderCreate`/`ProviderUpdate` 接收）；本期不改存储方式，原型与接口文档中不要展示真实密钥。
2. 删除供应商时若存在关联模型（`models.provider_id`），需明确级联/拒绝策略（SQLite 未启用外键约束，建议 service 层显式校验或清理）。
3. 连接测试依赖外部服务可达性，失败应返回业务错误码而非 500。

---

## 七、与其他计划书的关系

- 《模型管理模块-plan.md》：模型引用 `provider_id`。
- 《RBAC-授权模块-plan.md》：`require_permission` 与 403 契约。
- 《前端权限控制-plan.md》：按钮级显隐的通用机制。
