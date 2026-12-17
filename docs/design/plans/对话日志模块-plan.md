# 对话日志模块设计计划书

> 模块路径：前端 `app/src/pages/conversation/{List,Detail}.tsx`；后端**暂无端点**
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` §2.7（对话日志后端端点尚不存在，本期只预留权限码用于菜单显隐）
> 本计划书只做设计，不含实现代码。**本期不实现后端。**

---

## 一、模块边界与职责

| 职责 | 落点 | 本期状态 |
|------|------|---------|
| 对话日志列表页（静态原型与前端页面） | `app/src/pages/conversation/List.tsx` | 前端页面已存在（UI 占位） |
| 对话详情页 | `app/src/pages/conversation/Detail.tsx` | 前端页面已存在（UI 占位） |
| 权限码 | `conversation:read`（前端预留） | 本期仅用于菜单/路由显隐，后端无端点 |
| 后端接口与表结构 | — | **本期不实现**，仅登记下一期设计方向 |

**不在本模块范围**：会话状态存储、对话内容持久化、Agent 执行日志采集（均属后续版本）。

---

## 二、架构设计（本期约定）

- 前端路由：`/conversations`、`/conversations/:id`，路由拦截权限 `conversation:read`（PRD §2.5.7 第 4 条）。
- 菜单项「对话日志」按 `conversation:read` 过滤。
- **不新增任何后端表、接口、service**；`conversation:read` 在 49 条权限码中属于 6 条前端预留之一。
- 前端调用若在真实后端模式下触发，应展示空态/占位，不出现未捕获的网络错误阻断页面。

---

## 三、UI 设计（静态原型，HTML+CSS+JS）

存放：`docs/design/ui/prototype/conversations.html`，视觉规范沿用 `docs/design/ui/ChenguangAgentDesign.md` 与 `docs/ui/v7_conversations.html`。

| 页面 | 路由 | 内容 |
|------|------|------|
| 对话日志列表 | `/conversations` | 筛选栏（时间范围、Agent、状态）+ 表格：会话 ID、Agent、用户、消息数、耗时、状态、开始时间、操作（查看） |
| 对话详情 | `/conversations/:id` | 会话元信息 + 消息气泡列表（user/assistant 角色区分 + 时间戳 + token 消耗） |

权限显隐：无写操作按钮；页面只读。无 `conversation:read` 权限时菜单不可见、URL 直达显示无权限页。

---

## 四、数据库设计（概念设计，本期不落地）

> 本期**不创建表**。以下为后续实现的参考规划，正式实施前须重新评审。

### 4.1 概念模型（类图）

```mermaid
classDiagram
    class Conversation {
        +int id
        +string title
        +int agent_id
        +string user_id
        +string status
        +datetime started_at
        +datetime ended_at
        +int message_count
        +int token_usage
    }
    class Message {
        +int id
        +int conversation_id
        +string role
        +text content
        +int token_count
        +datetime created_at
    }
    Conversation "1" --> "0..*" Message : 会话消息
```

### 4.2 物理模型（ER 模型）

```mermaid
erDiagram
    conversations {
        bigint id PK
        varchar(200) title "会话标题"
        bigint agent_id "关联 Agent"
        varchar(100) user_id "用户标识"
        varchar(50) status "active/completed/error"
        datetime started_at "开始时间"
        datetime ended_at "结束时间（可空）"
        int message_count "消息数"
        int token_usage "Token 消耗"
        datetime created_at
        datetime updated_at
    }
    messages {
        bigint id PK
        bigint conversation_id FK "所属会话"
        varchar(50) role "user/assistant/system/tool"
        text content "消息内容"
        int token_count "Token 数"
        datetime created_at
        datetime updated_at
    }
    conversations ||--o{ messages : "conversation_id"
```

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 7 | `viewer1` 前端 | `viewer` 角色含 `conversation:read`，菜单显示对话日志（只读） |
| 9 | 无权限用户直达 `/conversations` | 显示无权限页 |
| 10 | 公开端点 | 本模块无公开端点 |

---

## 六、风险与注意事项

1. 本期后端无端点，前端页面不得因调用不存在的 API 而影响其他页面加载（占位态/空态）。
2. 权限码 `conversation:read` 已计入 49 条，种子必须写入（否则菜单不可配）。
3. 不要在「本期」为对话日志预留表结构或接口（PRD §2.7 明确不做），本文档的数据库设计仅作下一期参考。

---

## 七、与其他计划书的关系

- 《前端权限控制-plan.md》：菜单/路由拦截、预留权限码。
- 《RBAC-种子数据-plan.md》：`conversation:read` 写入与 `viewer` 角色包含它。
- 《数据统计模块-plan.md》：同属预留权限码的只读页面。
