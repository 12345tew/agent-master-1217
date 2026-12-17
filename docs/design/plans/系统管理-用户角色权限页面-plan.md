# 系统管理页面（用户/角色/权限）设计计划书

> 页面路径：`app/src/pages/system/{Users,Roles,Permissions,ApiKeys,Audit,Alerts,Settings}.tsx`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 第 2.5.7 节、附录 A
> 本计划书只做 UI 原型与页面交互设计，接口与数据模型见《用户管理模块-plan.md》《角色管理模块-plan.md》《权限管理模块-plan.md》。

---

## 一、页面范围

| 页面 | 路由 | 所需权限 | 状态 |
|------|------|---------|------|
| 用户管理 | `/system/users` | `user:read` | 已对接真实后端 |
| 角色管理 | `/system/roles` | `role:read` | 已对接真实后端 |
| 权限管理 | `/system/permissions` | `permission:read` | 已对接真实后端 |
| API密钥 | `/system/api-keys` | `system:apikey` | 仅预留页（后端无端点） |
| 审计日志 | `/system/audit` | `system:audit` | 仅预留页（后端无端点） |
| 告警规则 | `/system/alerts` | `system:alert` | 仅预留页（后端无端点） |
| 系统配置 | `/system/settings` | `system:settings` | 仅预留页（后端无端点） |

导航分组「系统管理」：子项全部被权限过滤时整体隐藏（PRD §2.5.7(2)）。

---

## 二、UI 原型产出清单

存放：`docs/design/ui/prototype/`，沿用 `docs/design/ui/ChenguangAgentDesign.md` 设计系统（参考 `docs/ui/v9_system.html`）。

### 2.1 用户管理 `users-list.html`

| 区域 | 内容 | 权限显隐 |
|------|------|---------|
| 页头 | 标题「用户管理」+ 搜索框（防抖 500ms） + 「创建用户」按钮 | 创建 `user:create` |
| 表格 | 用户名、邮箱、状态（启用/禁用）、角色标签（chip）、操作 | — |
| 行操作 | 分配角色、删除 | 分配角色 `user:assign-role`；删除 `user:delete` |
| 创建用户弹窗 | 用户名、邮箱、密码 | — |
| 分配角色弹窗 | 角色多选（复选列表，显示角色 code/name） | — |
| 删除确认弹窗 | 红色确认按钮 + 提示「此操作不可撤销」；最后一个启用超管/被拒绝时展示后端错误 message | — |

### 2.2 角色管理 `roles-list.html`

| 区域 | 内容 | 权限显隐 |
|------|------|---------|
| 页头 | 标题 + 搜索 + 「创建角色」 | 创建 `role:create` |
| 表格 | 角色名称、code、描述、权限数、操作 | — |
| 行操作 | 编辑、分配权限、删除 | 编辑 `role:update`；分配权限 `role:assign-permission`；删除 `role:delete` |
| 创建/编辑弹窗 | code（创建可填、编辑只读）、name、description | — |
| 分配权限弹窗 | 按模块分组的权限复选列表（49 条），已选计数，搜索过滤；保存调用 `PUT /roles/{id}/permissions` | — |
| 预置角色标记 | 4 个预置角色（`super_admin`/`admin`/`operator`/`viewer`）显示「系统预置」徽标，删除按钮禁用并提示不可删除（**前端仅作预提示，最终以后端守卫返回的 403/业务拒绝为准**） | 删除守卫前端预提示 |

### 2.3 权限管理 `permissions-list.html`

| 区域 | 内容 | 权限显隐 |
|------|------|---------|
| 页头 | 标题 + 搜索 + 「创建权限」 | 创建 `permission:create` |
| 表格 | 权限码 code（等宽字体）、名称、描述、操作 | — |
| 行操作 | 编辑、删除 | 编辑 `permission:update`；删除 `permission:delete` |
| 创建/编辑弹窗 | code（创建可填、编辑只读）、name、description | — |
| 删除确认 | 删除后角色绑定同步清理（后端行为），弹窗提示影响范围 | — |

### 2.4 预留页（`api-keys.html`、`audit.html`、`alerts.html`、`settings.html`）

- 统一「敬请期待 / 尚未实现」空状态占位（图标 + 说明文字），保留页头与面包屑。
- 权限过滤生效：无对应 `system:*` 权限则菜单不可见、URL 直达显示无权限页。

---

## 三、交互与状态设计

| 交互 | 设计 |
|------|------|
| 权限加载中 | 页面骨架/空态，不提前闪「无权限」 |
| 403 业务错误 | 页面内 toast/提示，停留原页，不跳登录 |
| 删除守卫错误（预置角色/在用角色/最后超管） | 弹窗内或 toast 展示后端 message，原数据不变 |
| 分配后生效 | 左侧菜单与按钮在刷新/重新拉取权限后即时更新（后端查库方案） |
| 搜索 | 输入 500ms 防抖；回车立即触发 |
| 行 hover | 行操作按钮仅在 hover/选中时显示；删除按钮红色文本无背景 |
| 可访问性 | WCAG AA 对比度 ≥ 4.5:1；语义化标签 |

---

## 四、权限码汇总（页面用到的）

`user:read`、`user:create`、`user:delete`、`user:assign-role`、`role:read`、`role:create`、`role:update`、`role:delete`、`role:assign-permission`、`permission:read`、`permission:create`、`permission:update`、`permission:delete`、`system:apikey`、`system:audit`、`system:alert`、`system:settings`。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 7 | `viewer1` 登录 | 侧边栏不显示系统管理分组；系统管理页无创建/删除按钮 |
| 7b | `admin` 登录 | 侧边栏显示全部菜单 |
| 9 | 无权用户直达 `/system/users` 等 | 显示无权限页 |
| 12/13/14 | 删除预置角色 / 在用角色 / 最后超管 | 前端展示后端拒绝提示 |

---

## 六、数据模型引用

- 用户：`users` 表（见《用户管理模块-plan.md》§2）
- 角色：`roles` + `role_permissions` + `user_roles`（见《角色管理模块-plan.md》§2）
- 权限：`permissions` 表（见《权限管理模块-plan.md》§2）
- 全局 ER 关系见《00-架构总览-plan.md》§3。
