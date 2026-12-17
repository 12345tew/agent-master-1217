# 辰光Agent平台 — 项目说明书 V2

> 版本：V2.0 ｜ 日期：2026-12-17 ｜ 替代：`docs/PROJECT_SPEC.md`（V1 作废，以本文为准）
>
> 本文档分两部分：**第一部分**记录平台当前的完整形态（更正 V1 中已过期的状态），**第二部分**是本期的设计目标 —— RBAC 模块（认证 + 授权）。

---

## 〇、本版变更摘要

| 类别 | 内容 |
|------|------|
| 新增需求 | RBAC 模块：认证（登录）已基本具备、授权（权限判定）从零实现 |
| 更正 | V1「业务模块待实现」已过期 —— Agent / 模型 / Provider / Prompt / 知识库 / 工具 六个模块的后端**已实现** |
| 更正 | V1 描述数据库为 MySQL、缓存为 Redis；**当前配置为 SQLite + fakeredis**（本地免 Docker 形态） |
| 更正 | V1 声称「401 自动跳转登录已完成」；**该功能实际未生效**（详见 §2.3.3） |
| 预留 | 智能助手（Phase 2，本期只登记范围，不做设计） |

---

# 第一部分：平台现状

## 一、项目概述

辰光Agent平台是一个**企业级 AI Agent 管理平台**，提供 Agent 全生命周期管理、知识库（RAG）管理、Prompt 工程、模型与供应商管理、工具编排、对话日志分析等能力。

前后端分离：
- **后端**：Python 3.13 + FastAPI（异步），位于 `src/`
- **前端**：React 19 + TypeScript + Vite，位于 `app/`
- **ORM**：SQLAlchemy 2.0 异步 ｜ **迁移**：Alembic ｜ **缓存**：Redis 协议（开发期为 fakeredis）

### 1.1 运行形态（更正 V1）

当前仓库的默认运行形态是**本地免 Docker**，与 V1 描述不同：

| 依赖 | V1 描述 | 当前实际 |
|------|---------|---------|
| 数据库 | MySQL 8（`mysql+asyncmy`） | `sqlite+aiosqlite:///./chenguang.db`，硬编码于 `src/core/config.py:DATABASE_URL` |
| 缓存 | 真实 Redis 服务 | `fakeredis.aioredis.FakeRedis`，内存实现，接口与 Redis 一致（`src/infra/redis_cache.py`） |
| MinIO | 必需 | **上传文档时必需**。`src/main.py` 的 lifespan 每次都调用 `ensure_bucket_exists()`，失败只记日志（启动不中断）；但 `KnowledgeService.upload_document` → `upload_file()` 直接 `put_object`，**无降级路径**，MinIO 未启动时该端点必然 500 |

> **对本期设计的影响**：SQLite 无独立连接池、不支持 `SELECT ... FOR UPDATE` 这类行锁。RBAC 的权限校验是**只读查询**，不受影响；但「角色权限变更」与「并发请求读权限」之间不存在锁语义，本期不需要，记录在此备查。
>
> **另一处必须知道的现状**：SQLite 连接**未启用外键约束**（`src/infra/database.py` 未设置 `PRAGMA foreign_keys`，也无 `connect_args` 或事件监听器）。因此 `role_permissions.permission_id` 上写的 `ondelete="CASCADE"`（`src/modules/role/model.py`）**实际不生效**。凡是要删除权限行的地方（见 §2.5.6）都必须**显式删除关联表记录**，不能依赖级联。

### 1.2 当前完成度

| 层 | 模块 | 状态 |
|---|---|---|
| 后端 | 用户 / 角色 / 权限 / 认证 / 验证码 | ✅ CRUD 已实现 |
| 后端 | Agent / 模型 / 供应商 / Prompt / 知识库 / 工具 | ✅ CRUD 已实现 |
| 后端 | **授权（权限判定）** | ❌ **完全没有** |
| 后端 | 对话日志 / 数据统计 / API密钥 / 审计 / 告警 | ❌ 未实现 |
| 前端 | 全部页面 UI | ✅ 已实现 |
| 前端 | 认证对接（登录 / 验证码 / token 注入） | ✅ 已实现（除 §2.3.3 的缺陷） |
| 前端 | 系统管理（用户 / 角色 / 权限）对接真实后端 | ✅ 已实现 |
| 前端 | 业务模块页面对接真实后端 | ✅ 已实现（Agent / Prompt / 知识库 / 工具） |
| 前端 | **基于权限的菜单与按钮控制** | ❌ 不存在 |

### 1.3 现有接口全景（本期授权改造的对象）

全平台 `/api/v1` 下共 **76 个端点**，分布于 11 个路由模块。除下列 3 个公开端点外，其余 **73 个端点需要认证**；其中目前只有 2 个挂了认证依赖，**其余 71 个不带任何校验，任何人可直接调用**：（另有 `/health` 健康检查，位于 `/api/v1` 之外，同样公开）

| 公开端点 | 说明 |
|---------|------|
| `POST /api/v1/auth/login` | 登录 |
| `GET /api/v1/captcha` | 取验证码 |
| `POST /api/v1/captcha` | 校验验证码 |

| 模块 | 前缀 | 端点数 |
|------|------|-------|
| Agent | `/api/v1/agents` | 10 |
| 知识库 | `/api/v1/knowledge-bases` | 15 |
| Prompt | `/api/v1/prompts` | 8 |
| 工具 | `/api/v1/tools` | 8 |
| 用户 | `/api/v1/users` | 8 |
| 角色 | `/api/v1/roles` | 7 |
| 权限 | `/api/v1/permissions` | 6 |
| 供应商 | `/api/v1/providers` | 6 |
| 模型 | `/api/v1/models` | 5 |
| 认证 | `/api/v1/auth` | 1 |
| 验证码 | `/api/v1/captcha` | 2 |

---

# 第二部分：本期目标 —— RBAC 模块

## 二、需求

RBAC（Role-Based Access Control，基于角色的访问控制）在本平台拆为两个用例：

| 用例 | 含义 | 本期状态 |
|------|------|---------|
| **1.1 认证** | 确认「你是谁」——登录 | 骨架已具备，需补齐 3 处（§2.5.5） |
| **1.2 授权** | 确认「你能不能做这件事」——权限判定 | **从零实现** |

### 2.1 为什么做

平台的业务模块已经铺满（Agent、知识库、工具……共 73 个需要认证的接口），但**没有任何一道门**。任何人只要知道地址，就能创建 Agent、删除知识库、修改别人的用户密码、给自己分配任意角色。同时，前端虽然已有用户/角色/权限三个管理页面，但它们管理的是**一组沉睡的数据**——数据录进去了，从来没有一处代码读过它。

本期要做的是：让这组数据真正生效，把 71 个裸奔的端点全部装上门，并让前端按权限呈现。

### 2.2 目标 / 非目标 / 反目标

**目标**

1. 除公开端点外，所有接口必须携带有效 token 才能访问。
2. 每个受保护端点绑定一个权限码；缺少该权限码的用户得到明确的拒绝响应。
3. 超级管理员可无条件通行，实现「权限体系坏了也能进得去」的逃生通道。
4. 前端菜单与操作按钮按权限码显隐，用户看不到自己无权做的事。
5. 权限数据可通过现有界面（角色管理页）完整配置，无需改代码。
6. 关键权限操作有守卫：预置角色与在用角色不可删除，系统至少保留一个启用超管（附录 D.4）。

**非目标（本期明确不做）**

1. **数据级权限**：「只能看自己创建的 Agent」这类行级过滤。本期权限粒度到接口为止。
2. **权限码通配符**：`agent:*` 这类写法不再有意义（见 §2.5.2）。
3. **Token 刷新机制**：token 过期即重新登录，不做 refresh token。
4. **单点登录 / 第三方登录（OAuth、LDAP）**。
5. **操作审计日志的持久化**：审计页面与后端接口本期不实现（权限码预留，见附录 A）。
6. **前端 Mock 模式的权限模拟**：Mock 模式下不拦截任何操作（见 §2.5.7）。

**反目标（做到了也算失败）**

1. **权限校验只在部分端点生效**。漏掉一个写接口，整个体系就是摆设 —— 这是本期最大的失败模式，验收时必须逐个端点点亮（§2.6）。
2. **管理员被自己的权限体系锁在门外**。因此 `is_superuser` 必须绕过一切权限校验，且必须有一条不依赖权限码的路径重置它。
3. **前端隐藏了按钮，后端却仍放行**。菜单显隐只是体验，后端校验才是安全边界 —— 两者必须来自同一份权限码，但**前端不构成任何安全保证**。

### 2.3 现状盘点

#### 2.3.1 已经具备的（不需要重建）

- **三张 RBAC 表 + 两张关联表**：`users` / `roles` / `permissions` / `user_roles` / `role_permissions`，符合标准 RBAC0 模型，无需改表结构。
- **`User.roles` 与 `Role.permissions` 均为 `lazy="selectin"` 立即加载**（`src/modules/user/model.py`、`src/modules/role/model.py`）—— 这是本期设计的关键前提，见 §2.5.3。
- **`User.is_superuser` 字段已存在**（默认 `False`），但**全项目从未被读取过**。
- **`get_current_user` 依赖**已完成 token 解析 + 用户查询 + 禁用校验（`src/core/deps.py`）。
- **登录链路完整**：验证码校验 → bcrypt 校验 → 签发 JWT → 更新 `last_login`（`src/modules/auth/service.py`）。
- **角色/权限分配接口已存在**：`PUT /users/{id}/roles`、`PUT /roles/{id}/permissions`。

#### 2.3.2 缺失的（本期要建）

1. **权限判定逻辑本身**。搜索 `require_permission` / `has_permission` / `check_permission` 在 `src/` 下零命中。
2. **认证护栏的覆盖面**。`get_current_user` 目前只挂在 **2 个**端点上：`GET /users/me`、`POST /knowledge-bases/{id}/documents`。其余 **71 个**受保护端点无认证。
3. **权限码表**。现有种子数据（`init_data.py:PERM_DEFS`）只有 13 条，且**混用两种粒度**：既有 `user:create` 这样的动作级码，也有 `agent:*` 这样的整模块通配码。这套码表需要一个统一的替代方案。
4. **前端权限消费链路**。`AuthGuard` 只判断「localStorage 里有没有 token」，不读任何权限信息；`DashboardLayout` 的菜单是写死的数组。
5. **JWT 配置化**。`SECRET_KEY` 硬编码在 `src/utils/jwt_utils.py`，有效期 30 分钟同样是硬编码，未走 `settings`。

#### 2.3.3 发现一个既有缺陷（本期顺带修复）

**「401 自动跳转登录」实际未生效。**

`src/core/exceptions.py` 的 `BizException` 处理器**恒定返回 HTTP 200**，把错误码放在响应体里：

```python
return JSONResponse(status_code=200, content={"code": exc.code, "message": exc.message, "data": None})
```

而 `get_current_user` 在 token 失效时 `raise BizException(code=401, ...)`。于是链路变成了：

| 场景 | 实际 HTTP 状态 | 前端 `client.ts` 的行为 |
|------|--------------|----------------------|
| 请求头**没有** Authorization | 401（由 FastAPI `OAuth2PasswordBearer` 抛出） | ✅ 命中 `res.status === 401` 分支，清 token 并跳登录 |
| 请求头**有** Authorization 但 token 过期/非法 | **200**（BizException 处理器） | ❌ 落到业务错误分支，只 `throw new Error('未登录或 token 已过期')`，**不跳转** |

也就是说：用户只有在完全没登录时才被送回去；**token 放到过期**这条最常见的路径不会跳转，页面只会报一个错。V1 文档中「4. 错误处理：统一处理 401 → 跳转登录 ✅ 已完成」这一条不成立。

本期必须修掉它 —— 授权体系会让 401/403 变成**高频路径**，不修则用户会频繁看到「莫名其妙报错」而不是回到登录页。

**修复方案（已定）**：保留项目既有的「HTTP 200 + 响应体 code」全局契约不变（V1 已将其写成规范，改动面最小），改为**在前端 `client.ts` 里按业务码分支**：`json.code === 401` → 清 token + 跳登录；`json.code === 403` → 提示无权限。理由：这是 3 行改动，且不破坏任何现有接口契约；若改为返回真实 HTTP 401/403，则要动全局异常处理器、影响所有模块的错误语义，收益不足以抵掉风险。

### 2.4 方案选型

以下三组选择已在需求对齐中确认，记录取舍理由备查。

#### 选择一：权限粒度 → **接口级（已选）**

| 方案 | 说明 | 取舍 |
|------|------|------|
| **A. 接口级** ✅ | 每个端点绑定一个权限码（`agent:create`），判定「能不能做这个操作」 | 与现有三张表天然吻合；权限码数量可控（43 条强制码覆盖 72 个端点）；这是企业后台的主流做法 |
| B. 接口级 + 数据级 | 在 A 之上追加「只能看自己创建的数据」 | 需给每张业务表加 `owner_id`，Repository 层所有查询都要带过滤，工作量数倍于 A；本期收益不足 |
| C. 仅菜单级 | 只控前端菜单与路由，后端不拦 | 绕过前端直接调接口即可改数据 —— 等于没有授权，不满足「判断某用户是否有操作这个资源的权限」 |

**选定 A。** 理由是它恰好满足需求中「判断某用户是否有操作这个资源的权限」的定义，且与已有的 `users/roles/permissions` 表结构完全吻合。B 若日后需要，可在 A 之上叠加（不改本期设计）。

#### 选择二：权限数据获取方式 → **每次请求查库（已选）**

| 方案 | 说明 | 取舍 |
|------|------|------|
| 权限码写入 JWT | 校验时零查询，从 token 里读 | **改权限后旧 token 仍带旧权限，最长 30 分钟不生效**。管理员刚收回某人权限，对方仍能继续删数据 —— 对授权系统而言是危险行为 |
| **每次请求查库** ✅ | 在 `get_current_user` 中加载角色→权限 | 权限变更**立即生效**。代价是**每个受保护请求增加 2 次 SELECT**（角色一次、权限一次），均由 `selectin` 自动触发 |
| Redis 缓存权限集 + 变更时失效 | 实时 + 快 | 需要引入缓存一致性逻辑（权限变更、角色绑定变更、用户角色变更三处都要删缓存）。项目里 fakeredis 目前只服务验证码，为此引入失效逻辑，本期不划算 |

**选定「每次请求查库」。** 理由：**权限撤销必须立即生效**。

这里要说清楚代价，不能含糊 —— `User.roles` 与 `Role.permissions` 的 `selectin` 配置（§2.3.1）**不会**让这次改动免费：目前只有 2 个端点调用 `get_current_user`，其余 71 个端点连一次这样的查询都不发。改造后这 71 个端点**每个请求都会新增 2 次 SELECT**。之所以仍接受：

1. 增量固定为 2 次，且都是主键/外键等值关联，两张表都很小（权限表 49 行）；
2. 换来的是「管理员收回权限，对方下一个请求就被拦住」——这是授权系统的核心语义，30 分钟的延迟窗口（写 JWT 方案）不可接受；
3. 若日后 `GET /agents` 这类高频接口出现压力，可平滑升级为 Redis 缓存方案，**校验入口不变**，无需改动任何业务端点。

#### 选择三：数据迁移策略 → **重跑种子（已选）**

| 方案 | 说明 | 取舍 |
|------|------|------|
| **A. 重跑种子** ✅ | `init_data.py` 改为按权限码增量 upsert；清理旧通配码；写入新码表 | 本地为演示数据，成本最低；`init_data.py` 已是幂等脚本 |
| B. Alembic 数据迁移 | 保留现有角色→权限绑定并做映射 | 对生产数据更安全，但当前处于本地开发阶段，收益不足 |
| C. 配置开关 `RBAC_ENFORCE` | 先关后开，灰度 | 多一层配置，且有「生产忘记打开」的隐患 |

**选定 A。** 需要注意：`init_data.py` 的 `seed_auth()` 目前是**「有用户就整段跳过」**，因此不能简单重跑 —— 必须改成**按权限码 upsert**（存在则更新名称/描述，不存在则插入），并**删除**旧的 `模块:*` 通配码，否则新旧两套语义会混在一张表里。

### 2.5 设计

#### 2.5.1 权限模型

维持标准 RBAC0，**不改动任何表结构**：

```
User ──M:N──> Role ──M:N──> Permission
        (user_roles)   (role_permissions)
```

- 用户的有效权限集 = 其全部角色所拥有权限码的**并集**。
- `is_superuser = True` 的用户**绕过全部权限校验**（不参与权限码计算，直接放行）。

#### 2.5.2 权限码规范

**格式**：`模块:动作`，全小写，动作使用动词原形。

**动作词表（封闭集合）**：

| 动作 | 含义 |
|------|------|
| `read` | 查询列表与详情 |
| `create` | 新建 |
| `update` | 修改（含启用/禁用这类状态变更） |
| `delete` | 删除（含批量、级联） |
| `publish` | 版本发布、回滚、上线/下线这类生命周期变更 |
| `execute` | 触发一次执行（如测试工具、启动 Agent 会话） |
| `upload` | 上传文件、重试处理 |
| `test` | 连通性/效果测试（供应商连接测试、检索测试） |
| `assign-role` | 给用户分配角色 |
| `assign-permission` | 给角色分配权限 |

**规则**：

1. **不使用通配符**。`agent:*` 这类写法**作废**。理由：通配符需要一套匹配算法（前缀？层级？`*:*`？），判定逻辑变复杂且难以审计 —— 在角色配置页上，`agent:*` 无法回答「这个角色到底能做哪几件事」。需要「Agent 全部权限」的角色，直接赋予 5 个具体码即可（附录 A 会给出角色模板）。
2. **一个端点恰好绑定一个权限码**，不叠加。如「发布 Agent」只要求 `agent:publish`，不额外要求 `agent:update`。
3. **查询类端点绑定 `read`**，包括子资源列表（如 `/agents/{id}/versions` → `agent:read`）。
4. **`GET /users/me` 不绑定任何权限码** —— 登录即可访问。否则用户无法获取自己的权限信息，会形成死锁。

**完整权限码表见附录 A。**

#### 2.5.3 后端：校验入口

新增文件 **`src/core/permissions.py`**，职责有三：计算用户权限集、提供依赖工厂、提供逃生通道判断。

**（1）计算权限集**

```python
def get_user_permission_codes(user: User) -> set[str]:
    """用户有效权限集 = 全部角色权限的并集。超管返回空集（由 is_superuser 独立判断）"""
    return {p.code for role in user.roles for p in role.permissions}
```

> **为什么是自由函数？**
> 这是**风格选择**，不是技术限制：在 SQLAlchemy 声明式映射类上挂普通 `@property` 或非映射属性是受支持的常规用法，`User` 上也不存在同名的已映射属性会冲突。之所以仍放在独立函数里，是因为权限集的组装需要遍历 `roles` → `permissions` 两层关系，属于**权限域的职责**而非用户实体的职责；放在 `src/core/permissions.py` 里，将来（如改用缓存方案）只需改这一处。若你更希望它在 `User` 上以 `@property` 形式提供，改起来没有障碍。

**（2）依赖工厂**

```python
def require_permission(code: str):
    async def _checker(current: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if current.is_superuser:
            return current
        if code not in current.permission_codes:
            raise BizException(code=403, message=f"无权限执行该操作（缺少 {code}）")
        return current
    return _checker
```

挂载方式（示例，`src/modules/agent/api.py`）：

```python
@router.post("", summary="创建Agent")
async def create_agent(
    data: AgentCreate,
    current: CurrentUser = Depends(require_permission("agent:create")),   # ← 唯一改动
    svc: AgentService = Depends(get_agent_service),
):
    ...
```

**（3）`CurrentUser` 上下文**

在 `src/core/deps.py` 中新增，`get_current_user` 改为返回它：

```python
@dataclass
class CurrentUser:
    user: User
    permission_codes: set[str]
    @property
    def is_superuser(self) -> bool: ...
    @property
    def id(self) -> int: ...
```

**这是一处破坏性改动**：现有 2 处调用点（`/users/me`、知识库上传文档）拿到的是 `User` 对象，改为 `CurrentUser` 后需同步调整（知识库那处只用了 `user.id`，改 `current.id` 即可）。

**（3b）超管的权限集如何表示（关键契约）**

`get_user_permission_codes()` 对超管返回**空集** —— 但**对外接口不得暴露这个空集**，否则会踩中反目标 2（管理员被自己的权限体系锁在门外）：前端 `has()` 若实现为「集合里有没有这个码」，超管登录后将看到**一个空侧边栏**，而这是目前唯一可用的账号。

因此约定如下，两处都要做：

| 位置 | 约定 |
|------|------|
| `GET /users/me/permissions` | 超管的 `permissions` 字段返回**全部 49 条权限码**（服务端展开），同时 `is_superuser: true`。理由：任何消费方即使忽略 `is_superuser` 也不会被锁死 |
| 前端 `has(code)` | `isSuperuser || permissions.includes(code)`。理由：与后端「超管绕过一切校验」的语义保持一致，双保险 |

**这条要写进验收**：§2.6 第 7 项只验 `viewer1` 的菜单，**漏掉了 admin** —— 这个缺陷后端测试发现不了（超管的接口调用全部正常），只会在界面上表现为「管理员登录后侧边栏是空的」。

**（4）逃生通道**

除 `is_superuser` 绕过外，另有一条不依赖权限体系的重置路径（写进 `init_data.py`）：**若库中不存在任何 `is_superuser=True` 的启用用户，脚本自动将 `admin` 提升为超管**。这保证了即使角色/权限数据被误删，仍有办法进入系统。

#### 2.5.4 错误契约

沿用项目既有的「HTTP 200 + 响应体 code」约定（理由见 §2.3.3），新增明确的业务码语义：

| 场景 | HTTP | body.code | body.message | 前端行为 |
|------|------|-----------|--------------|---------|
| 未携带 token | 401 | — | — | 清 token → 跳 `/login` |
| token 非法/过期 | 200 | 401 | `未登录或 token 已过期` | 清 token → 跳 `/login` |
| 用户不存在 / 已禁用 | 200 | 401 | `用户不存在` / `账号已被禁用` | 清 token → 跳 `/login` |
| **已登录但缺权限** | 200 | **403** | `无权限执行该操作（缺少 agent:create）` | **不跳转**，弹出提示，停留原页 |
| 业务错误（既有） | 200 | 100xx | 各模块自定 | 弹出提示 |

**403 与 401 的关键区别**：401 表示「你的身份有问题」→ 回登录页；403 表示「你的身份没问题，但这件事不归你做」→ 留在原地，告知原因。**前端不得对 403 跳转登录**，否则会表现为「点一下就退出登录」，体验极差。

#### 2.5.5 认证侧改动

| 项 | 现状 | 改为 |
|----|------|------|
| `SECRET_KEY` | 硬编码在 `src/utils/jwt_utils.py` | 移入 `src/core/config.py:Settings.JWT_SECRET_KEY`，`.env` 可覆盖，默认值保留现有常量以兼容 |
| token 有效期 | 硬编码 30 分钟 | 移入 `Settings.JWT_EXPIRE_MINUTES`，默认 30 |
| JWT payload | `sub` / `username` / `email` | **保持不变**。权限不进 token（§2.4 选择二） |
| `get_current_user` | 返回 `User` | 返回 `CurrentUser`（含权限集） |
| `GET /users/me` | 返回 `UserRead` | **保持不变**，避免破坏前端 |
| 新增 `GET /users/me/permissions` | — | 返回 `{ "roles": ["admin"], "permissions": ["agent:read", ...], "is_superuser": false }`，供前端启动时拉取权限集 |

> `users/me/permissions` 独立成端点而非并入 `GET /users/me`：后者的响应结构已被前端 `apiSystemService.getCurrentUser()` 消费，改结构属于不必要的破坏。

#### 2.5.6 种子数据

改写 `init_data.py:seed_auth()`：

1. **权限**：按附录 A 的码表**增量 upsert**（按 `code` 匹配：存在则更新 `name`/`description`，不存在则插入）。
2. **清理**：删除不再存在于码表中的历史权限。需要删除的**共 9 条**：

   | 类别 | 码 | 处理 |
   |------|-----|------|
   | 旧通配码（5） | `agent:*`、`model:*`、`prompt:*`、`knowledge:*`、`tool:*` | 删除 |
   | 被新命名替代（3） | `user:list` → `user:read`；`role:list` → `role:read`；`permission:list` → `permission:read` | 删除旧的，插入新的 |
   | `role:assign`（1） | → 拆为 `user:assign-role` + `role:assign-permission` | 删除旧的，插入两条新的 |

   **保留并更新**（同名、仅更新名称/描述）：`user:create`、`user:delete`。

   **注意 `user:update`**：现有种子（`init_data.py:31-44`）里确实有一条 `user:update`，但附录 A **没有**这个码（后端无 `PUT /users/{id}`）。它虽不在这 9 条的删除清单里，但会命中下面的通用规则 —— 必须一并删除，否则「权限管理」页会留一条无任何端点使用的死权限。

   **通用规则（兜底）**：最终 `permissions` 表的内容必须与附录 A 的 49 条**完全一致**。上面两张表是给你对照用的具体清单，实现时以「diff 后删除多余项」为准，不要只按清单删。

   > **务必显式删除关联表记录**。SQLite 连接未启用外键约束（§1.1），`role_permissions` 上的 `ondelete="CASCADE"` 不生效 —— 只删 `permissions` 行会留下**悬空绑定**（指向已删除的权限 id）。虽然权限集计算会因为 join 不到而把它们静默丢弃（不会报错），但「角色管理」页会显示幽灵绑定。实现时必须显式 `DELETE FROM role_permissions WHERE permission_id IN (...)`。
3. **角色**：upsert 4 个预置角色（附录 B）。其中 `super_admin` 在后台**绑定全部 49 条权限码** —— 这是刻意的展示冗余，其实际能力来自 `is_superuser`（理由见附录 D.2）。
4. **授权**：按附录 B 的角色模板重置 `role_permissions` 绑定。**重置范围仅限 4 个预置角色，用户自建角色不动**（附录 D.1）；另需清理指向已删除权限的悬空绑定。
5. **用户**：`admin`（`admin`/`123456`，`is_superuser=True`，绑定 **`super_admin`** 角色 —— 见附录 D.3）；新增演示账号 `operator1` / `viewer1`（密码同 `123456`），便于验证权限差异。
6. **逃生通道**：若不存在启用的超管，自动提升 `admin`。
7. **幂等性**：脚本需改为**按 code 增量处理**，不再沿用现有的「有用户就整段跳过」（`init_data.py:seed_auth()` 开头即 `if await _count(db, User): return`）—— 否则新码表根本不会写入已有数据库。重复执行结果必须一致，且不产生重复绑定。

#### 2.5.7 前端改动

**（1）权限获取与存放**

登录成功、以及每次应用启动（`AuthGuard` 挂载时）调用 `GET /users/me/permissions`，把结果存入一个 `PermissionContext`（React Context），暴露：

```typescript
const { permissions, has, isSuperuser } = usePermission()
has('agent:create')   // boolean
```

Mock 模式（`VITE_USE_MOCK=true`）下**不做任何拦截**，`has()` 恒返回 `true`。理由：Mock 模式用于看界面，若也拦截会导致大量页面在演示时「点不动」，反而降低可用性。这一行为需在 Mock 服务里显式写明注释，避免日后被误认为漏洞。

**（2）菜单过滤**

`DashboardLayout` 的菜单数组（现为硬编码）增加 `permission` 字段，渲染时过滤：

| 菜单 | 所需权限 |
|------|---------|
| 工作台 `/` | 无（登录即可） |
| Agent管理 | `agent:read` |
| 模型管理 | `model:read` |
| Prompt管理 | `prompt:read` |
| 知识库 | `knowledge:read` |
| 工具管理 | `tool:read` |
| 对话日志 | `conversation:read` |
| 数据统计 | `analytics:read` |
| 用户管理 | `user:read` |
| 角色管理 | `role:read` |
| 权限管理 | `permission:read` |
| API密钥 / 审计日志 / 告警规则 | `system:apikey` / `system:audit` / `system:alert`（预留码，后端暂无端点） |
| 系统配置 | `system:settings`（预留码） |

若某个菜单下所有子项都被过滤掉，**父级「系统管理」分组整体隐藏**。

**（3）按钮级控制**

列表页的「创建 / 编辑 / 删除」按钮按对应权限码显隐。本期覆盖范围（前端已对接真实后端的页面）：

| 页面 | 控制点 |
|------|-------|
| `/system/users` | 创建（`user:create`）、删除（`user:delete`）、分配角色（`user:assign-role`） |
| `/system/roles` | 创建 / 编辑 / 删除、分配权限 |
| `/system/permissions` | 创建 / 编辑 / 删除 |
| `/agents`、`/prompts`、`/knowledge`、`/tools` | 创建 / 编辑 / 删除 |

**（4）路由拦截**

`AuthGuard` 之上增加权限判断：访问无权页面时渲染「无权限」提示页，而非跳登录（跳登录会造成用户困惑）。

这需要一张**权限码 → 路由前缀**映射表（路由数量多于菜单，含 `/agents/:id/test`、`/agents/:id/monitor`、`/knowledge/:id/documents`、`/prompts/:id/versions` 这类子路由）。本期约定：**子路由一律继承其顶层模块的 `read` 权限**，按下表：

| 路由前缀 | 所需权限 |
|---------|---------|
| `/`、`/profile`、`/settings` | 无（登录即可） |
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
| `/system/*`（其余） | `system:*` 对应码 |

> 注意：路由里**已注册但页面尚未实现的路径**（`/agents/:id/test`、`/agents/:id/monitor` 等）在本期一并纳入上表，不做例外 —— 否则会出现「无权用户输入 URL 仍能进入空壳页」的缝隙。

**（5）`client.ts` 修复**

按 §2.3.3 的方案，在 `handleResponse` 中增加 `json.code === 401` → 清 token + `window.location.href = '/login'`，以及 `json.code === 403` → 抛出带「无权限」语义的错误。

### 2.6 验收标准

授权类需求的验收必须**逐个端点点亮**，不接受抽样。

| # | 验收项 | 判定方式 |
|---|-------|---------|
| 1 | 未带 token 调用每个需认证端点（改造后共 74 个，含新增的 `/users/me/permissions`） | 均返回「未登录」语义（401），且**无任何一个返回业务数据** |
| 2 | 带 `viewer1` 的 token 调用任一写接口 | 返回 `code=403`，且**数据库无任何变更** |
| 3 | 带 `operator1` 的 token 删除 Agent | 返回 `code=403`（operator 无 delete 权限） |
| 4 | 带 `operator1` 的 token 创建 Agent | 成功 |
| 5 | `admin`（超管）调用任一接口 | 全部成功 |
| 6 | 用 `admin` 移除某角色的某权限，该角色用户**立即**（无需重新登录）失去该权限 | 返回 403 |
| 7 | `viewer1` 登录后前端 | 侧边栏不显示系统管理分组；业务页面无创建/删除按钮 |
| 7b | **`admin`（超管）登录后前端** | **侧边栏显示全部菜单**（对应 §2.5.3 第 3b 条的超管契约；后端测试覆盖不到，必须手工验） |
| 8 | token 过期后前端任一操作 | 自动跳转 `/login` |
| 9 | 无权页面直接输入 URL 访问（含 `/agents/1/test` 这类子路由） | 显示「无权限」页，不跳登录 |
| 10 | 公开端点 | `/health`、`/auth/login`、`/captcha` 无需 token |
| 11 | **权限变更后不重新登录** | 用 `admin` 给 `viewer1` 的角色**增加** `tool:create`，`viewer1` 直接刷新页面即可看到创建按钮（验证查库方案确实生效） |
| 12 | 删除预置角色（`super_admin` / `admin` / `operator` / `viewer`） | 被拒绝，返回明确提示 |
| 13 | 删除仍被用户持有的角色 | 被拒绝，提示先解除绑定 |
| 14 | 取消最后一个启用超管的超管身份 / 禁用 / 删除该用户 | 被拒绝，提示「必须保留至少一个启用的超级管理员」（附录 D.4） |
| 15 | 重跑 `init_data.py` | 幂等：权限表内容与附录 A 完全一致、无重复绑定、无悬空绑定；**自建角色的权限绑定未被破坏** |

> 第 1 项建议以自动化测试固化：遍历 `app.routes`，对每个非公开端点发起无 token 请求，断言全部被拒。这条测试能防止日后新增接口时忘记挂权限（正是反目标 1 的防线）。

### 2.7 已知取舍与遗留

| 项 | 说明 |
|----|------|
| 权限变更的生效时机 | 立即生效（每次请求查库）。代价是每个受保护请求新增 2 次 SELECT（§2.4 选择二已说明这不是零成本） |
| 权限码无法通配 | 角色配置变细，配置一个「全部业务权限」的角色要点约 30 项。以角色模板（附录 B）缓解 |
| 前端隐藏不等于安全 | 前端菜单/按钮只是体验；真正的边界在后端。前端代码被绕过不影响安全 |
| 对话日志 / 数据统计 / API密钥 / 审计 / 告警 | 后端端点尚不存在，本期只预留权限码用于菜单显隐 |
| 用户编辑 | 后端无 `PUT /users/{id}`，故无 `user:update` 权限码。前端用户页支持「创建 + 分配角色 + 删除」 |
| 超管能力的唯一来源 | `is_superuser` 字段。`super_admin` 角色的权限绑定是展示冗余（附录 D.2），移除它不影响超管能力 |
| token 刷新 | 不做。30 分钟过期后需重新登录 |

---

# 第三部分：智能助手（Phase 2，本期不实现）

需求方已明确「智能助手」列入后续版本。**本版仅登记范围，不做任何设计**，原因：其形态（是对话式运维入口？是 Agent 的编排者？是平台内的 Copilot？）、依赖的前置能力（需要对话日志模块？需要会话状态存储？）均未确认，现在设计等于猜测。

**登记事项**：

- 与本期的关系：智能助手**大概率需要 RBAC 已就绪**（它要代表用户调用平台能力，必须能识别「以谁的权限执行」）。因此本期先行是合理顺序。
- 待确认（下期开工前必须对齐）：它面向谁、入口在哪、能操作哪些平台资源、失败如何回滚、与现有 Agent 模块的边界。
- 本期不为其预留任何表结构或接口，避免为设想中的形态做过度设计。

---

# 附录 A：权限码全表与接口映射

**共 49 条**：43 条强制校验 + 6 条前端预留（后端暂无端点）。

## A.1 强制校验（43 条）

### Agent（`/api/v1/agents`，10 端点 → 5 码）

| 权限码 | 名称 | 端点 |
|-------|------|------|
| `agent:read` | Agent查看 | `GET /agents`、`GET /agents/{id}`、`GET /agents/{id}/versions` |
| `agent:create` | Agent创建 | `POST /agents` |
| `agent:update` | Agent编辑 | `PUT /agents/{id}` |
| `agent:delete` | Agent删除 | `DELETE /agents/{id}` |
| `agent:publish` | Agent发布 | `POST /agents/{id}/publish`、`POST /agents/{id}/rollback`、`POST /agents/{id}/start`、`POST /agents/{id}/stop` |

### 知识库（`/api/v1/knowledge-bases`，15 端点 → 6 码）

| 权限码 | 名称 | 端点 |
|-------|------|------|
| `knowledge:read` | 知识库查看 | `GET /`、`GET /{id}`、`GET /{id}/documents`、`GET /{id}/documents/{doc_id}/segments`、`GET /{id}/segments` |
| `knowledge:create` | 知识库创建 | `POST /` |
| `knowledge:update` | 知识库编辑 | `PUT /{id}`、`PUT /{id}/config`、`PUT /{id}/segments/{seg_id}` |
| `knowledge:delete` | 知识库删除 | `DELETE /{id}`、`DELETE /{id}/documents/{doc_id}`、`DELETE /{id}/segments/{seg_id}` |
| `knowledge:upload` | 文档上传 | `POST /{id}/documents`、`POST /{id}/documents/{doc_id}/retry` |
| `knowledge:test` | 检索测试 | `POST /{id}/retrieval-test` |

### Prompt（`/api/v1/prompts`，8 端点 → 5 码）

| 权限码 | 名称 | 端点 |
|-------|------|------|
| `prompt:read` | Prompt查看 | `GET /`、`GET /{id}`、`GET /{id}/versions` |
| `prompt:create` | Prompt创建 | `POST /` |
| `prompt:update` | Prompt编辑 | `PUT /{id}` |
| `prompt:delete` | Prompt删除 | `DELETE /{id}` |
| `prompt:publish` | Prompt发布 | `POST /{id}/publish`、`POST /{id}/rollback` |

### 工具（`/api/v1/tools`，8 端点 → 5 码）

| 权限码 | 名称 | 端点 |
|-------|------|------|
| `tool:read` | 工具查看 | `GET /`、`GET /{id}` |
| `tool:create` | 工具注册 | `POST /` |
| `tool:update` | 工具编辑 | `PUT /{id}`、`POST /{id}/enable`、`POST /{id}/disable` |
| `tool:delete` | 工具删除 | `DELETE /{id}` |
| `tool:execute` | 工具测试 | `POST /{id}/test` |

### 供应商（`/api/v1/providers`，6 端点 → 5 码）

| 权限码 | 名称 | 端点 |
|-------|------|------|
| `provider:read` | 供应商查看 | `GET /`、`GET /{id}` |
| `provider:create` | 供应商创建 | `POST /` |
| `provider:update` | 供应商编辑 | `PUT /{id}` |
| `provider:delete` | 供应商删除 | `DELETE /{id}` |
| `provider:test` | 连接测试 | `POST /{id}/test` |

### 模型（`/api/v1/models`，5 端点 → 4 码）

| 权限码 | 名称 | 端点 |
|-------|------|------|
| `model:read` | 模型查看 | `GET /`、`GET /{id}` |
| `model:create` | 模型添加 | `POST /` |
| `model:update` | 模型编辑 | `PUT /{id}` |
| `model:delete` | 模型删除 | `DELETE /{id}` |

### 用户（`/api/v1/users`，8 端点 → 4 码 + 1 公开）

| 权限码 | 名称 | 端点 |
|-------|------|------|
| `user:read` | 用户查看 | `GET /search`、`GET /`、`GET /{id}`、`GET /{id}/roles` |
| `user:create` | 用户创建 | `POST /` |
| `user:delete` | 用户删除 | `DELETE /{id}` |
| `user:assign-role` | 分配角色 | `PUT /{id}/roles` |
| （无需权限） | 当前用户信息 | `GET /users/me`、`GET /users/me/permissions` |

### 角色（`/api/v1/roles`，7 端点 → 5 码）

| 权限码 | 名称 | 端点 |
|-------|------|------|
| `role:read` | 角色查看 | `GET /search`、`GET /`、`GET /{id}` |
| `role:create` | 角色创建 | `POST /` |
| `role:update` | 角色编辑 | `PUT /{id}` |
| `role:delete` | 角色删除 | `DELETE /{id}` |
| `role:assign-permission` | 分配权限 | `PUT /{id}/permissions` |

### 权限（`/api/v1/permissions`，6 端点 → 4 码）

| 权限码 | 名称 | 端点 |
|-------|------|------|
| `permission:read` | 权限查看 | `GET /search`、`GET /`、`GET /{id}` |
| `permission:create` | 权限创建 | `POST /` |
| `permission:update` | 权限编辑 | `PUT /{id}` |
| `permission:delete` | 权限删除 | `DELETE /{id}` |

## A.2 前端预留（6 条，后端暂无端点）

仅用于菜单/页面显隐，后端一旦实现对应模块即升级为强制校验。

| 权限码 | 名称 | 用途 |
|-------|------|------|
| `analytics:read` | 数据统计查看 | `/analytics` 系列页面 |
| `conversation:read` | 对话日志查看 | `/conversations` 系列页面 |
| `system:apikey` | API密钥管理 | `/system/api-keys` |
| `system:audit` | 审计日志查看 | `/system/audit` |
| `system:alert` | 告警规则管理 | `/system/alerts` |
| `system:settings` | 系统配置 | `/system/settings` |

---

# 附录 B：预置角色模板

| 角色 code | 名称 | 权限 | 说明 |
|----------|------|------|------|
| `super_admin` | 超级管理员 | 不走权限码，`is_superuser=True` 直接放行（角色本身另绑 49 条，仅为展示一致，见附录 D.2） | 逃生通道角色 |
| `admin` | 管理员 | 全部 49 条 | 含系统管理 |
| `operator` | 运营人员 | 全部 `read` + 各模块 `create`/`update`/`upload`/`test`/`execute`/`publish`；**不含任何 `delete`**；不含 `user:*`/`role:*`/`permission:*` 的写操作；不含 `system:*` | 日常业务操作 |
| `viewer` | 只读人员 | 全部 `read` 类（`agent:read`、`model:read`、`provider:read`、`prompt:read`、`knowledge:read`、`tool:read`、`user:read`、`role:read`、`permission:read`、`analytics:read`、`conversation:read`） | 查看与演示 |

演示账号：

| 用户名 | 密码 | 角色 | 用途 |
|-------|------|------|------|
| `admin` | `123456` | `super_admin`（`is_superuser=True`） | 完整能力 |
| `operator1` | `123456` | `operator` | 验证「能改不能删」 |
| `viewer1` | `123456` | `viewer` | 验证「只读」与菜单过滤 |

---

# 附录 C：改动文件清单

**新增**

| 文件 | 内容 |
|------|------|
| `src/core/permissions.py` | 权限集计算、`require_permission` 依赖工厂、超管判定 |
| `app/src/contexts/PermissionContext.tsx` | 前端权限上下文 |
| `app/src/hooks/usePermission.ts` | 前端权限判定 hook |
| `app/src/pages/Forbidden.tsx` | 无权限提示页 |
| `test/test_permissions.py` | 权限判定单元测试 |
| `test/test_auth_coverage.py` | 全部端点无 token 必须被拒的遍历测试 |
| `test/test_guards.py` | 守卫测试：预置角色不可删、在用角色不可删、超管下限（附录 D.4） |

**修改（后端）**

| 文件 | 改动 |
|------|------|
| `src/core/deps.py` | `get_current_user` 返回 `CurrentUser` |
| `src/core/config.py` | 新增 `JWT_SECRET_KEY`、`JWT_EXPIRE_MINUTES` |
| `src/utils/jwt_utils.py` | 从 settings 读密钥与有效期 |
| `src/modules/*/api.py`（9 个模块） | 每个受保护端点挂 `require_permission(...)` |
| `src/modules/user/api.py` | 新增 `GET /users/me/permissions`；`/users/me` 适配 `CurrentUser`；删除用户时校验超管下限（附录 D.4） |
| `src/modules/role/api.py` | 删除角色时校验预置角色保护、在用角色保护（附录 D.4） |
| `src/modules/knowledge/api.py` | 上传端点适配 `CurrentUser` |
| `init_data.py` | `seed_auth()` 改为增量 upsert + 清理旧码 + 4 角色 + 3 演示账号 + 超管保底 |

**修改（前端）**

| 文件 | 改动 |
|------|------|
| `app/src/services/api/client.ts` | 修复 401 业务码跳转；新增 403 处理 |
| `app/src/services/api/system.ts` | 新增 `getMyPermissions()` |
| `app/src/services/auth.ts` / `mock/auth.ts` | 权限接口的 Mock/API 切换（Mock 恒放行） |
| `app/src/App.tsx` | 挂载 `PermissionContext`；路由级权限判断 |
| `app/src/components/AuthGuard.tsx` | 叠加权限判断 |
| `app/src/layouts/DashboardLayout.tsx` | 菜单按权限码过滤 |
| `app/src/pages/system/{Users,Roles,Permissions}.tsx` | 按钮级权限控制 |
| `app/src/pages/{agent,prompt,knowledge,tool}/*.tsx` | 创建/删除按钮权限控制 |
| `app/src/services/mock/data/system.ts` | Mock 权限码表替换为附录 A 的 49 条。**注意**：现有 mock 的 `Id` 是字符串（`'perm-001'`），而后端返回的 `id` 是数字 —— 替换时需一并对齐类型，否则「角色分配权限」页面在切换 Mock/真实后端时会因 id 类型不一致而失效 |

---

# 附录 D：已确认事项

以下四点在需求对齐中已确认，实现时按此执行。

## D.1 种子脚本对用户自建角色的处理 → **只重置预置角色 + 清理悬空绑定**

§2.5.6 第 4 步按角色模板重置 `role_permissions`，**范围限定为 4 个预置角色**（`super_admin` / `admin` / `operator` / `viewer`）：

- 用户自建角色的权限绑定**原样保留**，不因重跑种子而丢失；
- 另加一步：删除所有指向已不存在权限 id 的绑定行（清理悬空记录）。

两点理由：其一，重跑一个幂等脚本不该破坏用户手工配置的角色；其二，悬空清理是**必须做**的 —— SQLite 未启用外键约束（§1.1），旧码删除后其关联行不会自动消失。

> 实现提示：悬空清理用「删除 `role_permissions` 中 `permission_id` 不在 `permissions.id` 集合内的行」一条语句即可，无需枚举。

## D.2 `super_admin` 角色是否绑定全部权限 → **绑定全部 49 条**

`is_superuser=True` 已经完全绕过权限校验，因此绑不绑都不影响**实际能力**。仍选择绑定，理由：角色管理页是给管理员看的，若 `super_admin` 显示「一条权限都没有」，会被误判为配置遗漏。

需要在文档层面讲清楚的是：**这是一处刻意的展示冗余，不是权限来源**。超管的能力始终来自 `is_superuser`，`super_admin` 角色的权限绑定即使被清空，超管依然畅通。

## D.3 `admin` 用户的角色归属 → **改绑 `super_admin` 角色**

`init_data.py` 需将 `admin` 用户的 `user_roles` 绑定从 `admin` 角色改为 `super_admin` 角色。语义自洽：超管用户持有超管角色。

> 注意这与 D.2 的一个区别：即使 `super_admin` 角色绑了 49 条，`admin` 用户的实际能力仍来自 `is_superuser=True`。若日后有人把 `admin` 的 `is_superuser` 关掉，他将退化为一个「拥有全部权限的普通用户」—— 能力上仍近乎超管，但**不再绕过校验**（例如不会绕过未来新增的、权限码之外的检查）。这是预期行为。

## D.4 角色删除守卫与超管下限 → **两项都加**

本期补上两道守卫：

| 守卫 | 规则 | 违反时的响应 |
|------|------|------------|
| 预置角色保护 | `super_admin` / `admin` / `operator` / `viewer` 四个角色不可删除 | `code=403`（或业务码），提示「系统预置角色不可删除」 |
| 在用角色保护 | 仍被用户持有的角色不可删除 | 提示「该角色仍被 N 个用户持有，请先解除绑定」 |
| 超管下限 | 系统必须至少保留一个**启用的**超管 | 禁止把最后一个超管降级或禁用，提示「系统必须保留至少一个启用的超级管理员」 |

**超管下限的判定范围**：统计 `is_superuser=True AND is_active=True` 的用户数。触发校验的操作有三处 —— 修改用户的 `is_superuser`、禁用用户、删除用户（后两者后端目前也没有 `PUT /users/{id}`，但禁用与删除路径存在，需一并覆盖）。

**为什么必须有这道守卫**：`init_data.py` 的保底逻辑（§2.5.3 第 4 条）只在**重跑脚本**时生效，而平台被锁死后未必还有人知道要去跑脚本。守卫把这件事从「事后补救」变成「事前不可能发生」。

---

## 其余既有安全待办（本期均不动，仅登记）

1. **密码策略**：`123456` 这类弱密码无任何校验。
2. **登录失败次数限制**：密码可无限次尝试，无锁定、无验证码降级策略。
3. **`SECRET_KEY` 轮换**：目前是硬编码常量，改配置后旧 token 全部失效，无平滑轮换机制。
4. **用户编辑**：后端无 `PUT /users/{id}`，故无法修改用户邮箱等信息，也无 `user:update` 权限码。

---

## 变更记录

### 2026-12-17 — PROJECT_SPEC_V2

- 新增 RBAC 模块设计（认证补齐 + 授权从零实现），确定接口级权限粒度、每请求查库的权限获取方式、重跑种子的迁移策略。
- 更正 V1 中已过期的完成度表（六个业务模块后端已实现）。
- 更正 V1 的运行形态描述（SQLite + fakeredis）。
- 登记并计划修复既有缺陷：token 失效时前端不跳转登录页。
- 登记 Phase 2 需求：智能助手（本期不设计）。
- **独立审核后的修订**（2026-12-17）：
  - 更正 MinIO 的依赖描述（上传文档端点硬依赖，非可选）。
  - 更正「`selectin` 让权限查询零成本」的错误论证 —— 71 个端点改造后每个请求新增 2 次 SELECT，如实计入代价。
  - 更正「SQLAlchemy 不允许在映射类上挂属性」的错误说法（这是风格选择，不是技术限制）。
  - 补充 SQLite 未启用外键约束这一现状，及由此产生的悬空绑定陷阱。
  - 补充超管权限集的对外契约（接口展开全部权限码 + 前端 `has()` 短路），并新增对应验收项 7b。
  - 补充权限码 → 路由映射表（原先只有菜单映射，验收项 9 无法执行）。
  - 补全种子清理的权限码清单（原先遗漏 `user:update`，现明确为「diff 后删除多余项」的通用规则）。
  - 新增验收项 11（权限变更后无需重新登录即生效）。
- **需求方确认的四项决策**（2026-12-17，详见附录 D）：
  - D.1 种子脚本只重置 4 个预置角色的权限绑定，自建角色的授权保留；另清理悬空绑定。
  - D.2 `super_admin` 角色在后台绑定全部 49 条权限码（展示用途，实际能力来自 `is_superuser`）。
  - D.3 `admin` 用户改绑 `super_admin` 角色。
  - D.4 本期补上三道守卫：预置角色不可删、在用角色不可删、至少保留一个启用超管。新增验收项 12–15。
