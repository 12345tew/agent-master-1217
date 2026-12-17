# 辰光 Agent 平台架构与设计总览计划书

> 适用范围：全平台（后端 `src/`、前端 `app/`、文档 `docs/`）
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md`（V2.0，2026-12-17，替代 V1）
> 本计划书只做文档设计，不含实现代码。

---

## 一、架构设计（已确定）

### 1.1 总体形态：前后端分离，非单体

```
┌────────────────────────────┐         ┌──────────────────────────────────┐
│  前端 PC（React 生态）      │  HTTP   │  后端（Python + FastAPI 异步）     │
│  React 19 + TS + Vite      │ ──────▶ │  SQLAlchemy 2.0 async + Pydantic │
│  路径别名 @/* → ./src/*     │  /api/v1 │  五件套分层 api/service/repo/...  │
└────────────────────────────┘         └────────────────┬─────────────────┘
                                                       │
                              ┌────────────────────────┼────────────────────────┐
                              ▼                        ▼                        ▼
                       SQLite（aiosqlite）      fakeredis（内存缓存）      MinIO（文档上传必需）
                       本地免 Docker 形态        验证码等                 KnowledgeService.upload_document
```

| 层 | 技术选型 | 说明 |
|----|---------|------|
| 前端 | React 19 + TypeScript（strict）+ Vite + React Router v7 + shadcn/Radix + Tailwind | **仅 PC Web**；无移动端（鸿蒙/Android/iOS）、无微信小程序 |
| 后端 | Python 3.13 + FastAPI + SQLAlchemy 2.0 async + Pydantic v2 + PyJWT | 全部路由挂 `/api/v1` 前缀 |
| 数据库 | SQLite（`sqlite+aiosqlite:///./chenguang.db`），本地开发形态 | 可选 `docker/docker-compose.yaml` 提供 MySQL/Redis/MinIO |
| 缓存 | fakeredis（接口与 Redis 一致） | 验证码等 |
| 对象存储 | MinIO | `main.py` lifespan 调 `ensure_bucket_exists()` 仅记日志；上传文档端点**硬依赖**，无降级（PRD §1.1） |
| 迁移 | Alembic（`env.py` 复用 `settings.DATABASE_URL`） | 本期 RBAC 不改表结构 |
| 认证 | JWT（`Authorization: Bearer <token>`） | payload：`sub`/`username`/`email`（业务）+ `exp`/`iat`（`encode_jwt` 自动追加）；权限不入 token |

### 1.2 后端分层约定

- `src/core/`：配置（`config.py:get_settings()` lru_cache）、依赖注入（`deps.py`：`get_db`、`get_current_user`、`CurrentUser`、`PageParams`）、异常（`BizException` → 全局处理器恒定 HTTP 200 + body.code）、基类（`BaseModel`：`id`/`created_at`/`updated_at`；`BaseRepository`；`ResponseSchema`/`PageResult`）、权限（`permissions.py`、`permission_codes.py`）。
- `src/infra/`：`database.py`（异步引擎/Session）、`redis_cache.py`（fakeredis）、MinIO 客户端。
- `src/modules/<module>/`：五件套 `model.py` / `schema.py` / `repository.py` / `service.py` / `api.py`。
- 模块清单（11 个后端模块）：`agent`、`auth`、`captcha`、`knowledge`、`model`、`permission`、`prompt`、`provider`、`role`、`tool`、`user`。
- 关键约定：Repository 模式（`BaseRepository[T]` + `get_page`）、Service 薄层（ORM → Schema）、分页 `PageParams` → `PageResult<T>`、业务错误一律 `BizException(code, message)`。

### 1.3 前端分层约定

- `app/src/pages/` 模块页面；`app/src/services/` API 层（`VITE_USE_MOCK` 切换 mock/真实，**仅显式 `'false'` 时关闭 mock**）；`app/src/services/api/client.ts` 统一请求/错误处理；`app/src/components/ui/` shadcn 组件；`app/src/layouts/DashboardLayout.tsx`；`app/src/contexts/PermissionContext.tsx`；`app/src/components/PermissionRoute.tsx`。
- 类型严格模式：`strict`、`noUnusedLocals`、`noUnusedParameters` 全开；组件 PascalCase、单文件一组件；API 类型镜像后端 Pydantic Schema。

### 1.4 本期 RBAC 架构（PRD 第二部分）

- 认证：登录链路已有；JWT 密钥/有效期移入 `Settings`（`JWT_SECRET_KEY`、`JWT_EXPIRE_MINUTES`）。
- 授权：新增 `src/core/permissions.py`（`get_user_permission_codes`、`require_permission`）；`get_current_user` 返回 `CurrentUser`；**每次请求查库**（权限撤销立即生效，代价每请求 +2 SELECT）。
- 权限粒度：接口级；49 条权限码（43 强制 + 6 前端预留），禁止通配符；`is_superuser` 绕过一切校验（逃生通道）+ 至少保留一个启用超管的守卫 + 种子保底。
- 错误契约：HTTP 200 + body.code；401 跳登录，403 提示不跳转。

### 1.5 本地开发形态

- 一键启动：`start.bat`（**必须 GBK 编码 + CRLF 换行**）。
- 引导脚本：`bootstrap_db.py`（建库/迁移/损坏时备份重建）、`init_data.py`（演示数据，幂等）。演示账号 `admin/123456`、`operator1/123456`、`viewer1/123456`。
- 前端 `app/.env.local`：`VITE_API_BASE=http://localhost:8080/api/v1`、`VITE_USE_MOCK=false`。

---

## 二、文档交付体系（本批产物）

### 2.1 计划书清单（`docs/design/plans/`）

| 文件 | 覆盖模块 |
|------|---------|
| `00-架构总览-plan.md` | 全平台架构、文档体系、全局数据模型、UI 设计系统 |
| `认证模块-plan.md` | auth + captcha + JWT 配置化 |
| `RBAC-授权模块-plan.md` | permissions.py、CurrentUser、权限码规范 |
| `RBAC-种子数据-plan.md` | init_data.py 增量 upsert、预置角色、演示账号 |
| `用户管理模块-plan.md` | users、/users/me/permissions、超管下限守卫 |
| `角色管理模块-plan.md` | roles、角色删除守卫、权限分配 |
| `权限管理模块-plan.md` | permissions CRUD、悬空绑定清理 |
| `系统管理-用户角色权限页面-plan.md` | /system/* 页面原型与交互 |
| `供应商管理模块-plan.md` | model_providers |
| `模型管理模块-plan.md` | models |
| `Prompt管理模块-plan.md` | prompts + prompt_versions |
| `知识库管理模块-plan.md` | knowledge_bases + documents + segments |
| `工具管理模块-plan.md` | tools |
| `Agent模块-plan.md` | agents + agent_versions |
| `前端权限控制-plan.md` | PermissionContext、菜单/路由/按钮、client.ts、Mock |
| `对话日志模块-plan.md` | 前端预留页（后端不做） |
| `数据统计模块-plan.md` | 前端预留页（后端不做） |

### 2.2 UI 原型交付规范

> 本批交付范围为**计划书（设计文档）**：各计划书中的 UI 设计章节为静态原型的**设计规格与产出清单**（文件名、页面职责、权限显隐、交互约定），**静态 HTML 原型文件本身不在本批提交范围内**，将于后续 UI 实现阶段按 `docs/design/ui/prototype/*.html` 清单逐个产出。

- 目录：`docs/design/ui/prototype/`；格式：静态 HTML + 内联 CSS + 原生 JS（无构建依赖，双击可开）。
- 设计系统：`docs/design/ui/ChenguangAgentDesign.md`（主色 #2C3E50、强调 #EFA47F、辅助 #1ABC9C、中性 #F5F5F5、余烬红 #D7393B；Inter + Playfair Display；侧边栏 240px；卡片 4px 圆角；表格固定表头/隔行底色 #F9F9F9；hover 才显示行操作）。
- 参考既有原型：`docs/ui/v1_dashboard.html` … `v9_system.html`、`docs/ui/ChenguangAgentPrototype.json`。
- 每个原型须演示：admin / operator1 / viewer1 三种权限下的菜单与按钮差异（JS 模拟 `has()`）。

### 2.3 数据库设计文档规范

- 每个含数据表的模块计划书必须包含：
  1. **概念模型（类图）**：Mermaid `classDiagram`，体现实体、主要属性与关系基数。
  2. **物理模型（ER 模型）**：Mermaid `erDiagram`，字段名、类型、PK/FK/UK、可空、默认值、注释（中文）。
- 全局 ER 见 §3.3；SQLite 未启用外键约束这一现状必须在涉及删除/关联清理的模块中注明。

---

## 三、全局数据库设计

### 3.1 通用约定

- 所有**业务实体表**继承 `BaseModel`：`id`（BigInteger，SQLite 变体 Integer 自增主键）、`created_at`、`updated_at`（DateTime，server_default `now()`，onupdate `now()`）。关联表 `user_roles`、`role_permissions` 为普通表（复合主键，无 `id`/时间戳）。
- 时间统一 `datetime`；布尔用 SQLite 兼容 `Boolean`；JSON 字段存 `dict`/`list`。
- 关联表采用复合主键天然防重：`user_roles(user_id, role_id)`、`role_permissions(role_id, permission_id)`。
- ⚠️ SQLite 连接**未启用 `PRAGMA foreign_keys`**：`ondelete="CASCADE"/"SET NULL"` 实际不生效——删除父记录时必须在 service 层显式清理子表/关联表，或通过 ORM 关系 cascade 加载删除。

### 3.2 全局概念模型（类图）

```mermaid
classDiagram
    class User {
        +int id
        +string username
        +string email
        +string hashed_password
        +bool is_active
        +bool is_superuser
        +datetime? last_login
    }
    class Role {
        +int id
        +string code
        +string name
        +string? description
    }
    class Permission {
        +int id
        +string code
        +string name
        +string? description
    }
    class ModelProvider {
        +int id
        +string name
        +string type
        +string status
        +string endpoint
        +string? api_key
        +string? description
    }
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
    }
    class Prompt {
        +int id
        +string name
        +string? description
        +string category
        +json? tags
        +text content
        +json? variables
        +string version
        +string status
        +string? created_by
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
    class KnowledgeBase {
        +int id
        +string name
        +string? description
        +string status
        +int document_count
        +int segment_count
        +string embedding_model
        +string chunk_method
        +int chunk_size
        +int chunk_overlap
        +string retrieval_strategy
        +int top_k
        +float similarity_threshold
        +string? created_by
    }
    class Document {
        +int id
        +int knowledge_base_id
        +string file_name
        +string file_type
        +string? file_size
        +string? minio_path
        +string status
        +int segment_count
        +int word_count
        +string? error_message
        +string? uploaded_by
        +datetime? processed_at
    }
    class Segment {
        +int id
        +int knowledge_base_id
        +int document_id
        +int position
        +text content
        +int word_count
        +int token_count
        +int hit_count
    }
    class Tool {
        +int id
        +string name
        +string? description
        +string type
        +string status
        +json? config
        +json? function_definition
        +int call_count_7d
        +float success_rate
        +int avg_latency
        +string? created_by
    }
    class Agent {
        +int id
        +string name
        +string? description
        +string type
        +string status
        +int? model_id
        +json? config
        +float success_rate
        +int call_count_7d
        +string version
        +string? created_by
    }
    class AgentVersion {
        +int id
        +int agent_id
        +string version
        +json? config
        +string? changelog
        +bool is_current
        +string? published_by
        +datetime? published_at
    }

    User "0..*" --> "0..*" Role : user_roles
    Role "0..*" --> "0..*" Permission : role_permissions
    ModelProvider "1" --> "0..*" LLMModel : provider_id
    Prompt "1" --> "0..*" PromptVersion : prompt_id
    KnowledgeBase "1" --> "0..*" Document : knowledge_base_id
    Document "1" --> "0..*" Segment : document_id
    KnowledgeBase "1" --> "0..*" Segment : knowledge_base_id
    LLMModel "1" --> "0..*" Agent : model_id
    Agent "1" --> "0..*" AgentVersion : agent_id
```

### 3.3 全局物理模型（ER 模型）

```mermaid
erDiagram
    users ||--o{ user_roles : "user_id"
    roles ||--o{ user_roles : "role_id"
    roles ||--o{ role_permissions : "role_id"
    permissions ||--o{ role_permissions : "permission_id"

    model_providers ||--o{ models : "provider_id"
    models |o--o{ agents : "model_id（可空）"
    agents ||--o{ agent_versions : "agent_id"
    prompts ||--o{ prompt_versions : "prompt_id"
    knowledge_bases ||--o{ documents : "knowledge_base_id"
    documents ||--o{ segments : "document_id"
    knowledge_bases ||--o{ segments : "knowledge_base_id"

    users {
        bigint id PK
        varchar(50) username UK
        varchar(100) email UK
        varchar(255) hashed_password
        bool is_active
        bool is_superuser
        datetime last_login
        datetime created_at
        datetime updated_at
    }
    roles {
        bigint id PK
        varchar(100) code UK
        varchar(100) name
        varchar(200) description
        datetime created_at
        datetime updated_at
    }
    permissions {
        bigint id PK
        varchar(100) code UK
        varchar(100) name
        varchar(200) description
        datetime created_at
        datetime updated_at
    }
    user_roles {
        bigint user_id PK,FK
        bigint role_id PK,FK
    }
    role_permissions {
        bigint role_id PK,FK
        bigint permission_id PK,FK
    }
    model_providers {
        bigint id PK
        varchar(100) name
        varchar(50) type
        varchar(50) status
        varchar(500) endpoint
        text api_key
        varchar(500) description
        datetime created_at
        datetime updated_at
    }
    models {
        bigint id PK
        varchar(100) name
        varchar(100) model_id UK
        bigint provider_id FK
        varchar(500) capabilities
        int context_length
        varchar(50) status
        decimal input_price "Numeric(10,6)"
        decimal output_price "Numeric(10,6)"
        varchar(10) currency
        bool is_default
        text description
        datetime created_at
        datetime updated_at
    }
    agents {
        bigint id PK
        varchar(200) name
        text description
        varchar(50) type
        varchar(50) status
        bigint model_id FK
        json config
        decimal success_rate "Numeric(5,2)"
        int call_count_7d
        varchar(50) version
        varchar(100) created_by
        datetime created_at
        datetime updated_at
    }
    agent_versions {
        bigint id PK
        bigint agent_id FK
        varchar(50) version
        json config
        varchar(500) changelog
        bool is_current
        varchar(100) published_by
        datetime published_at
        datetime created_at
        datetime updated_at
    }
    prompts {
        bigint id PK
        varchar(200) name
        varchar(500) description
        varchar(50) category
        json tags
        text content
        json variables
        varchar(50) version
        varchar(50) status
        varchar(100) created_by
        datetime created_at
        datetime updated_at
    }
    prompt_versions {
        bigint id PK
        bigint prompt_id FK
        varchar(50) version
        text content
        varchar(500) changelog
        bool is_current
        varchar(100) published_by
        datetime published_at
        datetime created_at
        datetime updated_at
    }
    knowledge_bases {
        bigint id PK
        varchar(200) name
        varchar(500) description
        varchar(50) status
        int document_count
        int segment_count
        varchar(100) embedding_model
        varchar(20) chunk_method
        int chunk_size
        int chunk_overlap
        varchar(20) retrieval_strategy
        int top_k
        float similarity_threshold
        varchar(100) created_by
        datetime created_at
        datetime updated_at
    }
    documents {
        bigint id PK
        bigint knowledge_base_id FK
        varchar(500) file_name
        varchar(50) file_type
        varchar(50) file_size
        varchar(1000) minio_path
        varchar(50) status
        int segment_count
        int word_count
        text error_message
        varchar(100) uploaded_by
        datetime processed_at
        datetime created_at
        datetime updated_at
    }
    segments {
        bigint id PK
        bigint knowledge_base_id FK
        bigint document_id FK
        int position
        text content
        int word_count
        int token_count
        int hit_count
        datetime created_at
        datetime updated_at
    }
    tools {
        bigint id PK
        varchar(200) name UK
        text description
        varchar(50) type
        varchar(50) status
        json config
        json function_definition
        int call_count_7d
        decimal success_rate "Numeric(5,2)"
        int avg_latency
        varchar(100) created_by
        datetime created_at
        datetime updated_at
    }
```

> 各表字段以对应模块计划书和 `src/modules/*/model.py` 为准；本图用于全局关系浏览。本期 RBAC **不改任何表结构**。

---

## 四、架构与设计决策登记（PRD 引用）

| 决策 | 结论 | 出处 |
|------|------|------|
| 权限粒度 | 接口级（A），不做数据级 | PRD §2.4 选择一 |
| 权限持久化方式 | 每次请求查库，不写 token、不缓存 | PRD §2.4 选择二 |
| 数据迁移 | 重跑种子（增量 upsert + 清理旧码） | PRD §2.4 选择三 |
| 错误契约 | 全局 HTTP 200 + body.code；前端按 401/403 分支 | PRD §2.3.3 |
| 超管契约 | `/users/me/permissions` 对超管展开 49 条；前端 `isSuperuser \|\| has` | PRD §2.5.3(3b) |
| 种子角色处理 | 只重置 4 预置角色绑定；清悬空绑定 | PRD 附录 D.1 |
| 预置角色权限 | `super_admin` 绑 49 条（展示冗余） | PRD 附录 D.2 |
| admin 归属 | 改绑 `super_admin` 角色 | PRD 附录 D.3 |
| 守卫 | 预置角色不可删、在用角色不可删、至少一个启用超管 | PRD 附录 D.4 |
| 智能助手 | Phase 2 仅登记，不设计 | PRD 第三部分 |

---

## 五、验收与质量基线（PRD §2.6）

- 受保护端点逐个点亮（无 token 全拒、viewer 写操作 403、operator 能改不能删、admin 全通、权限撤销立即生效）。
- 前端：viewer 菜单过滤、admin 全菜单、token 过期跳登录、无权 URL 显无权限页、权限变更刷新即生效。
- 守卫：预置角色/在用角色/最后超管拒绝删除或降级。
- 种子：重跑幂等、权限表恰 49 条、无重复/悬空绑定、自建角色绑定保留。
- 历史失败用例（改动前即存在，不修复；以当前 `pytest` 运行结果为准）：`test/test_jwt.py::test_my_token`、`test/test_file_uploader.py::test_upload`。

---

## 六、交付物清单

1. **计划书**：`docs/design/plans/*-plan.md`（共 17 份，见 §2.1）。
2. **UI 设计**：各计划书 §UI 设计（静态原型规格：产出文件名、页面职责、权限显隐、交互约定；HTML 原型文件为后续实现阶段产出，见 §2.2）。
3. **数据库设计**：各模块计划书 §数据库设计（类图 + ER 模型）+ 本文件 §3 全局模型。
4. 本批全部为**设计文档**（不含后端/前端实现代码改动）；静态原型 HTML 为后续实现阶段产出（见 §2.2）。

---

## 七、相关文件

- PRD：`docs/prd/PROJECT_SPEC_V2.md`
- 既有 RBAC 实施计划：`docs/superpowers/plans/2026-12-17-rbac-module.md`
- 验收记录：`docs/prd/RBAC_验收记录.md`
- UI 设计系统：`docs/design/ui/ChenguangAgentDesign.md`
- 既有原型：`docs/ui/*.html`
- 项目记忆：`CLAUDE.md`、`AGENTS.md`
