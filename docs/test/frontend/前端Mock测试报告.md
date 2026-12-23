# 前端 RBAC 授权模块 Mock 测试报告

- 测试日期：2026-12-23
- 测试对象：前端 RBAC 授权功能（`app/src/contexts/PermissionContext.tsx`、`app/src/components/PermissionRoute.tsx`、`app/src/components/AuthGuard.tsx`、`app/src/layouts/DashboardLayout.tsx`、`app/src/services/api/client.ts`、页面按钮级 `has()` 显隐、Mock 权限数据）
- 测试框架：Vitest + React Testing Library + jsdom（Mock 模式，`USE_MOCK=true`）
- 测试用例目录：`docs/test/frontend/`

## 1. 测试环境

| 项目 | 版本 / 说明 |
|------|-------------|
| Node.js | v24.21.0 |
| Vitest | 3.2.7 |
| React | 19.2.4 |
| React Router | 7.13.0 |
| @testing-library/react | 16.3.3 |
| @testing-library/user-event | 14.6.15 |
| jsdom | 26.1.0 |
| 运行模式 | Mock 模式（`vitest.config.ts` 中 `import.meta.env.VITE_USE_MOCK = 'true'`，`USE_MOCK === true`） |

## 2. 运行命令与结果

实际运行命令（`app/` 目录）：

```bash
cd app
node node_modules/vitest/vitest.mjs run --config vitest.config.ts
```

真实输出摘要：

```text
✓ ../docs/test/frontend/http-client.test.ts (5 tests)
✓ ../docs/test/frontend/permission-route.test.tsx (4 tests)
✓ ../docs/test/frontend/permission-context.test.tsx (3 tests)
✓ ../docs/test/frontend/dashboard-menu.test.tsx (4 tests)
✓ ../docs/test/frontend/mock-rbac-data.test.ts (4 tests)
✓ ../docs/test/frontend/auth-and-app-routes.test.tsx (5 tests)
✓ ../docs/test/frontend/button-permissions.test.tsx (22 tests)

Test Files  7 passed (7)
Tests      47 passed (47)
```

`app/package.json` 已添加 `"test": "vitest run"` 与 `"test:watch": "vitest"` 脚本，可在正常终端环境中使用 `npm run test`。

## 3. 测试用例清单（47 个）

### 3.1 `permission-context.test.tsx`（3 个）

| # | 用例 | 断言要点 |
|---|------|---------|
| 1 | 权限加载中显示占位，加载完成后按权限集计算 `has()` | 加载期间不渲染业务界面；有码返回 true、无码返回 false；roles/permissions 正确写入 |
| 2 | 超管短路（`permissions` 为空集） | `is_superuser=true` 时 `has()` 对任意权限码恒为 true（双保险） |
| 3 | 拉取失败展示错误与重试 | 显示「无法获取权限信息」+ 错误信息 + 重试按钮；点击重试后重新请求并恢复渲染 |

### 3.2 `permission-route.test.tsx`（4 个）

| # | 用例 | 断言要点 |
|---|------|---------|
| 1 | 无权限直达受保护路由 | 渲染「无权限访问此页面」，不渲染目标页面，不跳转 `/login` |
| 2 | 有权限访问目标路由 | 正常渲染目标页面，不出现无权限页 |
| 3 | 超管绕过（空权限集） | 正常渲染目标页面 |
| 4 | 权限加载中 | 由 `PermissionProvider` 加载态拦截，不提前渲染无权限页 |

### 3.3 `dashboard-menu.test.tsx`（4 个）

| # | 用例 | 断言要点 |
|---|------|---------|
| 1 | admin（超管）空权限集 | 显示全部 8 个业务菜单与「系统管理」分组；展开后 7 个系统子项全部可见 |
| 2 | 仅有 `agent:read`、`model:read` | 仅显示对应业务菜单；「系统管理」分组整体隐藏 |
| 3 | viewer 只读模板（11 个 read 码） | 业务菜单全部可见；系统管理下仅用户/角色/权限管理可见，预留系统页不可见 |
| 4 | 仅有 `user:read` | 系统管理分组可见且仅包含「用户管理」 |

### 3.4 `auth-and-app-routes.test.tsx`（5 个）

| # | 用例 | 断言要点 |
|---|------|---------|
| 1 | `AuthGuard` 未登录 | 跳转 `/login`，不渲染受保护内容 |
| 2 | `AuthGuard` 已登录 | 正常渲染受保护内容 |
| 3 | `App` 未登录访问 `/agents` | `BrowserRouter` 重定向到 `/login` |
| 4 | `App` 已登录但无 `system:settings` | 显示「无权限访问此页面」，URL 保持原页，token 不被清除 |
| 5 | `App` 超管访问 `/system/settings` | 不被无权限页拦截，正常渲染布局菜单 |

### 3.5 `button-permissions.test.tsx`（22 个）

列表页 / 详情页 / 版本页（共 15 个页面）：

| # | 页面 | 权限码 | 断言要点 |
|---|------|--------|---------|
| 1 | 用户管理 | `user:create` / `user:delete` | 有码显示「添加用户」与删除按钮；仅 `user:read` 时均隐藏 |
| 2 | 角色管理 | `role:create` / `role:update` / `role:delete` | 有码显示创建/编辑/删除；仅 `role:read` 时均隐藏 |
| 3 | 权限管理 | `permission:create` / `permission:update` / `permission:delete` | 有码显示创建/编辑/删除；仅 `permission:read` 时均隐藏 |
| 4 | Agent 列表 | `agent:create/update/delete/publish` | 行操作按钮数量 2 → 3 → 0（启停/编辑 → 再加删除 → 只读） |
| 5 | 工具列表 | `tool:create/update/delete/execute` | 注册按钮与行操作（启停/编辑/删除）按码显隐：2 → 3 → 0 |
| 6 | 模型列表 | `model:create/update/delete` | 添加模型/编辑/删除按码显隐；测试入口随 `model:read` 可见 |
| 7 | 供应商管理 | `provider:create/update/delete/test` | 新增/测试/编辑/删除按码显隐 |
| 8 | Prompt 列表 | `prompt:publish/update/delete` | 草稿发布、编辑、删除按码显隐；「版本」只读入口保留 |
| 9 | Agent 详情 | `agent:update` / `agent:publish` | 编辑、启停按钮按码显隐 |
| 10 | Agent 版本 | `agent:publish` | 回滚按钮按码显隐 |
| 11 | Prompt 版本 | `prompt:publish` | 回滚按钮按码显隐 |
| 12 | 工具详情 | `tool:update` / `tool:execute` | 编辑、测试页「执行测试」按钮按码显隐 |
| 13 | 知识库详情 | `knowledge:test/upload/delete/update` | 检索测试、上传、重试、删除、配置页「保存配置」按码显隐 |
| 14 | 知识库文档页 | `knowledge:upload/delete` | 上传、重试、删除按码显隐 |
| 15 | 知识库分段页 / 检索测试页 | `knowledge:update` / `knowledge:test` | 分段「编辑」、检索「开始检索」按码显隐 |

创建 / 编辑表单页（共 5 个页面，7 个用例）：

| # | 页面 | 权限码 | 断言要点 |
|---|------|--------|---------|
| 16 | Agent 创建/编辑页 | `agent:create` / `agent:update` | 创建页「创建 Agent」需 `agent:create`；编辑页「保存修改」需 `agent:update` |
| 17 | 模型创建/编辑页 | `model:create` / `model:update` | 创建页「添加模型」需 `model:create`；编辑页「保存修改」需 `model:update` |
| 18 | Prompt 创建页 | `prompt:create` / `prompt:publish` | 「保存草稿」需 `prompt:create`；「发布」需同时具备 `prompt:create` + `prompt:publish` |
| 19 | Prompt 编辑页 | `prompt:update` / `prompt:publish` | 「保存草稿」需 `prompt:update`；「发布」需同时具备 `prompt:update` + `prompt:publish` |
| 20 | 知识库创建页 | `knowledge:create` | 「创建」按钮按码显隐 |
| 21 | 工具创建页 | `tool:create` | 「创建工具」按钮按码显隐 |
| 22 | （汇总）上述 7 个用例覆盖 5 个表单页 | — | 全部断言“有码可见 / 无码不可见” |

> 说明：系统管理页的「分配角色」「分配权限」按钮仅真实后端模式（`USE_MOCK=false`）渲染，Mock 模式下按 `!USE_MOCK` 条件隐藏，故未纳入 Mock 模式断言。

### 3.6 `http-client.test.ts`（5 个）

| # | 用例 | 断言要点 |
|---|------|---------|
| 1 | 业务码 401（HTTP 200 + `body.code=401`） | 清除 token、跳转 `/login`、抛出后端 message |
| 2 | 业务码 403（HTTP 200 + `body.code=403`） | 保留 token、不跳转、抛出含「无权限」语义的错误 |
| 3 | HTTP 401 | 清除 token、跳转 `/login` |
| 4 | 其他业务错误码 | 保留 token、抛出后端 message |
| 5 | 请求头与成功响应 | 自动注入 `Authorization: Bearer <token>`，成功时返回 `data` |

### 3.7 `mock-rbac-data.test.ts`（4 个）

| # | 用例 | 断言要点 |
|---|------|---------|
| 1 | Mock 模式开关 | `USE_MOCK === true` 且 `systemService === mockSystemService` |
| 2 | Mock 权限码表 | 恰好 49 条、无重复、数字 id 1–49、无通配符、与后端 49 条权限码一致 |
| 3 | Mock `getMyPermissions()` | 返回 `is_superuser: true`、`roles: ['super_admin']`、全部 49 条权限码 |
| 4 | Mock 登录/登出 | 登录写入 token、`isLoggedIn()` 为 true；登出清理 token |

## 4. 验收项对照

| 验收项（前端权限控制计划书 §五 / PRD §2.6） | 覆盖用例 | 结果 |
|---------------------------------------------|---------|------|
| viewer 无权菜单过滤、系统管理分组按权限隐藏 | `dashboard-menu.test.tsx` | ✅ |
| admin（超管）显示全部菜单（双保险） | `dashboard-menu.test.tsx` / `permission-route.test.tsx` / `auth-and-app-routes.test.tsx` | ✅ |
| token 过期（401）自动跳 `/login` | `http-client.test.ts` | ✅ |
| 无权页面直达显示「无权限」且不跳登录 | `permission-route.test.tsx` / `auth-and-app-routes.test.tsx` | ✅ |
| 页面创建/编辑/删除/上传/测试/发布/回滚按钮按权限码显隐 | `button-permissions.test.tsx`（15 个页面 + 5 个表单页） | ✅ |
| Mock 模式权限数据与 49 条权限码对齐 | `mock-rbac-data.test.ts` | ✅ |

## 5. 本轮前端改动清单

- 按钮级权限控制（`usePermission().has()`）：
  - `app/src/pages/system/Roles.tsx`（编辑 → `role:update`）
  - `app/src/pages/system/Permissions.tsx`（编辑 → `permission:update`）
  - `app/src/pages/model/List.tsx`（添加/编辑/删除 → `model:create/update/delete`）
  - `app/src/pages/model/Providers.tsx`（新增/测试/编辑/删除 → `provider:create/test/update/delete`）
  - `app/src/pages/model/Create.tsx`（创建 → `model:create`；编辑 → `model:update`）
  - `app/src/pages/agent/{List,Detail,Versions}.tsx`（启停/回滚 → `agent:publish`；编辑 → `agent:update`）
  - `app/src/pages/agent/Create.tsx`（创建 → `agent:create`；编辑 → `agent:update`）
  - `app/src/pages/prompt/{List,Versions,Create}.tsx`（发布/回滚 → `prompt:publish`；编辑/保存草稿 → `prompt:update`；新建保存 → `prompt:create`）
  - `app/src/pages/tool/{List,Detail,Create}.tsx`（启停/编辑 → `tool:update`；执行测试 → `tool:execute`；创建 → `tool:create`）
  - `app/src/pages/knowledge/{Detail,Documents,Segments,Test,Create}.tsx`（上传/重试 → `knowledge:upload`；删除 → `knowledge:delete`；编辑/保存配置 → `knowledge:update`；检索测试 → `knowledge:test`；创建 → `knowledge:create`）
- 测试基础设施（前端工程配置）：
  - `app/vitest.config.ts`（jsdom、Mock 模式、外部测试目录 `docs/test/frontend/`）
  - `app/src/test/setup.ts`（jest-dom、Radix/jsdom 兼容 mock）
  - `app/package.json`（新增 `test` / `test:watch` 脚本与测试依赖）
- 测试产物：
  - `docs/test/frontend/*.test.{ts,tsx}`、`test-utils.tsx`（7 个测试文件，47 个用例）
  - 本报告 `docs/test/frontend/前端Mock测试报告.md`

## 6. 备注与已知事项

1. **Mock 模式设计**：按 PRD §2.5.7(1)，Mock 模式下 `getMyPermissions()` 刻意返回超管语义（`is_superuser: true` + 49 条权限码），`has()` 恒为 true。为验证真实权限过滤，测试通过 `vi.spyOn(systemService, 'getMyPermissions')` 注入 viewer/operator/定制权限集。
2. **viewer 系统管理分组**：按后端种子权限模板，viewer 拥有 `user:read`/`role:read`/`permission:read`，因此前端按权限码正确显示「系统管理 → 用户管理/角色管理/权限管理」三个只读入口；若产品期望 viewer 完全隐藏系统管理分组，需要在后端 viewer 角色模板层面调整权限码（前端按码过滤逻辑本身一致）。
3. **既有类型错误**：`tsc -b` 存在 184 个既有类型错误（集中在 `mock/system.ts`、`pages/system/{Audit,Alerts,ApiKeys}.tsx` 等），本次改动未新增错误；`vite build` 打包通过；既有 ESLint 报错（未使用导入等）未列入本次改动范围。
4. **测试代码范围**：`docs/test/frontend/` 位于 `app/` 之外，按需求存放测试产物，未纳入 `app/tsconfig.app.json` 与 ESLint 扫描范围；测试通过 `app/vitest.config.ts` 运行。
5. **运行命令说明**：当前 Git Bash 环境下 `npm run` 子进程找不到 `node`，因此使用等价的 `node node_modules/vitest/vitest.mjs run --config vitest.config.ts` 执行；`package.json` 中保留了标准 `vitest run` 脚本。
6. **依赖镜像**：`package-lock.json` 新增测试依赖的 `resolved` 指向 `registry.npmjs.org`，与存量条目的 `registry.npmmirror.com` 来源不同，不影响安装与测试。
