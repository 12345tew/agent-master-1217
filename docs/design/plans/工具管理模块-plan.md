# 工具管理模块设计计划书

> 模块路径：`src/modules/tool/`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 附录 A.1（工具）
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| 工具 CRUD（列表/详情/注册/编辑/删除） | `tool/{api,service,repository,schema}.py` | 已实现；表 `tools`，ORM `Tool` |
| 启用 / 禁用 | tool 模块 | `POST /tools/{id}/enable`、`POST /tools/{id}/disable` → `tool:update` |
| 工具测试 | tool 模块 | `POST /tools/{id}/test` → `tool:execute` |
| 端点级权限码挂载 | tool 模块 api | 5 个码（附录 A.1） |

**不在本模块范围**：Agent 调用工具的执行编排（Agent 配置引用）、工具运行沙箱。

---

## 二、数据库设计

### 2.1 概念模型（类图）

```mermaid
classDiagram
    class Tool {
        +int id
        +string name
        +string? description
        +string type
        +string status
        +dict? config
        +dict? function_definition
        +int call_count_7d
        +float success_rate
        +int avg_latency
        +string? created_by
        +datetime created_at
        +datetime updated_at
    }
```

- 无子表/外键（独立实体）；`config` 与 `function_definition` 为 JSON 存储（工具连接配置、Function Calling 定义）。
- `name` 唯一约束（`unique=True`）。
- Agent 与工具为配置引用关系（JSON/配置内引用），本期无关联表。

### 2.2 物理模型（ER 模型）

```mermaid
erDiagram
    tools {
        bigint id PK "自增主键（SQLite 为 INTEGER）"
        varchar(200) name UK "工具名称（唯一）"
        text description "描述（可空）"
        varchar(50) type "工具类型：builtin/http_api/custom_function"
        varchar(50) status "状态：enabled/disabled/error（默认 disabled）"
        json config "连接配置（可空）"
        json function_definition "函数定义（可空）"
        int call_count_7d "近7天调用次数"
        decimal success_rate "成功率 %（Numeric(5,2)）"
        int avg_latency "平均延迟（ms）"
        varchar(100) created_by "创建者（可空）"
        datetime created_at
        datetime updated_at
    }
```

字段来源：`src/modules/tool/model.py`（`Tool` 继承 `BaseModel`）。

---

## 三、认证与权限契约（端点清单）

| 方法 | 路径 | 权限码 |
|------|------|--------|
| GET | `/api/v1/tools` | `tool:read` |
| GET | `/api/v1/tools/{id}` | `tool:read` |
| POST | `/api/v1/tools` | `tool:create` |
| PUT | `/api/v1/tools/{id}` | `tool:update` |
| DELETE | `/api/v1/tools/{id}` | `tool:delete` |
| POST | `/api/v1/tools/{id}/enable` | `tool:update` |
| POST | `/api/v1/tools/{id}/disable` | `tool:update` |
| POST | `/api/v1/tools/{id}/test` | `tool:execute` |

> 注意：`GET /tools/{id}/test` 不存在，测试端点为 POST；权限码为 `tool:execute`（动作语义「触发一次执行」）。

---

## 四、UI 设计（静态原型，HTML+CSS+JS）

| 页面 | 路由 | 原型产出 | 要点 |
|------|------|---------|------|
| 工具列表 | `/tools` | `docs/design/ui/prototype/tools-list.html` | 表格列：名称、类型、状态、成功率、近7天调用、平均延迟、操作；顶部「注册工具」；启用/禁用开关（按 `tool:update` 显隐） |
| 工具注册/编辑 | `/tools/create` | `docs/design/ui/prototype/tools-form.html` | 名称、描述、类型、配置（JSON 编辑器）、函数定义（JSON 编辑器） |
| 工具详情 | `/tools/:id` | `docs/design/ui/prototype/tools-detail.html` | 展示配置、函数定义、运行统计；测试入口（`tool:execute`） |

视觉规范沿用 `docs/design/ui/ChenguangAgentDesign.md` 与 `docs/ui/v6_tools.html`。
**权限显隐**：注册（`tool:create`）、编辑/启停（`tool:update`）、删除（`tool:delete`）、测试（`tool:execute`）。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 1 | 无 token 调受保护端点 | 401 语义 |
| 2 | `viewer1` 调写接口 | 403 |
| 4 | `operator1` 创建 Agent（参考） | 成功 |
| 5 | `admin` 调任一接口 | 全部成功 |
| 11 | 给 `viewer1` 角色增加 `tool:create` 后刷新即可看到创建按钮 | 立即生效 |

---

## 六、风险与注意事项

1. `config` 可能含密钥/凭据：接口与原型展示时需脱敏，不写入日志。
2. 测试端点（`/test`）可能访问外部系统，失败应以业务错误码返回而非 500。
3. `name` 唯一冲突需在 service 层给出明确业务提示。

---

## 七、与其他计划书的关系

- 《RBAC-授权模块-plan.md》：`tool:*` 权限码与 403 契约。
- 《Agent模块-plan.md》：Agent 配置可引用工具。
- 《前端权限控制-plan.md》：按钮显隐、路由拦截。
