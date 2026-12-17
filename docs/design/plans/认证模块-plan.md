# 认证模块（auth + captcha）设计计划书

> 模块路径：`src/modules/auth/`、`src/modules/captcha/`、`src/utils/jwt_utils.py`、`src/core/config.py`（JWT 配置）
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 第 2.5.5 节「认证侧改动」
> 本计划书只做设计，不含实现代码；实现阶段以本文件为唯一依据。

---

## 一、模块边界与职责

认证模块回答「你是谁」。对应 PRD 用例 1.1。

| 职责 | 归属 | 说明 |
|------|------|------|
| 登录（验证码 → 密码校验 → 签发 JWT → 更新 last_login） | `auth` 模块 | 已实现，本期只做接口契约固化 |
| 验证码生成与校验 | `captcha` 模块 | 已实现，本期不动；公开端点 |
| token 签发/校验工具 | `src/utils/jwt_utils.py` | 现状已配置化：密钥与有效期从 `Settings` 读取（原硬编码已移除） |
| token 解析与当前用户注入 | `src/core/deps.py` | 改造后 `get_current_user` 返回 `CurrentUser`（见《RBAC-授权模块-plan.md》§2.3） |
| 权限集计算与 `require_permission` | `src/core/permissions.py` | 不在本模块，见《RBAC-授权模块》计划书 |

**不在本模块范围**：角色/权限分配、权限判定逻辑、用户 CRUD（归属 user/role/permission 模块的领域）。

---

## 二、现有架构（待改造部分标记）

```
POST /api/v1/auth/login   （公开）
  ├─ CaptchaService.verify()          验证码校验（captcha 模块）
  ├─ UserService 查询用户 + bcrypt 校验
  ├─ jwt_utils.encode_jwt(payload)    ←─ 读取 Settings 的 JWT_SECRET_KEY / JWT_EXPIRE_MINUTES
  └─ 更新 last_login
GET  /api/v1/captcha       （公开）
POST /api/v1/captcha       （公开）
```

### 2.1 登录时序（现状，保持不变）

1. 请求体（`LoginRequest`）：`{ username, password, captcha_key, captcha_code }`
2. 校验验证码（fakeredis 中按 `captcha_key` 取值比对，一次性消费）
3. 查用户（`username`）→ `is_active` 校验 → bcrypt 校验
4. 签发 JWT：payload 固定 `sub`（用户 id 字符串）、`username`、`email`；`encode_jwt` 追加 `exp`（= now + `JWT_EXPIRE_MINUTES`）与 `iat`（签发时间）
5. 更新 `last_login`
6. 返回 `{ access_token, token_type: "bearer" }`

**约束**：JWT payload **不加入权限码**（PRD §2.4 选择二：每次请求查库，权限撤销立即生效）。payload 结构**保持不变**，前端与后端解析方式不动。

### 2.2 错误契约（沿用全局契约）

- 所有业务错误走 `BizException(code, message)` → 全局处理器**恒定 HTTP 200**，`code` 在响应体。
- 登录失败：`code=10001` 验证码不存在或已过期、`10002` 用户不存在（或验证码错误）、`10003` 密码错误、`10004` 用户已被禁用（业务码 100xx，遵循全局 100xx 业务错误段，非 401）。`message` 明确区分失败原因。
- **不得**把这些改为真实 HTTP 状态码（PRD §2.3.3 已定：契约不变，由前端 `client.ts` 按业务码分支）。

---

## 三、本期改造点（PRD §2.5.5）

### 3.1 配置化（状态：已在现行代码中落地）

| 配置项 | 类型 | 当前值/默认 | 位置 | 说明 |
|--------|------|------|------|------|
| `JWT_SECRET_KEY` | `str` | 现有常量值（≥ 32 字符） | `Settings`（`src/core/config.py`） | `.env` 可用 `JWT_SECRET_KEY=` 覆盖 |
| `JWT_EXPIRE_MINUTES` | `int` | `30` | `Settings` | 有效期（分钟），替代硬编码 30 |

> 现状核对（与代码一致）：`src/utils/jwt_utils.py` 已改为调用 `get_settings()` 读取密钥与有效期（`encode_jwt` 写入 `exp`/`iat`，`verify_jwt` 用 settings 密钥解码），**无硬编码常量残留**；`encode_jwt(payload)`、`verify_jwt(token)` 签名未变。

- 不新增 refresh token、轮换机制（PRD 非目标 3、安全待办 3 均登记不做）。

### 3.2 `get_current_user` 返回 `CurrentUser`（跨模块契约）

- `src/core/deps.py` 新增 `CurrentUser`（`user: User`、`permission_codes: set[str]`，属性 `is_superuser`、`id`），`get_current_user` 改为返回它。
- 两个调用点（`GET /users/me`、知识库上传）同步适配 `current.user` / `current.id`。
- 具体设计见《RBAC-授权模块-plan.md》§2.3（`CurrentUser`）。

### 3.3 本模块明确不做

- 登录失败次数限制 / 密码策略（PRD「其余既有安全待办」仅登记）。
- OAuth / LDAP / 单点登录。
- token 刷新。
- `/users/me/permissions` 端点（归属 user 模块，见《用户管理模块》计划书）。

---

## 四、接口清单（本期该模块唯一接口）

| 方法 | 路径 | 认证 | 权限码 | 说明 |
|------|------|------|--------|------|
| POST | `/api/v1/auth/login` | 公开 | 无 | 登录；请求/响应契约不变 |

`captcha` 模块两个端点（`GET/POST /api/v1/captcha`）为公开端点，**不加任何权限校验**。

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 本模块涉及 |
|---|--------|-----------|
| 10 | 公开端点无需 token | `/auth/login`、`/captcha` 保持公开 |
| 8 | token 过期后前端跳登录 | 依赖本模块签发 `exp` 正确 + 前端 `client.ts` 按业务码 401 分支 |

---

## 六、风险与注意事项

1. `JWT_SECRET_KEY` 默认值必须与历史常量逐字符一致（含长度 ≥ 32），否则存量 token 失效。
2. `get_current_user` 改为 `CurrentUser` 是**破坏性改动**，全项目直接调用点以代码检索为准（当前 2 处：`/users/me`、知识库上传），实现前先 grep 确认无遗漏点。
3. 历史失败用例 `test/test_jwt.py::test_my_token`（过期 token 字面量，改动前即存在）**不试图修复**；以运行 `pytest` 的实际结果为准。

---

## 七、与其他计划书的关系

- 《RBAC-授权模块-plan.md》定义了 `CurrentUser`、`require_permission`、权限码表——认证侧只负责「签发的 token → `get_current_user` 能解析成 `CurrentUser`」。
- 《RBAC-种子数据-plan.md》负责 `admin`/`operator1`/`viewer1` 三个演示账号的创建与登录可用性（密码 bcrypt 由本模块的 `password_utils` 处理）。
- 前端认证对接（`client.ts` 401/403 分支）归属《前端权限控制-plan.md》。
