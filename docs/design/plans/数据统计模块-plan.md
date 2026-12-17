# 数据统计模块设计计划书

> 模块路径：前端 `app/src/pages/analytics/{Usage,Costs,Evaluation}.tsx`；后端**暂无端点**
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` §2.7（数据统计后端端点尚不存在，本期只预留权限码用于菜单显隐）
> 本计划书只做设计，不含实现代码。**本期不实现后端。**

---

## 一、模块边界与职责

| 职责 | 落点 | 本期状态 |
|------|------|---------|
| 用量统计页 | `app/src/pages/analytics/Usage.tsx` | 前端页面已存在（UI 占位） |
| 成本统计页 | `app/src/pages/analytics/Costs.tsx` | 前端页面已存在（UI 占位） |
| 效果评估页 | `app/src/pages/analytics/Evaluation.tsx` | 前端页面已存在（UI 占位） |
| 权限码 | `analytics:read`（前端预留） | 本期仅用于菜单/路由显隐 |
| 后端接口与表结构 | — | **本期不实现**，仅登记下一期设计方向 |

**不在本模块范围**：埋点采集、实时统计、BI 报表导出。

---

## 二、架构设计（本期约定）

- 前端路由：`/analytics`、`/analytics/costs`、`/analytics/evaluation`，路由拦截权限 `analytics:read`。
- 菜单项「数据统计」按 `analytics:read` 过滤。
- `analytics:read` 属于 6 条前端预留码之一；后端无端点，不新增表/接口。
- 前端无数据时展示空态/示例占位，不阻塞其他页面。

---

## 三、UI 设计（静态原型，HTML+CSS+JS）

存放：`docs/design/ui/prototype/analytics.html`，视觉规范沿用 `docs/design/ui/ChenguangAgentDesign.md` 与 `docs/ui/v8_analytics.html`（统计卡片 + 表格 + 图表区，采用温暖点缀色卡片与暗色表格）。

| 页面 | 路由 | 内容 |
|------|------|------|
| 用量统计 | `/analytics` | 指标卡片（总调用、活跃 Agent、成功率）、时间范围筛选、趋势图占位、Agent 用量排行表 |
| 成本统计 | `/analytics/costs` | 成本卡片（本月花费、日均）、按模型/供应商分布表、趋势图占位 |
| 效果评估 | `/analytics/evaluation` | 评估任务列表、指标卡（满意度、响应时长）、评估结果表占位 |

权限显隐：只读页面，无写操作按钮。无 `analytics:read` 权限时菜单不可见、URL 直达显示无权限页。

---

## 四、数据库设计（概念设计，本期不落地）

> 本期**不创建表**。以下为后续实现的参考规划，正式实施前须重新评审。

### 4.1 概念模型（类图）

```mermaid
classDiagram
    class DailyUsageMetric {
        +int id
        +date stat_date
        +string dimension
        +string dimension_key
        +int call_count
        +int token_usage
        +float cost
        +float success_rate
    }
    class EvaluationTask {
        +int id
        +int agent_id
        +string name
        +string status
        +datetime started_at
        +datetime finished_at
    }
    class EvaluationResult {
        +int id
        +int task_id
        +string case_name
        +float score
        +text detail
    }
    EvaluationTask "1" --> "0..*" EvaluationResult : 评估结果
```

### 4.2 物理模型（ER 模型）

```mermaid
erDiagram
    daily_usage_metrics {
        bigint id PK
        date stat_date "统计日期"
        varchar(50) dimension "维度：agent/model/provider"
        varchar(100) dimension_key "维度键"
        int call_count "调用次数"
        int token_usage "Token 消耗"
        float cost "成本"
        float success_rate "成功率 %"
        datetime created_at
        datetime updated_at
    }
    evaluation_tasks {
        bigint id PK
        bigint agent_id "关联 Agent"
        varchar(200) name "评估名称"
        varchar(50) status "pending/running/completed/failed"
        datetime started_at "开始时间"
        datetime finished_at "结束时间（可空）"
        datetime created_at
        datetime updated_at
    }
    evaluation_results {
        bigint id PK
        bigint task_id FK "所属任务"
        varchar(200) case_name "用例名称"
        float score "得分"
        text detail "详情"
        datetime created_at
        datetime updated_at
    }
    evaluation_tasks ||--o{ evaluation_results : "task_id"
```

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 7 | `viewer1` 前端 | `viewer` 角色含 `analytics:read`，菜单显示数据统计（只读） |
| 9 | 无权限用户直达 `/analytics` | 显示无权限页 |

---

## 六、风险与注意事项

1. 本期无后端端点，前端不得因调用不存在 API 报错阻塞页面。
2. `analytics:read` 必须写入种子（否则菜单不可配）。
3. 本期不预留表结构/接口（PRD §2.7 明确不做）；本文档数据库设计仅作下一期参考。

---

## 七、与其他计划书的关系

- 《前端权限控制-plan.md》：菜单/路由拦截。
- 《RBAC-种子数据-plan.md》：`analytics:read` 写入与 `viewer` 角色包含。
- 《对话日志模块-plan.md》：同属预留权限码的只读页面。
