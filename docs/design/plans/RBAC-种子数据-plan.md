# RBAC 种子数据设计计划书

> 模块路径：`init_data.py`（`seed_auth()`）、`src/core/permission_codes.py`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 第 2.5.6 节、附录 A/B/D
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| 49 条权限码写入（增量 upsert） | `init_data.py:seed_auth()` + `src/core/permission_codes.py` | 唯一事实来源：`permission_codes.py` 常量表，**必须与 PRD 附录 A 完全一致** |
| 旧码清理（9 条 + `user:update` + 任何 diff 多余项） | `seed_auth()` | 删除不再存在于码表中的权限 |
| 悬空绑定清理 | `seed_auth()` | `DELETE FROM role_permissions WHERE permission_id NOT IN (SELECT id FROM permissions)` |
| 4 个预置角色 upsert | `seed_auth()` | `super_admin` / `admin` / `operator` / `viewer`（附录 B） |
| 预置角色权限绑定重置 | `seed_auth()` | **仅限 4 个预置角色**；自建角色绑定原样保留（附录 D.1） |
| 3 个演示账号 | `seed_auth()` | `admin`（超管，绑 `super_admin`）、`operator1`（operator）、`viewer1`（viewer），密码 `123456` |
| 超管逃生通道保底 | `seed_auth()` | 若不存在 `is_superuser=True AND is_active=True` 用户，自动提升 `admin` |

**不在本模块范围**：运行时的权限判定、角色/权限 CRUD 接口、前端。

---

## 二、种子数据结构设计

### 2.1 权限码表（`src/core/permission_codes.py`：`PERMISSION_CODES`，49 条）

- **现状核对**：`permission_codes.py` 已存在并已落地为唯一事实来源（含 `ACTION_WORDS`、`ENFORCED_CODES`、`PERMISSION_CODES: dict[code -> name]`、`PRESET_ROLE_CODES`、`role_permission_template()`）；`init_data.py:seed_auth()` 已按本节流程实现。本计划书为设计基线，实现以本文件与代码现状交叉核对。
- 组成：`PERMISSION_CODES = dict[code -> 中文名称]`，由 43 条 `ENFORCED_CODES` + 6 条前端预留码合并。
- 分组及条数：Agent 5、知识库 6、Prompt 5、工具 5、供应商 5、模型 4、用户 4、角色 5、权限 4 = **43 条强制**；前端预留 6 条（`analytics:read`、`conversation:read`、`system:apikey`、`system:audit`、`system:alert`、`system:settings`）。
- 动作词表（封闭，`ACTION_WORDS`）：`read/create/update/delete/publish/execute/upload/test/assign-role/assign-permission`。

### 2.2 预置角色模板（`role_permission_template(role_code) -> set[str]`）

| 角色 code | 名称 | 权限集 |
|-----------|------|--------|
| `super_admin` | 超级管理员 | 全部 49 条（展示冗余，实际能力来自 `is_superuser`，附录 D.2） |
| `admin` | 管理员 | 全部 49 条 |
| `operator` | 运营人员 | 全部 `read`（11 条）+ 各业务模块 `create/update/upload/test/execute/publish`；**不含任何 `delete`**；不含 `user:*`/`role:*`/`permission:*` 写操作；不含 `system:*`；不含 `user:assign-role`/`role:assign-permission` |
| `viewer` | 只读人员 | 11 个 `read` 码：`agent:read`、`model:read`、`provider:read`、`prompt:read`、`knowledge:read`、`tool:read`、`user:read`、`role:read`、`permission:read`、`analytics:read`、`conversation:read` |

### 2.3 演示账号

| 用户名 | 密码 | 角色 | `is_superuser` |
|--------|------|------|----------------|
| `admin` | `123456` | `super_admin` | `True` |
| `operator1` | `123456` | `operator` | `False` |
| `viewer1` | `123456` | `viewer` | `False` |

---

## 三、`seed_auth()` 流程设计（幂等，可反复执行）

```
1. 权限 upsert：按 code 匹配 → 存在则更新 name/description，不存在则插入
2. 清理过期权限：permissions 中 code ∉ PERMISSION_CODES → 删除
   （含旧通配码 5 条、被替代 3 条、role:assign、user:update 及任何 diff 多余项）
3. 悬空绑定兜底清理：role_permissions.permission_id NOT IN (SELECT id FROM permissions) → 删除
   ⚠️ 必须在步骤 1 插入新权限之后执行
4. 角色 upsert：4 个预置角色（按 code）
5. 预置角色绑定重置：先删该角色的 role_permissions 行，再按模板插入
   （自建角色不动）
6. 用户 upsert：3 个演示账号（存在则更新角色绑定/超管标记，不存在则创建）
7. 超管逃生通道：count(is_superuser=True AND is_active=True) == 0 → 提升 admin
```

### 3.1 旧码清理清单（参考，以「diff 后删除多余项」为通用规则）

| 类别 | code | 处理 |
|------|------|------|
| 旧通配码 | `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` | 删除 |
| 被替代（改名） | `user:list`→`user:read`、`role:list`→`role:read`、`permission:list`→`permission:read` | 删旧建新 |
| 拆分 | `role:assign` → `user:assign-role` + `role:assign-permission` | 删旧建两条新 |
| 兜底 | `user:update`（现种子有、附录 A 无） | 删除（无端点使用） |

### 3.2 幂等性要求

- 重复执行结果一致：无重复绑定、无悬空绑定、权限表恰好 49 行。
- **不得**沿用「有用户就整段跳过」的旧逻辑（`if await _count(db, User): return`）——已有库必须能写入新码表。
- 自建角色绑定不被破坏（D.1）；4 预置角色绑定被重置为本模板（D.1）。

---

## 四、数据库设计（种子涉及的）

### 4.1 概念模型（类图）

```mermaid
classDiagram
    class User {
        +int id
        +string username
        +string email
        +bool is_active
        +bool is_superuser
    }
    class Role {
        +int id
        +string code
        +string name
        +string description
    }
    class Permission {
        +int id
        +string code
        +string name
        +string description
    }
    User "0..*" --> "0..*" Role : user_roles
    Role "0..*" --> "0..*" Permission : role_permissions
```

### 4.2 物理模型（ER 模型）

```mermaid
erDiagram
    users {
        bigint id PK "自增主键（SQLite 为 INTEGER）"
        varchar(50) username UK "用户名（唯一索引）"
        varchar(100) email UK "邮箱（唯一索引）"
        varchar(255) hashed_password "bcrypt 哈希"
        bool is_active "是否启用（默认 true）"
        bool is_superuser "是否超管（默认 false）"
        datetime last_login "最后登录（可空）"
        datetime created_at
        datetime updated_at
    }
    roles {
        bigint id PK
        varchar(100) code UK "角色编码（唯一）"
        varchar(100) name "角色名称"
        varchar(200) description "描述（可空）"
        datetime created_at
        datetime updated_at
    }
    permissions {
        bigint id PK
        varchar(100) code UK "权限编码（唯一）"
        varchar(100) name "权限名称"
        varchar(200) description "描述（可空）"
        datetime created_at
        datetime updated_at
    }
    user_roles {
        bigint user_id PK,FK "users.id"
        bigint role_id PK,FK "roles.id"
    }
    role_permissions {
        bigint role_id PK,FK "roles.id"
        bigint permission_id PK,FK "permissions.id"
    }
    users ||--o{ user_roles : "user_id"
    roles ||--o{ user_roles : "role_id"
    roles ||--o{ role_permissions : "role_id"
    permissions ||--o{ role_permissions : "permission_id"
```

> ⚠️ SQLite 未启用外键约束：`role_permissions`/`user_roles` 的 `ondelete="CASCADE"` 不生效，必须显式删除关联行。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 15 | 重跑 `init_data.py` | 幂等：权限表 = 附录 A 49 条；无重复绑定；无悬空绑定；自建角色绑定未破坏 |
| 5 | `admin`（超管）调任一接口 | 全部成功（依赖 admin 账号存在且 `is_superuser=True`） |
| 3/4 | `operator1` 行为 | operator 角色模板正确（不改可删、无 delete） |
| 7 | `viewer1` 登录后前端 | viewer 角色模板正确（只有 read） |

---

## 六、风险与注意事项

1. **悬空绑定**：清理必须在插入新权限之后执行；否则刚插入的行会被误判悬空。
2. **旧码 diff**：不可只按固定清单删除——以「permissions 中 code ∉ PERMISSION_CODES」为准兜底。
3. `init_data.py` 是演示数据脚本，**不得**破坏用户自建角色的权限绑定（D.1）。
4. 演示账号密码 `123456` 明文常量仅用于演示（弱密码策略为既有安全待办，不动）。
5. 超管保底只覆盖「重跑脚本」路径，运行时守卫由用户管理模块负责（附录 D.4）。

---

## 七、与其他计划书的关系

- 《RBAC-授权模块-plan.md》：`permission_codes.py` 的用途与权限码规范。
- 《角色管理模块-plan.md》：4 个预置角色 code 与角色模板（附录 B）。
- 《用户管理模块-plan.md》：超管下限守卫（运行时）与演示账号。
- 《前端权限控制-plan.md》：Mock 权限码表同样需要 49 条。
