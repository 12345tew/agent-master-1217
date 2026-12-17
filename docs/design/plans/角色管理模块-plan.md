# 角色管理模块设计计划书

> 模块路径：`src/modules/role/`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 附录 A.1（角色）、附录 B（角色模板）、附录 D.4（删除守卫）
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| 角色 CRUD（创建/查询/搜索/更新/删除） | `role/{api,service,repository,schema}.py` | 已实现 |
| 给角色分配权限 `PUT /roles/{id}/permissions` | role 模块 | 已实现，本期挂 `role:assign-permission` |
| **预置角色保护（不可删）** | role 模块 service | 4 个预置角色 code 拒绝删除 |
| **在用角色保护（不可删）** | role 模块 service | 仍被用户持有的角色拒绝删除 |
| 端点级权限码挂载 | role 模块 api | 5 个码（附录 A.1） |

**不在本模块范围**：用户-角色绑定（用户管理模块）、权限码本身 CRUD（权限管理模块）、权限判定（授权模块）。

---

## 二、数据库设计（不改表结构）

### 2.1 概念模型（类图）

```mermaid
classDiagram
    class Role {
        +int id
        +string code
        +string name
        +string description
        +datetime created_at
        +datetime updated_at
    }
    class Permission {
        +int id
        +string code
        +string name
        +string description
    }
    class User {
        +int id
        +string username
    }
    Role "0..*" --> "0..*" Permission : role_permissions
    User "0..*" --> "0..*" Role : user_roles
```

- 角色 ↔ 权限多对多（`role_permissions`）：`Role.permissions` 关系 `lazy="selectin"` 立即加载。
- 用户 ↔ 角色多对多（`user_roles`）：删除角色前需按本节 §四 校验在用人数。

### 2.2 物理模型（ER 模型）

```mermaid
erDiagram
    roles {
        bigint id PK "自增主键（SQLite 用 Integer 变体）"
        varchar(100) code UK "角色编码（唯一，如 super_admin）"
        varchar(100) name "角色名称"
        varchar(200) description "描述（可空）"
        datetime created_at "创建时间（server_default now）"
        datetime updated_at "更新时间"
    }
    permissions {
        bigint id PK
        varchar(100) code UK "权限编码"
        varchar(100) name "权限名称"
        varchar(200) description "描述（可空）"
    }
    users {
        bigint id PK
        varchar(50) username UK
    }
    role_permissions {
        bigint role_id PK,FK "roles.id"
        bigint permission_id PK,FK "permissions.id"
    }
    user_roles {
        bigint user_id PK,FK "users.id"
        bigint role_id PK,FK "roles.id"
    }
    roles ||--o{ role_permissions : "role_id"
    permissions ||--o{ role_permissions : "permission_id"
    users ||--o{ user_roles : "user_id"
    roles ||--o{ user_roles : "role_id"
```

### 2.3 关联表（`role/model.py` 中定义）

| 表名 | 字段 | 约束 |
|------|------|------|
| `role_permissions` | `role_id`, `permission_id` | 复合主键；FK `roles.id`、`permissions.id`（`ondelete=CASCADE`） |
| `user_roles` | `user_id`, `role_id` | 复合主键；FK `users.id`、`roles.id`（`ondelete=CASCADE`） |

> ⚠️ **SQLite 未启用外键约束**（`src/infra/database.py` 无 `PRAGMA foreign_keys`），`ondelete="CASCADE"` 实际不生效。删除权限/角色/用户时凡涉及关联表记录，必须**显式删除**（PRD §1.1、§2.5.6）。

---

## 三、认证与权限契约（端点清单）

| 方法 | 路径 | 权限码 | 说明 |
|------|------|--------|------|
| GET | `/api/v1/roles/search` | `role:read` | 分页搜索（`PageResult[RoleRead]`） |
| GET | `/api/v1/roles/` | `role:read` | 全量列表（`list[RoleRead]`，非分页） |
| GET | `/api/v1/roles/{id}` | `role:read` | 详情（嵌套 `permissions`） |
| POST | `/api/v1/roles` | `role:create` | 创建角色 |
| PUT | `/api/v1/roles/{id}` | `role:update` | 更新名称/描述（code 不可改） |
| DELETE | `/api/v1/roles/{id}` | `role:delete` | 删除角色（带两道守卫） |
| PUT | `/api/v1/roles/{id}/permissions` | `role:assign-permission` | 重置角色权限绑定 |

### 3.1 Schema 契约（既有）

- `RoleCreate`: `code`, `name`, `description?`
- `RoleUpdate`: `name?`, `description?`
- `RoleRead`: `id`, `code`, `name`, `description`, `permissions: list[PermissionRead]`
- `RoleAssignPermissions`: `permission_ids: list[int]`

---

## 四、角色删除守卫（附录 D.4）

### 4.1 预置角色保护

预置角色 code（4 个，来自附录 B）：`super_admin`、`admin`、`operator`、`viewer`。删除任一 → 拒绝，返回 `code=403`，提示「系统预置角色不可删除（{角色名称}）」（`src/core/guards.py:ensure_preset_role_not_deleted`）。

### 4.2 在用角色保护

删除前统计持有该角色的用户数（`user_roles` 中 `role_id = ?` 的 `user_id` 去重计数）：
- 计数 > 0 → 拒绝，提示「该角色仍被 N 个用户持有，请先解除绑定」。
- 计数 = 0 → 允许删除；**并显式删除该角色的 `role_permissions` 与 `user_roles` 关联行**（SQLite 无级联）。

### 4.3 守卫归属

两道守卫的共享实现位于 `src/core/guards.py`：`ensure_preset_role_not_deleted(role_code)`、`ensure_role_not_in_use(db, role_id)`，由 `RoleService` 在删除前调用（不只在 api 层），保证任何调用路径都受保护。守卫检查顺序：先预置角色 → 再在用角色。

---

## 五、预置角色模板（附录 B，种子数据依据）

| code | 名称 | 权限 |
|------|------|------|
| `super_admin` | 超级管理员 | 绑全部 49 条（展示冗余，实际能力来自 `is_superuser`） |
| `admin` | 管理员 | 全部 49 条 |
| `operator` | 运营人员 | 全部 `read` + 各业务模块 `create`/`update`/`upload`/`test`/`execute`/`publish`；**不含 `delete`**；不含 `user:*`/`role:*`/`permission:*` 写操作；不含 `system:*` |
| `viewer` | 只读人员 | 11 个 `read` 码：`agent:read`、`model:read`、`provider:read`、`prompt:read`、`knowledge:read`、`tool:read`、`user:read`、`role:read`、`permission:read`、`analytics:read`、`conversation:read` |

> 角色模板的写入/重置由《RBAC-种子数据-plan.md》负责；本模块只负责运行时 CRUD 与守卫。

---

## 六、关键交互与验收

| # | 验收项 | 预期 |
|---|--------|------|
| 1 | 无 token 调受保护端点 | 401 语义 |
| 2 | `viewer1` 调 `POST /roles`、`PUT /roles/{id}/permissions` | 403 |
| 5 | `admin` 调任一接口 | 全部成功 |
| 6 | `admin` 移除角色权限 | 该角色用户下一请求即 403 |
| 12 | 删除 4 个预置角色 | 被拒绝，明确提示 |
| 13 | 删除仍被用户持有的角色 | 被拒绝，提示先解除绑定 |

---

## 七、风险与注意事项

1. SQLite 无外键级联：删除角色时须显式清理 `user_roles`、`role_permissions`（防悬空绑定）。
2. 预置角色 code 必须与种子数据一致；角色被用户手动删除后 `init_data.py` 重跑会 upsert 回来（种子脚本职责）。
3. `super_admin` 角色即使权限绑定被清空，超管能力不受影响（能力来自 `is_superuser`）——不要在删除守卫里把它当权限来源。

---

## 八、与其他计划书的关系

- 《RBAC-授权模块-plan.md》：权限码规范、`CurrentUser`、403 契约。
- 《用户管理模块-plan.md》：用户-角色绑定与超管下限守卫。
- 《权限管理模块-plan.md》：权限码 CRUD（角色分配权限的候选来源）。
- 《RBAC-种子数据-plan.md》：4 预置角色 upsert 与绑定重置。
- 《前端权限控制-plan.md》：`/system/roles` 页面按钮显隐。
