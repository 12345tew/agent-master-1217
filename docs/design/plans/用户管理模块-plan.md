# 用户管理模块设计计划书

> 模块路径：`src/modules/user/`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 附录 A.1（用户）、§2.5.3（超管契约）、附录 D.4（超管下限守卫）
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| 用户 CRUD（创建、查询、搜索分页、删除） | `user/{api,service,repository,schema}.py` | 已实现 |
| 给用户分配角色 `PUT /users/{id}/roles` | user 模块 | 已实现，本期挂 `user:assign-role` |
| 当前用户信息 `GET /users/me` | user 模块 | 登录即可，不挂码；响应结构不变 |
| **当前用户权限上下文 `GET /users/me/permissions`** | user 模块（新增） | 供前端启动时拉取权限集 |
| **超管下限守卫** | user 模块 service | 修改 `is_superuser` / 禁用 / 删除前校验（附录 D.4） |
| 端点级权限码挂载 | user 模块 api | 4 个码 + 2 个免码端点（附录 A.1） |

**不在本模块范围**：登录/JWT（认证模块）、角色/权限 CRUD、权限判定函数（授权模块）。

---

## 二、数据库设计（不改表结构）

### 2.1 概念模型（类图）

```mermaid
classDiagram
    class User {
        +int id
        +string username
        +string email
        +string hashed_password
        +bool is_active
        +bool is_superuser
        +datetime last_login
        +datetime created_at
        +datetime updated_at
    }
    class Role {
        +int id
        +string code
        +string name
        +string description
    }
    User "0..*" --> "0..*" Role : user_roles
```

- 一个用户可持有多个角色（多对多，经 `user_roles` 复合主键关联）；「用户有效权限集」= 其全部角色权限的并集。
- `is_superuser` 为用户自身字段，独立于角色（逃生通道唯一来源）。

### 2.2 物理模型（ER 模型）

```mermaid
erDiagram
    users {
        bigint id PK "自增主键（SQLite 为 INTEGER）"
        varchar(50) username UK "用户名（唯一索引）"
        varchar(100) email UK "邮箱（唯一索引）"
        varchar(255) hashed_password "bcrypt 哈希"
        bool is_active "是否启用（默认 true）"
        bool is_superuser "是否超管（默认 false）"
        datetime last_login "最后登录时间（可空）"
        datetime created_at
        datetime updated_at
    }
    roles {
        bigint id PK
        varchar(100) code UK "角色编码"
        varchar(100) name "角色名称"
        varchar(200) description "描述（可空）"
        datetime created_at
        datetime updated_at
    }
    user_roles {
        bigint user_id PK,FK "users.id（CASCADE 逻辑）"
        bigint role_id PK,FK "roles.id（CASCADE 逻辑）"
    }
    users ||--o{ user_roles : "user_id"
    roles ||--o{ user_roles : "role_id"
```

字段与 `src/modules/user/model.py`（`User`）及 `src/modules/role/model.py`（`Role`、`user_roles`）对齐。`users` 继承 `BaseModel` 三字段 `id`/`created_at`/`updated_at`。⚠️ SQLite 未启用外键约束：`ondelete="CASCADE"` 不生效，删除用户时须显式清理 `user_roles`。

**Schema 变更：新增 `MyPermissionsRead`**（`schema.py`）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `roles` | `list[str]` | 角色 code 列表 |
| `permissions` | `list[str]` | 权限码列表；**超管返回全部 49 条**（服务端展开） |
| `is_superuser` | `bool` | 是否超管 |

> 该 schema 已存在于 `src/modules/user/schema.py`（历史实现）；本计划书固化其契约：**超管不得暴露空集**。

---

## 三、认证与权限契约（端点清单）

| 方法 | 路径 | 认证 | 权限码 | 说明 |
|------|------|------|--------|------|
| GET | `/api/v1/users/me` | 需登录 | 无 | 当前用户信息（`UserRead`）；**不得加码**，否则死锁 |
| GET | `/api/v1/users/me/permissions` | 需登录 | 无 | 当前用户权限上下文（`MyPermissionsRead`） |
| GET | `/api/v1/users/search` | 需登录 | `user:read` | 分页搜索（`PageResult[UserRead]`） |
| GET | `/api/v1/users` | 需登录 | `user:read` | 全量列表（`list[UserRead]`，非分页） |
| GET | `/api/v1/users/{id}` | 需登录 | `user:read` | 详情（`UserWithRolesRead`） |
| GET | `/api/v1/users/{id}/roles` | 需登录 | `user:read` | 用户角色列表（`list[RoleRead]`） |
| POST | `/api/v1/users` | 需登录 | `user:create` | 创建用户 |
| DELETE | `/api/v1/users/{id}` | 需登录 | `user:delete` | 删除用户（带超管下限守卫） |
| PUT | `/api/v1/users/{id}/roles` | 需登录 | `user:assign-role` | 分配角色 |

> 路由注册顺序约束：`/me`、`/me/permissions` 必须注册在 `/{user_id}` 之前，否则 `"me"` 会被当作 `user_id` 匹配（既有代码注释已注明）。

### 3.1 `GET /users/me/permissions` 响应契约

```json
{
  "code": 200,
  "data": {
    "roles": ["super_admin"],
    "permissions": ["agent:read", "agent:create", "..."],
    "is_superuser": true
  }
}
```

- 普通用户：`permissions` = 其全部角色权限并集，`is_superuser: false`。
- **超管**：`permissions` 返回**全部 49 条权限码**（服务端展开），`is_superuser: true`。
  - 理由（PRD §2.5.3 第 3b 条）：任何消费方即使忽略 `is_superuser` 也不会被锁死（管理员登录后侧边栏不能是空的）。
- 前端 `has(code)` 另做 `isSuperuser || permissions.includes(code)` 双保险（详见《前端权限控制-plan.md》）。

### 3.2 用户不存在 / 已禁用

`get_current_user` 抛 `BizException(code=401, message="用户不存在" / "账号已被禁用")`（HTTP 200 + body.code=401）→ 前端清 token 跳 `/login`。

---

## 四、超管下限守卫（附录 D.4）

**规则**：系统必须至少保留一个**启用的**超管 → 统计 `is_superuser=True AND is_active=True` 的用户数。

触发校验的操作（命中则 `BizException` 拒绝）：

| 操作 | 当前代码状态 | 触发条件 | 提示 |
|------|------------|---------|------|
| 删除用户 `DELETE /users/{id}` | **现状存在**（唯一可触发路径） | 目标是超管且是最后一个启用的超管 | `系统必须保留至少一个启用的超级管理员，该操作已被拒绝` |
| 禁用用户（`is_active` 置 False） | PRD D.4 要求；**当前无对应端点**（无 `PUT /users/{id}`） | 同上 | 同上 |
| 取消超管身份（`is_superuser` 置 False） | PRD D.4 要求；**当前无对应端点** | 同上 | 同上 |

> 后端当前仅有删除路径可触发超管下限（无禁用/降级用户的端点）。守卫实现为通用校验（统计 `is_superuser=True AND is_active=True` 用户数），实际位于 `src/core/guards.py:ensure_superuser_floor`（由 `UserService` 调用），支持 `deleting` / `new_is_superuser` / `new_is_active` 三种推演，供现有删除路径调用并为未来新增禁用/降级路径复用。

---

## 五、认证与授权要点

- `get_current_user` 返回 `CurrentUser` 后：`/users/me` 用 `current.user` 构造 `UserRead`；`/users/me/permissions` 对超管展开 `PERMISSION_CODES` 全集。
- 超管下限守卫不依赖权限码，是「逃生通道」的第二道防线（第一道是 `init_data.py` 保底）。
- 用户编辑（邮箱等）后端无 `PUT /users/{id}`，无 `user:update` 权限码——**不新增**（PRD 已知取舍）。

---

## 六、验收对照（PRD §2.6）

| # | 验收项 | 本模块预期 |
|---|--------|-----------|
| 1 | 无 token 调需登录端点（含 `/users/me/permissions`——免权限码但仍需登录） | 401 语义（未登录） |
| 2 | `viewer1` 调写接口 | `PUT /users/{id}/roles`、`POST /users`、`DELETE /users/{id}` 均 403 |
| 5 | `admin` 调任一接口 | 全部成功 |
| 14 | 取消最后一个启用超管的身份 / 禁用 / 删除该用户 | 被拒绝，提示「必须保留至少一个启用的超级管理员」 |
| 7b | `admin` 登录后前端侧边栏显示全部菜单 | 依赖 `/users/me/permissions` 对超管展开 49 条 |

---

## 七、风险与注意事项

1. `/users/me/permissions` 对超管必须展开全量 49 条——漏了则验收 7b 失败（后端测试发现不了，界面才会暴露）。
2. `/me` 与 `/me/permissions` 不得挂权限码（死锁）。
3. 超管下限统计必须过滤 `is_active=True`（排除已禁用超管）。
4. 删除用户路径要按模块既有约定处理关联表（SQLite 未启用外键约束，参考 seed 的显式清理策略）。

---

## 八、与其他计划书的关系

- 《RBAC-授权模块-plan.md》：`CurrentUser`、`require_permission`、权限码表。
- 《角色管理模块-plan.md》：角色删除守卫与用户角色绑定 `user_roles`。
- 《权限管理模块-plan.md》：权限 CRUD 与 `permission:read/create/update/delete`。
- 《RBAC-种子数据-plan.md》：`admin` 绑定 `super_admin`、`operator1`/`viewer1` 创建。
- 《前端权限控制-plan.md》：消费 `/users/me/permissions`。
