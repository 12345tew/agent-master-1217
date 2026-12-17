# 权限管理模块设计计划书

> 模块路径：`src/modules/permission/`
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 附录 A（权限码全表）、§2.5.2（权限码规范）
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

| 职责 | 落点 | 说明 |
|------|------|------|
| 权限 CRUD（创建/查询/搜索/更新/删除） | `permission/{api,service,repository,schema}.py` | 已实现 |
| 端点级权限码挂载 | permission 模块 api | 4 个码（附录 A.1） |
| 删除权限时的关联清理 | permission 模块 service | 显式删 `role_permissions` 关联行（SQLite 无外键级联） |

**不在本模块范围**：权限码的业务语义与校验逻辑（授权模块 `src/core/permission_codes.py`）、角色-权限绑定（角色管理模块）、种子写入（种子数据计划书）。

---

## 二、数据库设计（不改表结构）

### 2.1 概念模型（类图）

```mermaid
classDiagram
    class Permission {
        +int id
        +string code
        +string name
        +string description
        +datetime created_at
        +datetime updated_at
    }
    class Role {
        +int id
        +string code
        +string name
    }
    Role "0..*" --> "0..*" Permission : role_permissions
```

- 权限 ↔ 角色多对多（`role_permissions`）；删除权限时必须同步清理其绑定。

### 2.2 物理模型（ER 模型）

```mermaid
erDiagram
    permissions {
        bigint id PK "自增主键（SQLite 用 Integer 变体）"
        varchar(100) code UK "权限编码（模块:动作，唯一）"
        varchar(100) name "权限名称（如 用户查看）"
        varchar(200) description "描述（可空）"
        datetime created_at "创建时间（server_default now）"
        datetime updated_at "更新时间"
    }
    role_permissions {
        bigint role_id PK,FK "roles.id"
        bigint permission_id PK,FK "permissions.id"
    }
    permissions ||--o{ role_permissions : "permission_id"
```

关联：`role_permissions(role_id, permission_id)` 复合主键；`permission_id` FK → `permissions.id`。

**权限码表数据来源**：49 条（43 强制 + 6 前端预留），以 PRD 附录 A 为唯一事实来源，由《RBAC-种子数据-plan.md》写入（增量 upsert + 清理旧码）。

---

## 三、认证与权限契约（端点清单）

| 方法 | 路径 | 权限码 | 说明 |
|------|------|--------|------|
| GET | `/api/v1/permissions/search` | `permission:read` | 分页搜索（`PageResult[PermissionRead]`） |
| GET | `/api/v1/permissions/` | `permission:read` | 全量列表（`list[PermissionRead]`，非分页） |
| GET | `/api/v1/permissions/{id}` | `permission:read` | 详情 |
| POST | `/api/v1/permissions` | `permission:create` | 创建权限 |
| PUT | `/api/v1/permissions/{id}` | `permission:update` | 更新名称/描述（**code 不可改**） |
| DELETE | `/api/v1/permissions/{id}` | `permission:delete` | 删除权限（显式清理绑定） |

### 3.1 Schema 契约（既有）

- `PermissionCreate`: `code`, `name`, `description?`
- `PermissionUpdate`: `name?`, `description?`（code 不允许修改）
- `PermissionRead`: `id`, `code`, `name`, `description`

### 3.2 删除权限的关联清理（关键）

- 删除权限行前，**显式** `DELETE FROM role_permissions WHERE permission_id = ?`（或批量 `WHERE permission_id IN (...)`）。
- 理由：SQLite 连接未启用外键约束（PRD §1.1），`ondelete="CASCADE"` 不生效，否则产生**悬空绑定**（指向已删权限 id 的 `role_permissions` 行），角色管理页会显示幽灵绑定。
- 通用兜底规则（附录 D.1）：删除所有 `permission_id` 不在 `permissions.id` 集合中的 `role_permissions` 行。

---

## 四、权限码规范（引用 PRD §2.5.2）

- 格式 `模块:动作`，全小写；禁止通配符（`agent:*` 作废）。
- 动作封闭集合：`read`、`create`、`update`、`delete`、`publish`、`execute`、`upload`、`test`、`assign-role`、`assign-permission`。
- 权限管理页展示的应恰好是 49 条（含 6 条前端预留码）。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 1 | 无 token 调受保护端点 | 401 语义 |
| 2 | `viewer1` 调写接口 | `POST/PUT/DELETE /permissions` 均 403 |
| 5 | `admin` 调任一接口 | 全部成功 |
| 15 | 重跑 `init_data.py` | 权限表内容与附录 A 完全一致；无悬空绑定 |

---

## 六、风险与注意事项

1. **悬空绑定**：删权限不删 `role_permissions` 会留下幽灵记录；必须显式清理。
2. `code` 不可修改（更新 schema 已约束）；若需改名只能删后重建（注意清理绑定）。
3. 新码表上线后，旧码（`agent:*` 等 9 条 + `user:update`）需删除——由种子脚本执行，不在本模块。

---

## 七、与其他计划书的关系

- 《RBAC-授权模块-plan.md》：权限码常量表与判定逻辑。
- 《角色管理模块-plan.md》：`PUT /roles/{id}/permissions` 角色分配权限。
- 《RBAC-种子数据-plan.md》：49 条权限写入与旧码清理。
- 《前端权限控制-plan.md》：`/system/permissions` 页面按钮显隐、Mock 权限码表。
