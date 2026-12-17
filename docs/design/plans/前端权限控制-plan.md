# 前端权限控制设计计划书

> 模块路径：`app/src/contexts/PermissionContext.tsx`、`app/src/components/AuthGuard.tsx`、`app/src/components/PermissionRoute.tsx`、`app/src/pages/Forbidden.tsx`、`app/src/layouts/DashboardLayout.tsx`、`app/src/services/api/client.ts`、`app/src/services/api/system.ts`、`app/src/pages/**`、`app/src/services/mock/**`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 第 2.3.3、2.5.7 节
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| 权限上下文的获取与存放 | `contexts/PermissionContext.tsx` | 登录成功及启动时调 `GET /users/me/permissions`，存 `permissions: Set<string>`、`roles`、`isSuperuser`；暴露 `has(code)` |
| `has(code)` 语义 | 同上 | `isSuperuser \|\| permissions.has(code)`（超管短路，双保险） |
| 菜单过滤 | `layouts/DashboardLayout.tsx` | 菜单项带 `permission` 字段，按 `has()` 过滤；父级「系统管理」分组全被过滤则整体隐藏 |
| 路由拦截 | `components/PermissionRoute.tsx` + `App.tsx` | 无权页面渲染无权限提示页（`pages/Forbidden.tsx`），**不跳登录**；子路由继承顶层模块 `read` |
| 按钮级显隐 | `pages/**` | 列表页创建/删除/分配类按钮按 `has(权限码)` 显隐（实际覆盖见 §2.3） |
| 401/403 分支修复 | `services/api/client.ts` | `json.code === 401` → 清 token + 跳 `/login`；`json.code === 403` → 抛出无权限错误，**不跳转** |
| API 层 | `services/api/system.ts`、`services/system.ts` | `getMyPermissions()` 对接真实后端 |
| Mock 模式 | `services/mock/**` | 仅当 `VITE_USE_MOCK === 'false'` 时关闭 Mock（`USE_MOCK = VITE_USE_MOCK !== 'false'`）；Mock 的 `getMyPermissions()` 返回 `is_superuser: true` + 全部 49 条权限码，故 `has()` 恒 `true`、不做拦截（代码已注释说明是设计决定而非遗漏）；Mock 权限码表为附录 A 的 49 条、数字 id 1–49 |

**不在本模块范围**：后端权限判定、种子数据、认证页面（Login 仅登录流程）。

---

## 二、信息架构与导航（PRD §2.5.7）

### 2.1 菜单 → 权限码映射

| 菜单 | 权限 |
|------|------|
| 工作台 `/` | 无（登录即可） |
| Agent管理 `/agents` | `agent:read` |
| 模型管理 `/models` | `model:read` |
| Prompt管理 `/prompts` | `prompt:read` |
| 知识库 `/knowledge` | `knowledge:read` |
| 工具管理 `/tools` | `tool:read` |
| 对话日志 `/conversations` | `conversation:read` |
| 数据统计 `/analytics` | `analytics:read` |
| 用户管理 `/system/users` | `user:read` |
| 角色管理 `/system/roles` | `role:read` |
| 权限管理 `/system/permissions` | `permission:read` |
| API密钥 `/system/api-keys` | `system:apikey`（预留） |
| 审计日志 `/system/audit` | `system:audit`（预留） |
| 告警规则 `/system/alerts` | `system:alert`（预留） |
| 系统配置 `/system/settings` | `system:settings`（预留） |

### 2.2 路由前缀 → 权限码映射（子路由一律继承顶层 `read`）

| 路由前缀 | 所需权限 |
|---------|---------|
| `/`、`/profile`、`/settings` | 无 |
| `/agents/*` | `agent:read` |
| `/models/*` | `model:read` |
| `/prompts/*` | `prompt:read` |
| `/knowledge/*` | `knowledge:read` |
| `/tools/*` | `tool:read` |
| `/conversations/*` | `conversation:read` |
| `/analytics/*` | `analytics:read` |
| `/system/users` | `user:read` |
| `/system/roles` | `role:read` |
| `/system/permissions` | `permission:read` |
| `/system/*`（其余） | 对应 `system:*` 预留码 |

> 已注册但页面尚未实现的路径（`/agents/:id/test`、`/agents/:id/monitor` 等）同样纳入上表，无例外。

### 2.3 按钮级显隐清单（与现行前端实现一致）

> 现状核对：前端页面已用 `has(code)` 控制的主要是「创建 / 删除 / 分配」类按钮，清单如下（以 `app/src/pages/**` 实际 `has()` 调用为准）：

| 页面 | 控制点 | 权限码 |
|------|-------|--------|
| `/system/users` | 创建 | `user:create` |
| `/system/users` | 删除 | `user:delete` |
| `/system/users` | 分配角色 | `user:assign-role` |
| `/system/roles` | 创建 | `role:create` |
| `/system/roles` | 删除 | `role:delete` |
| `/system/roles` | 分配权限 | `role:assign-permission` |
| `/system/permissions` | 创建 | `permission:create` |
| `/system/permissions` | 删除 | `permission:delete` |
| `/agents` | 创建 / 删除 | `agent:create` / `agent:delete` |
| `/prompts` | 创建 / 删除 | `prompt:create` / `prompt:delete` |
| `/knowledge` | 创建 / 删除 | `knowledge:create` / `knowledge:delete` |
| `/tools` | 创建 / 删除 | `tool:create` / `tool:delete` |

> PRD §2.5.7(3) 的目标清单还包含编辑 / 发布 / 上传 / 测试 / 模型页按钮的显隐。这些操作**实际由后端权限校验强制拦截**（前端未做显隐），列为后续前端增强项；不得误以为前端未隐藏即无保护。前端按钮显隐只是体验；安全边界在后端（PRD 反目标 3）。

---

## 三、错误契约与 `client.ts`（PRD §2.3.3）

| 场景 | 后端（HTTP 200 + body.code） | `client.ts` 行为 |
|------|------------------------------|-----------------|
| 无 token | 真实 HTTP 401（OAuth2PasswordBearer） | 清 token → 跳 `/login` |
| token 非法/过期 | `code=401` | 清 token → `window.location.href = '/login'` |
| 用户不存在/已禁用 | `code=401` | 清 token → 跳 `/login` |
| 缺权限 | `code=403`，message「无权限执行该操作（缺少 xxx）」 | 抛带「无权限」语义的错误，页面提示、**不跳转** |

- 全局契约不变：HTTP 200 + body.code（不改为真实 HTTP 状态码）。
- 403 与 401 的关键区别：403 不跳登录（否则表现为「点一下就退出登录」）。

---

## 四、UI 设计（静态原型，HTML+CSS+JS）

> 产出存放：`docs/design/ui/prototype/`（静态原型 HTML 文件在后续 UI 实现阶段产出；本计划书给出各原型文件的设计规格）。每个 HTML 独立可打开（内联 CSS/JS，无构建依赖）。
> 视觉规范：`docs/design/ui/ChenguangAgentDesign.md`（主色 #2C3E50、强调 #EFA47F、辅助 #1ABC9C、中性 #F5F5F5、余烬红 #D7393B；Inter + Playfair Display；侧边栏 240px）。
> 已有静态原型可参考：`docs/ui/v1_dashboard.html` … `v9_system.html`。

| 原型文件 | 页面 | 关键状态/交互 |
|---------|------|--------------|
| `login.html` | 登录 | 用户名/密码/验证码三输入；错误提示居中；提交后按角色跳转 |
| `dashboard.html` | 工作台 | 统计卡片 + 最近活动（参考 `v1_dashboard.html`） |
| `agents-list.html` / `agents-form.html` / `agents-detail.html` / `agents-versions.html` / `agents-test.html` / `agents-monitor.html` | Agent | 见《Agent模块-plan.md》 |
| `models-list.html` / `models-form.html` / `models-test.html` | 模型 | 见《模型管理模块-plan.md》 |
| `providers-list.html` | 供应商 | 见《供应商管理模块-plan.md》 |
| `prompts-list.html` / `prompts-form.html` / `prompts-versions.html` | Prompt | 见《Prompt管理模块-plan.md》 |
| `knowledge-list.html` / `knowledge-form.html` / `knowledge-detail.html` / `knowledge-documents.html` / `knowledge-segments.html` / `knowledge-test.html` | 知识库 | 见《知识库管理模块-plan.md》 |
| `tools-list.html` / `tools-form.html` / `tools-detail.html` | 工具 | 见《工具管理模块-plan.md》 |
| `users-list.html` / `roles-list.html` / `permissions-list.html` | 系统管理 | 见《系统管理-用户角色权限页面-plan.md》 |
| `conversations.html` / `analytics.html` | 对话日志 / 数据统计 | 参考 `v7_conversations.html`、`v8_analytics.html`（只读页；保留导航与占位） |
| `forbidden.html` | 无权限提示页 | 居中提示「无权限访问」+ 返回首页按钮，不跳登录 |
| `sidebar-states.html` | 权限显隐对照 | 同一页面演示 admin / operator1 / viewer1 三种账号的侧边栏与按钮差异（JS 切换） |

原型交互约定（静态 JS）：
- 侧边栏 hover 展开/折叠（`transform:translateX` + `transition`）。
- 搜索输入 500ms 防抖。
- 删除操作弹确认弹窗（红色确认按钮）。
- 表格行 hover 才显示行操作按钮，删除按钮红色文本无背景。
- 所有按钮显隐通过原型内 JS 的 `has(permission)` 模拟三种角色。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 7 | `viewer1` 登录后前端 | 侧边栏不显示系统管理分组；业务页面无创建/删除按钮 |
| 7b | `admin`（超管）登录后前端 | 侧边栏显示全部菜单（超管契约双保险） |
| 8 | token 过期后任一操作 | 自动跳转 `/login` |
| 9 | 无权页面直接输入 URL（含子路由） | 显示「无权限」页，不跳登录 |
| 11 | 给角色增加权限后刷新 | 看到新按钮（查库生效） |

---

## 六、风险与注意事项

1. **Mock id 对齐**：现状已对齐——`app/src/services/mock/data/system.ts` 的权限码表为附录 A 的 49 条、数字 id 1–49（与后端类型一致）；后续改动 Mock 数据时保持该对齐，避免「角色分配权限」在 Mock/真实切换时因 id 类型不一致失效。Mock 模式下 `has()` 恒 `true`，不做拦截（需显式注释）。
2. 权限上下文加载中（`loading`）时不得提前渲染「无权限」；需带加载态。
3. `PermissionRoute` 判断必须位于 `AuthGuard` 之内（先登录后权限）；无权限渲染 `Forbidden` 页而非跳 `/login`。
4. 菜单过滤后若系统管理分组为空则整组隐藏（PRD §2.5.7(2)）。

---

## 七、与其他计划书的关系

- 《RBAC-授权模块-plan.md》：`/users/me/permissions` 契约、403 语义。
- 《用户管理模块-plan.md》：权限接口 `GET /users/me/permissions`。
- 各业务模块计划书：对应页面的按钮显隐清单与原型文件。
