# Prompt 管理模块设计计划书

> 模块路径：`src/modules/prompt/`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 附录 A.1（Prompt）
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| Prompt CRUD（查询/创建/编辑/删除） | `prompt/{api,service,repository,schema}.py` | 已实现 |
| 版本发布 / 回滚 | prompt 模块 | `POST /prompts/{id}/publish`、`POST /prompts/{id}/rollback`；创建 `PromptVersion` 快照 |
| 端点级权限码挂载 | prompt 模块 api | 5 个码（附录 A.1） |

**不在本模块范围**：Prompt 与 Agent 的绑定（Agent 配置中的引用）、模型调用。

---

## 二、数据库设计

### 2.1 概念模型（类图）

```mermaid
classDiagram
    class Prompt {
        +int id
        +string name
        +string? description
        +string category
        +dict? tags
        +text content
        +dict? variables
        +string version
        +string status
        +string? created_by
        +datetime created_at
        +datetime updated_at
    }
    class PromptVersion {
        +int id
        +int prompt_id
        +string version
        +text content
        +string? changelog
        +bool is_current
        +string? published_by
        +datetime? published_at
    }
    Prompt "1" --> "0..*" PromptVersion : 版本快照
```

- 发布：生成或更新 `PromptVersion` 快照并把 `is_current` 置为当前版本；回滚：把目标版本内容回写到 `Prompt` 并切换 `is_current`。
- 一个 Prompt 恰好一个 `is_current=True` 的版本（service 层约束）。

### 2.2 物理模型（ER 模型）

```mermaid
erDiagram
    prompts {
        bigint id PK "自增主键（SQLite 为 INTEGER）"
        varchar(200) name "Prompt 名称"
        varchar(500) description "描述（可空）"
        varchar(50) category "分类"
        json tags "标签（可空）"
        text content "正文内容"
        json variables "变量定义（可空）"
        varchar(50) version "当前版本号"
        varchar(50) status "状态"
        varchar(100) created_by "创建者（可空）"
        datetime created_at
        datetime updated_at
    }
    prompt_versions {
        bigint id PK
        bigint prompt_id FK "所属 Prompt"
        varchar(50) version "版本号"
        text content "该版本内容快照"
        varchar(500) changelog "变更说明（可空）"
        bool is_current "是否当前版本"
        varchar(100) published_by "发布者（可空）"
        datetime published_at "发布时间（可空）"
    }
    prompts ||--o{ prompt_versions : "prompt_id"
```

字段来源：`src/modules/prompt/model.py`（`Prompt`、`PromptVersion` 继承 `BaseModel`）。关系配置：`versions` 有 `order_by=PromptVersion.id.desc()`、`lazy="selectin"`，**未设置** `cascade`；删除 Prompt 时子版本表不会自动级联——service 层须显式删除对应 `prompt_versions`（SQLite 未启用外键约束，`ondelete` 不生效）。

---

## 三、认证与权限契约（端点清单）

| 方法 | 路径 | 权限码 |
|------|------|--------|
| GET | `/api/v1/prompts` | `prompt:read` |
| GET | `/api/v1/prompts/{id}` | `prompt:read` |
| GET | `/api/v1/prompts/{id}/versions` | `prompt:read` |
| POST | `/api/v1/prompts` | `prompt:create` |
| PUT | `/api/v1/prompts/{id}` | `prompt:update` |
| DELETE | `/api/v1/prompts/{id}` | `prompt:delete` |
| POST | `/api/v1/prompts/{id}/publish` | `prompt:publish` |
| POST | `/api/v1/prompts/{id}/rollback` | `prompt:publish` |

---

## 四、UI 设计（静态原型，HTML+CSS+JS）

| 页面 | 路由 | 原型产出 | 要点 |
|------|------|---------|------|
| Prompt 列表 | `/prompts` | `docs/design/ui/prototype/prompts-list.html` | 表格列：名称、分类、标签、版本、状态、更新时间、操作；顶部「新建 Prompt」；搜索/筛选栏 |
| Prompt 编辑 | `/prompts/create`、`/prompts/:id/edit` | `docs/design/ui/prototype/prompts-form.html` | 名称、描述、分类、标签、正文编辑区（等宽字体）、变量面板（`{{variable}}` 高亮） |
| 版本历史 | `/prompts/:id/versions` | `docs/design/ui/prototype/prompts-versions.html` | 版本列表、变更说明、发布时间、回滚操作、版本内容对比 |

视觉规范沿用 `docs/design/ui/ChenguangAgentDesign.md` 与 `docs/ui/v4_prompts.html`。
**权限显隐**：新建（`prompt:create`）、编辑（`prompt:update`）、删除（`prompt:delete`）、发布/回滚（`prompt:publish`）。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 1 | 无 token 调受保护端点 | 401 语义 |
| 2 | `viewer1` 调写接口 | 403 |
| 5 | `admin` 调任一接口 | 全部成功 |
| 7 | `viewer1` 前端 | 无新建/编辑/删除按钮 |

---

## 六、风险与注意事项

1. 发布/回滚涉及 `PromptVersion` 的 `is_current` 唯一性，service 层须在事务内切换，避免出现两个 current。
2. 删除 Prompt 时子版本表**没有 ORM cascade 配置**，且 SQLite 无外键级联，service 层须显式删除 `prompt_versions` 记录，否则留下悬空版本。
3. 变量解析（`variables`）与 `content` 中 `{{var}}` 占位需保持一致。

---

## 七、与其他计划书的关系

- 《RBAC-授权模块-plan.md》：权限码与 403 契约。
- 《Agent模块-plan.md》：Agent 配置可引用 Prompt。
- 《前端权限控制-plan.md》：按钮显隐机制。
