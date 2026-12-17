# 知识库管理模块设计计划书

> 模块路径：`src/modules/knowledge/`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 附录 A.1（知识库）、§1.1（MinIO 依赖）
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| 知识库 CRUD + 分段/检索配置 | `knowledge/{api,service,repository}.py` | 已实现 |
| 文档上传/删除/重试 | knowledge 模块 | 上传依赖 MinIO（`ensure_bucket_exists` + `put_object`，无降级路径） |
| 分段管理（列表/编辑/删除） | knowledge 模块 | 已实现 |
| 检索测试 | knowledge 模块 | `POST /{kb_id}/retrieval-test` |
| 端点级权限码挂载 | knowledge 模块 api | 6 个码（附录 A.1） |

**不在本模块范围**：向量化实现细节、Agent 引用知识库（Agent 配置）。

---

## 二、数据库设计

### 2.1 概念模型（类图）

```mermaid
classDiagram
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
    KnowledgeBase "1" --> "0..*" Document : 包含
    Document "1" --> "0..*" Segment : 切分
    KnowledgeBase "1" --> "0..*" Segment : 归属
```

### 2.2 物理模型（ER 模型）

```mermaid
erDiagram
    knowledge_bases {
        bigint id PK "自增主键（SQLite 为 INTEGER）"
        varchar(200) name "知识库名称"
        varchar(500) description "描述（可空）"
        varchar(50) status "状态：ready/indexing/error/empty"
        int document_count "文档数量"
        int segment_count "分段数量"
        varchar(100) embedding_model "向量化模型"
        varchar(20) chunk_method "分段方式：fixed/sentence/paragraph"
        int chunk_size "分段大小（tokens）"
        int chunk_overlap "重叠大小（tokens）"
        varchar(20) retrieval_strategy "检索策略：vector/fulltext/hybrid"
        int top_k "返回结果数"
        float similarity_threshold "相似度阈值"
        varchar(100) created_by "创建者（可空）"
        datetime created_at
        datetime updated_at
    }
    documents {
        bigint id PK
        bigint knowledge_base_id FK "所属知识库"
        varchar(500) file_name "文件名"
        varchar(50) file_type "pdf/docx/md/txt/html/csv"
        varchar(50) file_size "文件大小（可空）"
        varchar(1000) minio_path "MinIO 存储路径（可空）"
        varchar(50) status "pending/processing/completed/failed"
        int segment_count "分段数量"
        int word_count "字数"
        text error_message "错误信息（可空）"
        varchar(100) uploaded_by "上传者（可空）"
        datetime processed_at "处理完成时间（可空）"
        datetime created_at
        datetime updated_at
    }
    segments {
        bigint id PK
        bigint knowledge_base_id FK "所属知识库"
        bigint document_id FK "所属文档"
        int position "在文档中的位置序号"
        text content "分段内容"
        int word_count "字数"
        int token_count "Token 数"
        int hit_count "检索命中次数"
        datetime created_at
        datetime updated_at
    }
    knowledge_bases ||--o{ documents : "knowledge_base_id"
    documents ||--o{ segments : "document_id"
    knowledge_bases ||--o{ segments : "knowledge_base_id"
```

字段来源：`src/modules/knowledge/model.py`。ORM 关系：`KnowledgeBase.documents`、`Document.segments` 配置了 `cascade="all, delete-orphan"`；`Segment` 无子关系。
⚠️ SQLite 未启用外键约束，删除知识库/文档时依赖 ORM 关系加载删除或显式删除；不得只删父表。

---

## 三、认证与权限契约（端点清单）

| 方法 | 路径 | 权限码 |
|------|------|--------|
| GET | `/api/v1/knowledge-bases` | `knowledge:read` |
| GET | `/api/v1/knowledge-bases/{id}` | `knowledge:read` |
| GET | `/api/v1/knowledge-bases/{id}/documents` | `knowledge:read` |
| GET | `/api/v1/knowledge-bases/{id}/documents/{doc_id}/segments` | `knowledge:read` |
| GET | `/api/v1/knowledge-bases/{id}/segments` | `knowledge:read` |
| POST | `/api/v1/knowledge-bases` | `knowledge:create` |
| PUT | `/api/v1/knowledge-bases/{id}` | `knowledge:update` |
| PUT | `/api/v1/knowledge-bases/{id}/config` | `knowledge:update` |
| PUT | `/api/v1/knowledge-bases/{id}/segments/{seg_id}` | `knowledge:update` |
| DELETE | `/api/v1/knowledge-bases/{id}` | `knowledge:delete` |
| DELETE | `/api/v1/knowledge-bases/{id}/documents/{doc_id}` | `knowledge:delete` |
| DELETE | `/api/v1/knowledge-bases/{id}/segments/{seg_id}` | `knowledge:delete` |
| POST | `/api/v1/knowledge-bases/{id}/documents` | `knowledge:upload` |
| POST | `/api/v1/knowledge-bases/{id}/documents/{doc_id}/retry` | `knowledge:upload` |
| POST | `/api/v1/knowledge-bases/{id}/retrieval-test` | `knowledge:test` |

> 上传端点是既有 `get_current_user` 两个调用点之一，改为 `CurrentUser` 后适配 `current.id`。

---

## 四、UI 设计（静态原型，HTML+CSS+JS）

| 页面 | 路由 | 原型产出 | 要点 |
|------|------|---------|------|
| 知识库列表 | `/knowledge` | `docs/design/ui/prototype/knowledge-list.html` | 卡片/表格：名称、文档数、分段数、状态、更新时间、操作 |
| 新建知识库 | `/knowledge/create` | `docs/design/ui/prototype/knowledge-form.html` | 名称、描述、嵌入模型、分段策略（chunk_method/size/overlap）、检索策略（strategy/top_k/threshold） |
| 知识库详情 | `/knowledge/:id` | `docs/design/ui/prototype/knowledge-detail.html` | 基本信息 + 配置概览 + 文档/分段/检索测试入口 |
| 文档管理 | `/knowledge/:id/documents` | `docs/design/ui/prototype/knowledge-documents.html` | 文档表格、上传按钮（拖拽区）、状态进度、重试、删除确认 |
| 分段管理 | `/knowledge/:id/segments` | `docs/design/ui/prototype/knowledge-segments.html` | 分段列表、内容编辑、删除确认 |
| 检索测试 | `/knowledge/:id/test` | `docs/design/ui/prototype/knowledge-test.html` | 查询输入、Top-K 结果列表（相似度、来源文档、命中片段） |

视觉规范沿用 `docs/design/ui/ChenguangAgentDesign.md` 与 `docs/ui/v5_kb.html`。
**权限显隐**：创建（`knowledge:create`）、编辑/配置（`knowledge:update`）、删除（`knowledge:delete`）、上传/重试（`knowledge:upload`）、检索测试（`knowledge:test`）。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 1 | 无 token 调受保护端点 | 401 语义 |
| 2 | `viewer1` 调写接口 | 403 |
| 5 | `admin` 调任一接口 | 全部成功 |
| 7 | `viewer1` 前端 | 无创建/上传/删除按钮 |

---

## 六、风险与注意事项

1. **MinIO 强依赖**：上传文档端点无降级路径，MinIO 未启动时必然 500（PRD §1.1 已登记）；原型/文档需注明前置条件。
2. 删除知识库/文档要显式清理子表（`documents`/`segments`），SQLite 无外键级联。
3. 计数冗余字段（`document_count`/`segment_count`）须与子表操作同步维护。
4. 大文件上传：原型中需体现进度与失败重试入口（对应 `retry` 端点）。

---

## 七、与其他计划书的关系

- 《RBAC-授权模块-plan.md》：`knowledge:*` 权限码与 403 契约。
- 《Agent模块-plan.md》：Agent 可配置知识库引用。
- 《前端权限控制-plan.md》：按钮显隐机制与路由拦截（`/knowledge/*` → `knowledge:read`）。
