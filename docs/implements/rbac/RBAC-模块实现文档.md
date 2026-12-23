# RBAC 模块实现文档

> 模块：辰光 Agent 平台后端 RBAC 授权模块
> 仓库 / 分支：`rongchuang-agent-platform-v4` / `2026-12-17-rbac-module`
> 编写日期：2026-12-23
> 配套附表：[`权限码与端点映射表.md`](./权限码与端点映射表.md) ｜ 测试报告：[`单元测试报告.md`](./单元测试报告.md)

---

## 1. 模块概述与范围

本模块为辰光 Agent 平台后端实现**接口级 RBAC 授权**：在既有认证（JWT Bearer Token）与 RBAC0 五表模型（`users`、`roles`、`permissions`、`user_roles`、`role_permissions`）之上，补齐「你能不能做这件事」的逐请求权限判定、权限上下文接口、删除守卫与种子数据同步。

核心事实：

| 项目 | 实现现状 |
|------|----------|
| 权限码 | 49 条（43 条强制校验 + 6 条前端预留），唯一事实来源 `src/core/permission_codes.py` |
| 权限判定 | 每个受保护请求查库计算「全部角色权限并集」；超管通过 `User.is_superuser` 短路放行，不写 JWT、不缓存 |
| 端点挂载 | 共 74 个受保护端点：72 个各挂 1 个权限码，`GET /users/me` 与 `GET /users/me/permissions` 仅需登录；另有 4 个公开端点（`GET /health`、`GET/POST /api/v1/captcha`、`POST /api/v1/auth/login`） |
| 错误契约 | 业务异常统一 `BizException` → HTTP 200 + `body.code`；缺权限为 `code=403` 且消息含缺少的权限码；token 非法/过期/用户不存在/账号禁用为 `code=401` |
| 超管契约 | `/users/me/permissions` 对超管展开全部 49 条权限码；运行时 `is_superuser` 短路 |
| 删除守卫 | 预置角色不可删、在用角色不可删、至少保留一个启用的超管 |
| 关联表清理 | `src/core/junctions.py` 显式清理，规避 SQLite 未启用外键约束导致的悬空绑定与 rowid 复用越权 |
| 种子数据 | `init_data.py:seed_auth` 幂等 upsert：49 权限、4 预置角色、3 演示账号、旧码与悬空绑定清理、超管保底 |

**范围边界**

- 本文档覆盖的是 **RBAC 授权功能**：权限码表、`CurrentUser` 请求上下文、`require_permission` 依赖工厂、各模块端点权限挂载、`/users/me/permissions`、守卫、关联表清理、种子 `seed_auth`。
- 用户/角色/权限的 CRUD 属于既有基础能力（`src/modules/user`、`role`、`permission` 五件套）；本次在既有 CRUD 上补充权限码挂载、守卫、关联清理与行为契约，不改动既有表结构，也不新增迁移。
- 不在范围：登录/验证码/JWT 签发逻辑本身（`src/modules/auth`、`captcha`、`utils/jwt_utils.py`，仅修正日志与调试输出）、前端权限菜单/按钮/路由控制、对话日志/数据统计等 6 条预留码对应的后端模块。

**设计文档依据**

- `docs/design/plans/RBAC-授权模块-plan.md`、`RBAC-种子数据-plan.md`、`用户管理模块-plan.md`、`角色管理模块-plan.md`、`权限管理模块-plan.md`
- `docs/design/plans/00-架构总览-plan.md` §1.4、§4 决策登记
- `docs/design/db/数据库设计报告.md` §5.2（RBAC 五表）、§8（初始化数据说明）
- `docs/design/db/init_data.sql`（49 权限、4 角色、3 账号；绑定 49/49/26/11）

---

## 2. 分层架构与关键文件

后端沿用项目统一的五件套分层（`model.py` / `schema.py` / `repository.py` / `service.py` / `api.py`，参照 `src/modules/agent/`）。授权相关的跨模块能力落在 `src/core/`，业务模块在 `api.py` 挂载依赖，在 `service.py` 调用守卫与关联清理。

```text
HTTP 请求
  └─ src/main.py 注册各模块 router（统一 /api/v1 前缀）与全局异常处理器
       └─ src/modules/<module>/api.py
            ├─ Depends(require_permission("<code>"))      ← src/core/permissions.py
            │    └─ Depends(get_current_user)             ← src/core/deps.py
            │         ├─ verify_jwt(token)                ← src/utils/jwt_utils.py
            │         ├─ db.get(User, user_id)            ← User.roles / Role.permissions 均为 selectin
            │         └─ get_user_permission_codes(user)  ← src/core/permissions.py
            └─ Depends(get_<module>_service) → service 层
                 ├─ 守卫（guards.py）
                 └─ 关联表显式清理（junctions.py）
```

### 2.1 `src/core/` 关键文件

| 文件 | 关键符号 | 职责 |
|------|----------|------|
| `src/core/permission_codes.py` | `ACTION_WORDS`、`ENFORCED_CODES`、`RESERVED_CODES`、`PERMISSION_CODES`、`PRESET_ROLE_CODES`、`role_permission_template()` | 权限码常量表与预置角色模板，全平台唯一事实来源 |
| `src/core/permissions.py` | `get_user_permission_codes(user)`、`require_permission(code)` | 权限集计算（并集/超管空集）与依赖工厂（超管短路、缺码 403） |
| `src/core/deps.py` | `CurrentUser`、`get_current_user`、`PageParams` | 解析 JWT、查库校验用户状态、组装请求上下文（含权限集） |
| `src/core/guards.py` | `ensure_preset_role_not_deleted`、`ensure_role_not_in_use`、`ensure_superuser_floor` | 三道删除守卫（预置角色 / 在用角色 / 启用超管下限） |
| `src/core/junctions.py` | `purge_role_permissions`、`purge_user_roles` | 删除权限/角色/用户时显式清理关联表行 |
| `src/core/exceptions.py` | `BizException`、`register_exception_handlers` | 业务异常定义与全局处理器（`BizException` → HTTP 200 + `{code,message,data}`） |
| `src/core/base_model.py` | `Base`、`BaseModel` | ORM 基类（`id` 为 `BigInteger.with_variant(Integer, "sqlite")` 自增主键） |

### 2.2 `src/modules/` 关键文件

| 文件 | 关键位置 | 职责 |
|------|----------|------|
| `src/modules/user/model.py` | `User`（`is_superuser`、`is_active`、`roles` `lazy="selectin"`） | 用户模型与用户-角色关系入口 |
| `src/modules/user/schema.py` | `MyPermissionsRead`（`roles` / `permissions` / `is_superuser`） | `/users/me/permissions` 响应契约 |
| `src/modules/user/api.py` | `GET /users/me`、`GET /users/me/permissions`（仅登录）；其余 7 个端点挂 `user:*` | 当前用户上下文与用户管理端点 |
| `src/modules/user/service.py` | `assign_roles`（整体替换角色）、`delete_user`（调用 `ensure_superuser_floor` + `purge_user_roles`） | 用户业务逻辑与守卫调用 |
| `src/modules/role/model.py` | `Role`（`permissions` `lazy="selectin"`）、`role_permissions`、`user_roles` | 角色模型与两张关联表定义 |
| `src/modules/role/api.py` | 7 个端点挂 `role:*`（含 `PUT /roles/{role_id}/permissions` → `role:assign-permission`） | 角色端点权限挂载 |
| `src/modules/role/service.py` | `delete_role`（先预置守卫、再在用守卫，最后清理关联表）、`assign_permissions` | 角色删除保护、权限绑定整体替换 |
| `src/modules/permission/api.py` | 6 个端点挂 `permission:*` | 权限管理端点权限挂载 |
| `src/modules/permission/service.py` | `delete_permission`（先 `purge_role_permissions(permission_id=...)` 再删权限） | 权限删除时清理绑定 |
| `src/modules/auth/service.py` | `login`（验证码 → 用户启用校验 → 密码校验 → 更新 `last_login` → 签发 JWT） | JWT payload 仅含 `sub`/`username`/`email`（`encode_jwt` 追加 `exp`/`iat`），不含权限 |
| `src/modules/captcha/api.py` | `GET/POST /captcha` | 公开验证码端点（不挂认证依赖） |
| `src/modules/{agent,prompt,knowledge,tool,provider,model}/api.py` | 各端点 `Depends(require_permission("<code>"))` | 业务模块权限挂载，映射见附表 |
| `src/main.py` | 路由注册（`/api/v1`）、`/health`、异常处理器注册、lifespan | 应用装配 |
| `init_data.py` | `seed_auth(db)`（第 445–574 行） | 权限/角色/账号种子同步与超管保底 |

### 2.3 数据模型（未改表结构）

- `users`（`User`）：`username` 唯一、`email` 唯一、`hashed_password`、`is_active`、`is_superuser`、`last_login`；`roles` 经 `user_roles` 多对多，`lazy="selectin"`。
- `roles`（`Role`）：`code` 唯一、`name`、`description`；`permissions` 经 `role_permissions` 多对多，`lazy="selectin"`。
- `permissions`（`Permission`）：`code` 唯一、`name`、`description`。
- `user_roles(user_id, role_id)`、`role_permissions(role_id, permission_id)`：复合主键，声明了 `ForeignKey(..., ondelete="CASCADE")`；在本地 SQLite 形态下该级联不生效（`src/infra/database.py` 未设置 `PRAGMA foreign_keys`），因此由应用层显式清理（见 §6）。

### 2.4 测试相关文件

| 文件 | 说明 |
|------|------|
| `test/conftest.py` | 内存 SQLite + `StaticPool`、`client`、`seed_rbac`（49 权限 / 4 预置角色 / 3 账号与 token）、`PUBLIC_ENDPOINTS`、`protected_routes()` |
| `test/test_rbac_endpoint_matrix.py` | 74 端点授权矩阵（空权限、viewer、operator、admin、非超管全权限、无角色超管、可写不可删） |
| `test/test_rbac_auth_context.py` | 公开端点、`/me` 与 `/me/permissions`、401 语义、权限撤销立即生效（`real_client` 每请求独立 Session） |
| `test/test_rbac_require_permission_unit.py` | `require_permission` 依赖工厂直接单测（超管放行、有码放行、缺码 403、空权限拒绝） |
| `test/test_rbac_guards_extra.py` | 4 个预置角色全部拒绝删除、禁用超管不计入下限、存在第二个启用超管时允许删除 |
| 既有测试 | `test/test_permission_codes.py`、`test/test_permissions.py`、`test/test_module_permissions.py`、`test/test_auth_coverage.py`、`test/test_user_endpoints_auth.py`、`test/test_guards.py`、`test/test_seed.py`、`test/test_orphan_bindings.py` |

---

## 3. 授权判定链路

### 3.1 链路步骤

```text
请求（Authorization: Bearer <JWT>）
  │
  ├─ 1. OAuth2PasswordBearer 提取 token（src/utils/jwt_utils.py:10）
  │     缺失/格式错误 → FastAPI 直接返回 HTTP 401
  │
  ├─ 2. get_current_user（src/core/deps.py:39-59）
  │     ├─ verify_jwt(token) → payload["sub"] → int 用户 id
  │     │   校验失败（非法/过期）→ BizException(401, "未登录或 token 已过期")
  │     ├─ db.get(User, user_id)
  │     │   用户不存在 → BizException(401, "用户不存在")
  │     │   user.is_active 为假 → BizException(401, "账号已被禁用")
  │     └─ 组装 CurrentUser(user, get_user_permission_codes(user))
  │         · 普通用户：{p.code for role in user.roles for p in role.permissions}
  │         · 超管：set()（刻意返回空集，能力由 is_superuser 表达）
  │
  ├─ 3. require_permission(code)（src/core/permissions.py:26-44）
  │     ├─ current.is_superuser 为真 → 放行
  │     ├─ code in current.permission_codes → 放行
  │     └─ 否则 → BizException(403, "无权限执行该操作（缺少 {code}）")
  │
  └─ 4. 端点执行（接收 current: CurrentUser）
```

关键源码：

- `src/core/deps.py:12-30`：`CurrentUser` 为 dataclass，持有 `user: User`、`permission_codes: set[str]`，提供 `id` 与 `is_superuser` 只读属性。
- `src/core/deps.py:56-59`：`from src.core.permissions import get_user_permission_codes` 在函数内导入，规避 `permissions.py` 依赖 `deps.py:CurrentUser` 形成的模块级循环导入。
- `src/core/permissions.py:15-23`：`get_user_permission_codes` 为自由函数（非 `User` 属性）；超管返回空集；普通用户取全部角色权限并集（多角色自动去重）。
- `User.roles`（`src/modules/user/model.py:21-25`）与 `Role.permissions`（`src/modules/role/model.py:20-25`）均配置 `lazy="selectin"`，因此 `get_user_permission_codes` 内无需 `await`；`permissions.py` 文件头注释说明除查用户外，`selectin` 还会自动触发角色、权限两次 SELECT。
- 所有挂码端点均以 `current: CurrentUser = Depends(require_permission("<code>"))` 形式挂载，一个端点只挂一个权限码，不叠加。

### 3.2 错误返回契约

全局处理器（`src/core/exceptions.py:25-32`）把 `BizException` 转为 **HTTP 200 + JSON `{code, message, data: null}`**；未捕获异常返回 HTTP 500 + `code=500`。

| 场景 | HTTP 状态 | `body.code` | `body.message`（实际源码） | 产生位置 | 前端约定行为 |
|------|-----------|-------------|---------------------------|----------|--------------|
| 无 token / token 提取失败 | 401（FastAPI `OAuth2PasswordBearer` 默认响应） | —（FastAPI 默认 detail 结构） | — | `oauth2_scheme` | 清 token → 跳 `/login` |
| token 非法或过期 | 200 | 401 | `未登录或 token 已过期` | `deps.py:47-48` | 清 token → 跳 `/login` |
| token 对应用户不存在 | 200 | 401 | `用户不存在` | `deps.py:51-52` | 清 token → 跳 `/login` |
| 账号已被禁用（`is_active=False`） | 200 | 401 | `账号已被禁用` | `deps.py:53-54` | 清 token → 跳 `/login` |
| 已登录但缺少权限码 | 200 | 403 | `无权限执行该操作（缺少 <code>）` | `permissions.py:40-41` | 不跳转，提示无权限，停留原页 |

说明：

- 无 token 时响应体为 FastAPI 默认 401（`test/test_rbac_auth_context.py` 与 `test/test_auth_coverage.py` 断言 `status_code == 401 or body.code == 401` 且 `data is None`）。
- 403 场景 `data` 恒为 `None`，请求在进入端点函数前即被依赖拦截；矩阵测试在遍历前后对 15 张表做 `COUNT(*)` 快照，确认无数据变更。
- 登录接口本身（`src/modules/auth/service.py`）对「用户不存在 / 已禁用 / 密码错误 / 验证码」使用业务码 `10002 / 10004 / 10003 / 10001/10002`，与鉴权依赖的 401 区分。

### 3.3 `/users/me` 与 `/users/me/permissions`

`src/modules/user/api.py:52-79`：

- `GET /api/v1/users/me`：`Depends(get_current_user)`，不挂权限码，返回 `UserRead.model_validate(current.user)`。
- `GET /api/v1/users/me/permissions`：`Depends(get_current_user)`，不挂权限码，返回 `MyPermissionsRead`：
  - `roles`：`[r.code for r in current.user.roles]`。
  - `permissions`：超管为 `list(PERMISSION_CODES.keys())`（49 条，按码表定义顺序）；普通用户为 `sorted(current.permission_codes)`（去重升序）。
  - `is_superuser`：`current.is_superuser`。
- 路由注册顺序：`/me`、`/me/permissions` 位于 `/{user_id}` 之前，避免 `"me"` 被当作 `user_id` 匹配（源码注释已说明）。
- 设计理由（`MyPermissionsRead` 文档字符串与《用户管理模块-plan.md》）：超管展开全量 49 条是刻意契约，任何前端消费方即使忽略 `is_superuser` 也不会失去全部菜单/按钮；`/me` 类端点不挂码，避免用户无任何权限时拿不到自身信息形成死锁。

---

## 4. 49 条权限码与端点权限映射

完整的 49 条权限码总表、72 个挂码端点逐条映射、2 个仅需登录端点、4 个公开端点、角色模板明细与测试断言，见配套附表：

👉 [`权限码与端点映射表.md`](./权限码与端点映射表.md)

### 4.1 模块级汇总

| 模块 | 受保护端点数 | 挂码端点数 | 权限码数 | 使用权限码 |
|------|--------------|------------|----------|------------|
| 用户 `/api/v1/users` | 9 | 7 | 4 | `user:read`、`user:create`、`user:delete`、`user:assign-role`（另 2 个仅需登录） |
| 权限 `/api/v1/permissions` | 6 | 6 | 4 | `permission:read`、`permission:create`、`permission:update`、`permission:delete` |
| 角色 `/api/v1/roles` | 7 | 7 | 5 | `role:read`、`role:create`、`role:update`、`role:delete`、`role:assign-permission` |
| 供应商 `/api/v1/providers` | 6 | 6 | 5 | `provider:read`、`provider:create`、`provider:update`、`provider:delete`、`provider:test` |
| 模型 `/api/v1/models` | 5 | 5 | 4 | `model:read`、`model:create`、`model:update`、`model:delete` |
| Prompt `/api/v1/prompts` | 8 | 8 | 5 | `prompt:read`、`prompt:create`、`prompt:update`、`prompt:delete`、`prompt:publish` |
| 知识库 `/api/v1/knowledge-bases` | 15 | 15 | 6 | `knowledge:read`、`knowledge:create`、`knowledge:update`、`knowledge:delete`、`knowledge:upload`、`knowledge:test` |
| 工具 `/api/v1/tools` | 8 | 8 | 5 | `tool:read`、`tool:create`、`tool:update`、`tool:delete`、`tool:execute` |
| Agent `/api/v1/agents` | 10 | 10 | 5 | `agent:read`、`agent:create`、`agent:update`、`agent:delete`、`agent:publish` |
| **合计** | **74** | **72** | **43（去重）** | 43 条强制码全部被使用，无死码 |

公开端点 4 个：`GET /health`、`GET /api/v1/captcha`、`POST /api/v1/captcha`、`POST /api/v1/auth/login`。

### 4.2 本次新增测试的覆盖说明

- `test/test_rbac_endpoint_matrix.py::test_endpoint_matrix_partitions_all_protected_routes`：断言 74 个受保护端点被矩阵完整划分（72 挂码 + 2 仅登录），与 `protected_routes()` 完全一致，且 72 个端点的权限码集合恰好等于 `ENFORCED_CODES`（43 条）。
- `test/test_rbac_endpoint_matrix.py` 角色矩阵：viewer 放行 29 个（27 只读 + 2 仅登录）、拒 45 个；operator 放行 46 个、拒 28 个；admin（超管）74 个全通；非超管「全权限角色」用户 74 个均不被 403；无角色超管可访问受保护端点；operator 实测可创建/更新 Agent，但删除 403 且资源仍在。
- `test/test_module_permissions.py`：其余 8 个模块的 65 个受保护端点与 43 条强制码的映射完整性与无权限 403。
- `test/test_auth_coverage.py`：无 token 调全部受保护路由返回 401 语义且无数据。
- 逐 API 覆盖矩阵（74 行）见 `docs/implements/rbac/单元测试报告.md` §3。

---

## 5. 超管逃生通道与权限立即生效机制

### 5.1 超管逃生通道（`is_superuser`）

超管能力**不通过权限码表达**，由 `User.is_superuser` 独立承载：

1. `get_user_permission_codes(user)` 对超管返回空集（`src/core/permissions.py:21-22`）。
2. `require_permission(code)` 在检查 `code in current.permission_codes` 之前先判断 `current.is_superuser` 为真则直接返回 `current`（短路放行，`src/core/permissions.py:38-39`）。因此即使超管没有任何角色、`permission_codes` 为空，依然可以通过所有挂码端点（`test_superuser_without_roles_passes_permission_checks` 实测超管可创建角色、列出 Agent）。
3. `GET /users/me/permissions` 对超管展开全部 49 条权限码并返回 `is_superuser: true`（`src/modules/user/api.py:70-79`），避免前端即使不用 `is_superuser` 也不会显示空菜单（`test_me_permissions_superuser_returns_all_49_codes` 实测 49 条去重后等于 `PERMISSION_CODES`）。
4. 种子保底：`init_data.py:seed_auth` 第 5 步统计 `is_superuser=True AND is_active=True` 的用户数，为 0 时将 `admin` 设为 `is_superuser=True`、`is_active=True`（`init_data.py:556-569`）。
5. 运行时守卫：`ensure_superuser_floor` 在删除用户前确保至少保留一个启用的超管（见 §6.1）。
6. 角色绑定说明：`super_admin` 角色绑定全部 49 条权限仅用于展示一致性；`UserService.assign_roles` 刻意不校验「是否剥掉最后一个超管的 `super_admin` 角色」，因为超管能力来自 `is_superuser` 字段、与角色绑定无关（`src/modules/user/service.py:54-58` 注释）。

### 5.2 权限立即生效机制

实现选择「每次请求查库」，不把权限写入 JWT、不做任何缓存：

- **JWT 不携带权限**：`AuthService.login` 构造的 payload 仅 `{"sub": str(user.id), "username": user.username, "email": user.email}`，`encode_jwt` 追加 `exp`、`iat`（`src/modules/auth/service.py:45-47`、`src/utils/jwt_utils.py:15-25`）。
- **每请求重算**：`get_current_user` 每个请求都执行 JWT 校验、`db.get(User, user_id)` 与 `get_user_permission_codes(user)`，权限集随 `CurrentUser` 仅存活于当前请求。代价是每个受保护请求在查询用户之外，由 `selectin` 自动触发角色、权限两次 SELECT（`src/core/permissions.py:4-6` 注释）。
- **变更路径**：
  - 角色权限变更：`PUT /api/v1/roles/{role_id}/permissions` → `RoleService.assign_permissions` 整体替换 `role.permissions`（`src/modules/role/service.py:59-78`）。
  - 用户角色变更：`PUT /api/v1/users/{user_id}/roles` → `UserService.assign_roles` 整体替换 `user.roles`（`src/modules/user/service.py:39-63`）。
  - 权限/角色/用户删除：显式清理关联表（§6.2），下次请求即反映。
- **测试证据**（`test/test_rbac_auth_context.py`，使用 `real_client` 为每请求创建独立 `AsyncSession`，模拟生产 `get_db`）：
  - 角色权限撤销：移除 viewer 的 `role:read` 后，同一 viewer token 下一次 `GET /roles/` 立即 403 且消息含 `role:read`；恢复后立即 200。
  - 用户角色撤销：清空 viewer 角色后，同一 token 立即 403，`/users/me/permissions` 立即返回空集；恢复后立即 200。
  - 直接删除数据库 `role_permissions` 绑定：下一次请求立即 403，验证无缓存。

---

## 6. 守卫与悬空绑定清理

### 6.1 删除守卫（`src/core/guards.py`）

对应设计文档《RBAC-授权模块-plan.md》与 PRD 附录 D.4，全部以 `BizException(code=403, ...)` 拒绝：

| 守卫函数 | 触发规则 | 拒绝消息 | 调用位置 | 测试 |
|----------|----------|----------|----------|------|
| `ensure_preset_role_not_deleted(role_code)` | `role_code` 属于 `PRESET_ROLE_CODES`（`super_admin`/`admin`/`operator`/`viewer`） | `系统预置角色不可删除（{角色名称}）` | `RoleService.delete_role`（先于在用检查） | `test_all_four_preset_roles_cannot_be_deleted`、`test_preset_role_cannot_be_deleted` |
| `ensure_role_not_in_use(db, role_id)` | `user_roles` 中 `role_id` 对应行数 > 0 | `该角色仍被 N 个用户持有，请先解除绑定` | `RoleService.delete_role`（预置检查之后） | `test_role_in_use_cannot_be_deleted`；`test_unused_non_preset_role_can_be_deleted` 验证不误伤 |
| `ensure_superuser_floor(db, *, changing_user, deleting=False, new_is_superuser=None, new_is_active=None)` | 目标用户是超管，且操作后其不再「启用超管」（删除时为否；否则按 `new_is_superuser`/`new_is_active` 推演，未传沿用当前值），且库中不存在其他 `is_superuser=True AND is_active=True` 的用户 | `系统必须保留至少一个启用的超级管理员，该操作已被拒绝` | `UserService.delete_user(..., deleting=True)` | `test_last_superuser_cannot_be_deleted`、`test_inactive_superuser_does_not_satisfy_superuser_floor`（禁用的超管不计入下限）、`test_second_active_superuser_can_be_deleted`（存在第二个启用超管时允许删除） |

守卫行为说明：

- 守卫位于 service 层而非仅在 api 层，任何调用 `RoleService.delete_role` / `UserService.delete_user` 的路径都受保护（设计文档《角色管理模块-plan.md》§4.3）。
- 当前后端只有 `DELETE /users/{user_id}` 一条用户修改路径；没有更新/禁用/降级用户的端点，因此 `ensure_superuser_floor` 目前以 `deleting=True` 调用；其签名已支持 `new_is_superuser` / `new_is_active` 推演，供未来新增禁用/降级路径复用（`docs/design/plans/用户管理模块-plan.md` §4）。
- `ensure_preset_role_not_deleted` 为同步函数（仅查常量），另外两个守卫为异步查库函数；检查顺序为「预置角色 → 在用角色 → 清理关联表 → 删除角色」。

### 6.2 SQLite 悬空绑定清理（`src/core/junctions.py`）

**问题背景**（`junctions.py` 文件头注释）：`src/infra/database.py` 未启用 `PRAGMA foreign_keys`，因此 `role_permissions` / `user_roles` 上声明的 `ondelete="CASCADE"` 在本地 SQLite 不生效。只删主表行会遗留悬空绑定；而 SQLite 会复用刚空出的 rowid，新权限/新角色/新用户一旦拿到同一个 id，陈旧绑定就变成「凭空获得从未被授予的权限」的真实越权。

| 函数 | 参数要求 | 作用 | 调用位置 |
|------|----------|------|----------|
| `purge_role_permissions(db, *, permission_id=None, role_id=None)` | 至少指定其一，否则 `ValueError` | 按 `permission_id` 或 `role_id`（可同时）删除 `role_permissions` 关联行 | `PermissionService.delete_permission`（按 `permission_id`）、`RoleService.delete_role`（按 `role_id`） |
| `purge_user_roles(db, *, user_id=None, role_id=None)` | 至少指定其一，否则 `ValueError` | 按 `user_id` 或 `role_id`（可同时）删除 `user_roles` 关联行 | `RoleService.delete_role`（按 `role_id`）、`UserService.delete_user`（按 `user_id`） |

删除路径的完整顺序：

- 删除权限：`PermissionService.delete_permission(permission_id)` → `purge_role_permissions(permission_id=permission_id)` → `repo.delete_by_id(permission_id)`（`src/modules/permission/service.py:56-63`）。
- 删除角色：`RoleService.delete_role(role_id)` → `get_role` → `ensure_preset_role_not_deleted` → `ensure_role_not_in_use` → `purge_role_permissions(role_id=role_id)` → `purge_user_roles(role_id=role_id)` → `repo.delete_by_id(role_id)`（`src/modules/role/service.py:48-57`）。
- 删除用户：`UserService.delete_user(user_id)` → `get_by_id` → `ensure_superuser_floor(..., deleting=True)` → `purge_user_roles(user_id=user_id)` → `repo.delete_by_id(user_id)`（`src/modules/user/service.py:79-87`）。
- 种子脚本：`seed_auth` 删除旧权限后清理所有指向不存在权限的 `role_permissions` 行（见 §7）。

测试证据（`test/test_orphan_bindings.py`，4 个用例）：

- 删除权限后角色读不到该权限；再新建权限（验证 id 复用场景）角色也不会继承旧绑定。
- 删除角色后 `role_permissions` 中该角色绑定为 0。
- 删除用户后新建用户（验证 id 复用场景）不会凭空继承被删用户的角色。
- 种子脚本运行后非预置角色不会凭空获得权限，且权限总数为 49。

---

## 7. 种子数据（`init_data.py:seed_auth`）

`seed_auth(db)` 是认证域种子同步入口，幂等可反复执行，以 `src/core/permission_codes.py` 为唯一码表来源。流程按源码顺序（`init_data.py:445-574`）：

1. **权限增量 upsert**（第 452–463 行）：按 `code` 匹配 `permissions`；已存在则更新 `name`，并将 `description` 置为 `None`；不存在则新增 `Permission(code, name, description=None)`。本轮补齐了对已存在权限 `description` 的同步（此前只更新 `name`）。
2. **旧权限清理**（第 465–470 行）：删除 `code` 不在 `PERMISSION_CODES` 中的历史权限行（如旧通配码 `agent:*`、无端点使用的 `user:update` 等，以「diff 后多余项」为通用规则）。
3. **悬空绑定兜底清理**（第 472–481 行）：删除 `role_permissions` 中 `permission_id NOT IN (SELECT id FROM permissions)` 的行。**必须在步骤 1 插入新权限之后执行**，否则刚插入的行会被误判为悬空（源码注释）。
4. **预置角色 upsert**（第 488–501 行）：按 `code` upsert `super_admin`、`admin`、`operator`、`viewer` 四个角色；已存在则同步 `name` 与 `description = f"系统预置角色：{name}"`，不存在则创建（本轮补齐了已存在角色的 `description` 同步）。
5. **预置角色绑定重置**（第 503–514 行）：仅对 4 个预置角色先删除其 `role_permissions` 行，再按 `role_permission_template(role_code)` 排序后逐条插入；**用户自建角色的权限绑定原样保留**（对应 PRD 附录 D.1）。
6. **演示账号 upsert**（第 516–548 行）：3 个账号密码均为 `DEMO_PASSWORD = "123456"`（bcrypt 哈希写入）：
   | 用户名 | 邮箱 | 绑定角色 | `is_superuser` |
   |--------|------|----------|----------------|
   | `admin` | `admin@example.com` | `super_admin` | `True` |
   | `operator1` | `operator1@example.com` | `operator` | `False` |
   | `viewer1` | `viewer1@example.com` | `viewer` | `False` |

   账号不存在时创建；已存在且为超管账号时确保 `is_superuser = True`。随后直接通过 `delete(user_roles) + insert(user_roles)` 将每个演示账号的角色重置为上述单一预置角色（源码注释说明：直接写关联表而非给未加载集合赋值，避免异步会话中 `MissingGreenlet`）。
7. **刷新 ORM 关系**（第 550–554 行）：对 4 个预置角色 `refresh(..., ["permissions"])`、对 `users` 字典中的已加载用户 `refresh(..., ["roles"])`（关联表是直接写入的，刷新后调用方才能读到最新绑定）。
8. **超管逃生保底**（第 556–569 行）：统计 `User.is_superuser == True AND User.is_active == True` 的用户数；若为 0，则将 `admin` 设为超管并启用，并打印提示 `[auth] 未发现启用的超级管理员，已将 admin 提升为超管`。
9. **汇总输出**（第 571–574 行）：打印权限数、预置角色数、账号数。

与 MySQL 初始化脚本 `docs/design/db/init_data.sql` 的一致性：SQL 脚本同样写入 49 条权限、4 个预置角色、3 个演示账号，角色权限绑定数量为 `super_admin` 49、`admin` 49、`operator` 26（SQL 第 152–153 行注释）、`viewer` 11（SQL 第 168–169 行注释）。

种子相关测试：

- `test/test_seed.py`（8 个用例）：恰好写入规格 49 码；重复执行幂等（权限数前后均为 49）；旧码 `agent:*`、`user:update` 及其绑定被清理且无悬空绑定；4 个预置角色绑定与模板一致；自建角色权限在重跑后保留；`admin` 为超管且绑定 `super_admin`；3 个演示账号绑定预期角色。
- `test/test_orphan_bindings.py::test_seed_does_not_leave_stale_grants_on_other_roles`：种子运行后非预置角色无凭空授权。

---

## 8. 本轮代码审查修复记录

依据工作区实际 `git diff`（`git diff --stat` 显示 4 个文件：`init_data.py`、`src/core/deps.py`、`src/modules/auth/service.py`、`src/modules/captcha/service.py`），本轮编码子智能体完成的清理如下，**不改变授权判定逻辑**：

| 文件 | 变更 | 原因 |
|------|------|------|
| `src/core/deps.py:44-48` | 删除 `except Exception as e: print(f"token 校验失败: {e}")`，改为 `except Exception: raise BizException(401, ...)` | 移除调试输出，避免异常细节泄露到标准输出 |
| `src/modules/captcha/service.py:57-68` | 删除验证码校验中的两行 `print(f"stored_code: ...")` / `print(f"captcha.code: ...")` | 移除调试输出，避免验证码明文泄露到日志 |
| `src/modules/auth/service.py` | 删除未使用的 `from loguru import logger` 与 `logger.info(f"生成token: {token}")` | 避免将完整 JWT 写入日志 |
| `init_data.py:456-462`、`492-498` | 权限 upsert 同步 `perm.description = None`；预置角色 upsert 同步 `role.description = f"系统预置角色：{name}"` | 重跑种子时保证已存在行的名称、描述与码表/预置定义一致 |

---

## 9. 测试结果引用

本节数据来源为测试子智能体产出的 [`docs/implements/rbac/单元测试报告.md`](./单元测试报告.md)（2026-12-23）；本文档编写阶段另外实际执行了 4 个新增 RBAC 测试文件进行核对（见下）。

### 9.1 新增测试文件（4 个，共 28 个用例）

| 文件 | 用例数 | 覆盖重点 |
|------|--------|----------|
| `test/test_rbac_endpoint_matrix.py` | 8 | 74 端点与 43 强制码映射完整性；空权限用户遍历 72 个挂码端点 403 且 15 张表行数不变；viewer/operator/admin/非超管全权限/无角色超管矩阵；operator 可写不可删 |
| `test/test_rbac_auth_context.py` | 13 | 4 个公开端点免 token（含真实验证码登录签发可用 token）；`/me` 与 `/me/permissions` 仅需登录；超管 49 条；viewer 11 条、operator 26 条；多角色并集去重排序；401 语义；三种撤销路径同一 token 立即生效 |
| `test/test_rbac_require_permission_unit.py` | 4 | 依赖工厂单测：超管无码放行、有码放行、缺码 403 且消息含 code、空权限拒绝 |
| `test/test_rbac_guards_extra.py` | 3 | 4 个预置角色全部不可删；禁用超管不计入下限；存在第二个启用超管可删 |

### 9.2 实际运行结果

新增测试（报告记录，2026-12-23 由测试子智能体执行）：

```powershell
.venv/Scripts/python.exe -m pytest test/test_rbac_endpoint_matrix.py test/test_rbac_auth_context.py test/test_rbac_require_permission_unit.py test/test_rbac_guards_extra.py -q
# 输出：28 passed in 12.34s
```

本文档编写阶段复核运行（2026-12-23，当前工作区）：

```powershell
.venv/Scripts/python.exe -m pytest test/test_rbac_endpoint_matrix.py test/test_rbac_auth_context.py test/test_rbac_require_permission_unit.py test/test_rbac_guards_extra.py -q
# 实际输出：28 passed in 12.23s
```

全量测试（引自测试报告；本文档编写阶段未重新执行全量套件）：

```powershell
.venv/Scripts/python.exe -m pytest test/ -q
# 输出摘要：2 failed, 163 passed, 1 warning in 59.66s
```

> 报告记录：改动前全量基线为 `2 failed, 135 passed`；新增 28 个用例后为 `2 failed, 163 passed`，失败项与基线完全一致，未新增失败。

### 9.3 既有失败与警告（基线已有，不属本次范围）

| 测试 | 报告记录的实际原因 |
|------|--------------------|
| `test/test_jwt.py::test_my_token` | `Exception: token已经过期`（用例内硬编码 JWT 已过期） |
| `test/test_file_uploader.py::test_upload` | `urllib3.exceptions.MaxRetryError`（上传用例尝试连接 MinIO 失败） |
| warning | `test/test_file_uploader.py::test_upload` 中 `minio/time.py` 的 `datetime.utcnow()` DeprecationWarning，与本次改动无关 |

既有测试继续通过并复用：`test/test_auth_coverage.py`、`test/test_module_permissions.py`、`test/test_user_endpoints_auth.py`、`test/test_permissions.py`、`test/test_permission_codes.py`、`test/test_guards.py`、`test/test_seed.py`、`test/test_orphan_bindings.py` 等。

---

## 10. 已知限制与后续建议

1. **计划文档对 operator 的措辞与实现不一致（非阻塞）**
   - 现象：`docs/design/plans/角色管理模块-plan.md` §五 与 `docs/design/plans/RBAC-种子数据-plan.md` §2.2 将 `operator` 描述为“全部 `read`（11 条）”，但实现 `role_permission_template("operator")` 实际为 26 条权限码，且**不含** `user:read`、`role:read`、`permission:read`；实测 operator 访问 `GET /api/v1/users/search`、`GET /api/v1/roles/search`、`GET /api/v1/permissions/search` 均返回 403（`docs/implements/rbac/单元测试报告.md` §5.2）。
   - 一致性：实现与 `docs/design/db/init_data.sql`（operator 26 条）、`src/core/permission_codes.py:_OPERATOR_FORBIDDEN_MODULES = ("user:", "role:", "permission:", "system:")`、`test/test_permission_codes.py::test_operator_has_no_system_write`（禁止上述四前缀任意权限）一致；26 = 业务模块 24 条（去掉 6 条 delete）+ `analytics:read` + `conversation:read`。
   - 建议：后续统一两份计划文档的措辞，以代码与 `init_data.sql` 为准（当时未改动设计文档，以免超出本次范围）。
2. **基线既有失败测试**：`test/test_jwt.py::test_my_token`（硬编码过期 token）与 `test/test_file_uploader.py::test_upload`（需 MinIO）仍失败，按《00-架构总览-plan.md》§五约定不修复，后续可单独处理（如改为动态生成有效 token、为上传用例提供 MinIO mock 或跳过条件）。
3. **未做权限缓存（按设计取舍）**：每个受保护请求除查用户外还会由 `selectin` 触发角色、权限两次 SELECT。本地 SQLite 与当前规模可接受；若后续高频接口出现压力，可在 `src/core/permissions.py` 单点引入缓存（`docs/design/db/数据库设计报告.md` §7.2 预留了 `perm:user:{user_id}` 键），但必须在角色权限变更、用户角色变更、权限删除三处可靠失效，否则会破坏「权限变更立即生效」契约。
4. **SQLite 外键约束未启用**：当前删除路径已显式调用 `junctions.py`，但今后新增任何删除 `Permission`/`Role`/`User` 的代码路径都必须继续调用显式清理；或为 SQLite 连接开启 `PRAGMA foreign_keys=ON`、在 MySQL 生产环境依靠外键级联兜底。
5. **超管下限守卫的可触发路径有限**：当前只有删除用户路径会触发 `ensure_superuser_floor`；后端尚无更新用户、禁用用户、取消超管身份或重置密码的端点。新增此类端点时应以 `new_is_superuser` / `new_is_active` 调用同一守卫。
6. **6 条预留权限码与自定义权限码**：`analytics:read`、`conversation:read`、`system:apikey`、`system:audit`、`system:alert`、`system:settings` 仅用于前端显隐，后端暂无对应模块与端点；通过 `POST /api/v1/permissions` 创建的自定义权限码在被代码以 `require_permission` 挂载前不会产生授权效果。新增权限码应同步 `permission_codes.py`、端点挂载、测试映射、`init_data.sql` 与前端权限码表。
7. **`/users/me/permissions` 排序差异**：普通用户返回 `sorted(...)` 升序；超管返回 `list(PERMISSION_CODES.keys())`（按码表定义顺序，非字母序）。当前测试对超管仅断言集合与去重数量，若前端依赖固定顺序需留意此差异。
8. **`super_admin` 角色绑定的展示性**：`super_admin` 与 `admin` 模板均返回全部 49 条，但 `super_admin` 不构成超管判定依据；剥离用户的 `super_admin` 角色不会影响其 `is_superuser` 能力（`src/modules/user/service.py:54-58`、`src/core/guards.py` 文件头说明）。若未来改成按角色判定超管，必须同步补充 `ensure_superuser_floor` 校验。
9. **认证侧既有待办（不在本次范围）**：JWT 无刷新与黑名单、登录无失败限流、演示密码 `123456` 弱密码策略，已在 `docs/design/db/数据库设计报告.md` §9.4 登记。
10. **前端权限显隐**：前端部分编辑/发布/上传/测试按钮尚未全部按权限码显隐（`docs/design/plans/前端权限控制-plan.md` §2.3 已注明），但安全边界在后端 `require_permission`，不受影响。

---

## 11. 源码与文档索引

| 类别 | 路径 |
|------|------|
| 权限码与模板 | `src/core/permission_codes.py` |
| 权限计算与依赖工厂 | `src/core/permissions.py` |
| 请求上下文与鉴权 | `src/core/deps.py`、`src/utils/jwt_utils.py` |
| 守卫 | `src/core/guards.py` |
| 关联表清理 | `src/core/junctions.py` |
| 异常契约 | `src/core/exceptions.py` |
| 数据模型 | `src/modules/user/model.py`、`src/modules/role/model.py`、`src/modules/permission/model.py` |
| 用户/角色/权限服务 | `src/modules/user/service.py`、`src/modules/role/service.py`、`src/modules/permission/service.py` |
| 端点权限挂载 | `src/modules/{user,role,permission,provider,model,prompt,knowledge,tool,agent}/api.py` |
| 认证与验证码 | `src/modules/auth/service.py`、`src/modules/auth/api.py`、`src/modules/captcha/api.py`、`src/modules/captcha/service.py` |
| 应用装配 | `src/main.py` |
| 种子数据 | `init_data.py`、`docs/design/db/init_data.sql` |
| 配套附表 | `docs/implements/rbac/权限码与端点映射表.md` |
| 测试报告 | `docs/implements/rbac/单元测试报告.md` |
| 新增测试 | `test/test_rbac_endpoint_matrix.py`、`test/test_rbac_auth_context.py`、`test/test_rbac_require_permission_unit.py`、`test/test_rbac_guards_extra.py` |
