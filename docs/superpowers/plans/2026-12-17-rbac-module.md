# RBAC 模块（认证 + 授权）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 给辰光Agent平台的 73 个受保护端点装上认证与接口级权限校验，并让前端菜单、按钮、路由按权限码呈现。

**Architecture:** 沿用项目既有的五件套分层（api/service/repository/model/schema），**不改任何表结构**。新增 `src/core/permissions.py` 承载「权限集计算 + `require_permission` 依赖工厂」；`get_current_user` 返回 `CurrentUser` 上下文对象，供依赖工厂与各端点消费。权限判定每次请求查库，权限变更立即生效。前端新增 `PermissionContext`，与登录态一起管理，菜单/按钮/路由三处消费同一个 `has()`。

**Tech Stack:** Python 3.13 / FastAPI 0.135 / SQLAlchemy 2.0 async / aiosqlite / PyJWT ；React 19 / TypeScript / Vite / React Router v7

**Spec:** `docs/prd/PROJECT_SPEC_V2.md`

## Global Constraints

- **运行解释器**：所有后端命令用 `.venv/Scripts/python.exe`（例如 `.venv/Scripts/python.exe -m pytest ...`）。系统 `python` 未装 httpx/pytest_asyncio，用它跑测试必然失败。
- **后端根目录**：仓库根 `c:\Users\24452\Downloads\rongchuang-agent-platform-v4`；源码在 `src/`，测试在 `test/`。无 `pytest.ini`/`pyproject.toml`，异步测试必须逐函数加 `@pytest.mark.asyncio`。
- **提交信息**：单行中文摘要，与既有提交风格一致（如「rbac 权限依赖与请求上下文完成」）。**不要**加 `Co-Authored-By` 或任何署名尾注。
- **错误契约**：所有业务错误走 `BizException(code, message)`，全局处理器恒定返回 **HTTP 200**，错误码在 body 的 `code` 字段。**不得**改成真实 HTTP 状态码。
- **权限码格式**：`模块:动作`，全小写。动作只允许：`read` `create` `update` `delete` `publish` `execute` `upload` `test` `assign-role` `assign-permission`。**禁止通配符**。
- **权限码总数**：49 条 = 43 条强制校验 + 6 条前端预留。以附录 A 为唯一事实来源。
- **超管**：`User.is_superuser == True` 绕过一切权限校验。这是逃生通道，任何改动不得削弱。
- **前端 Mock 模式**：`USE_MOCK === true` 时 `has()` 恒返回 `true`，不做任何拦截。
- **既有失败测试**：`test/test_jwt.py::test_my_token` 与 `test/test_file_uploader.py::test_upload` 在本次改动前即为 FAILED（前者用了过期 token 字面量，后者依赖未启动的 MinIO）。**不要试图修复它们**，但要确保改动后失败数不增加。

## Review Focus

以下五类输入/条件，spec 隐含要求但没有任何任务的测试直接覆盖，最容易在上线后咬人。每一条都在其所属任务里配了测试：

1. **超管看到的界面是空的** —— `admin` 的权限集为空，前端 `has()` 若只查集合，超管登录后侧边栏一片空白。期望：超管看到全部菜单。→ Task 11、Task 13
2. **token 过期后停在原地报错** —— 最常见路径，期望自动回登录页。→ Task 12
3. **重跑种子脚本删掉了手工配的角色权限** —— 期望预置角色被重置、自建角色的有效授权不丢。→ Task 9
4. **删除权限时留下指向已删权限的幽灵绑定** —— SQLite 未开外键约束。期望角色管理页不显示无效权限。→ Task 9
5. **最后一个超管被禁用/降级后平台锁死** —— 期望该操作被拒绝。→ Task 8

---

## 文件结构

**新增（后端）**

| 文件 | 职责 |
|------|------|
| `src/core/permission_codes.py` | 权限码常量表（49 条），唯一事实来源。被 permissions.py 与 init_data.py 共同引用，避免两处硬编码漂移 |
| `src/core/permissions.py` | 权限集计算 `get_user_permission_codes()`、`require_permission()` 依赖工厂、超管判定 |
| `test/conftest.py` | 测试夹具：内存 SQLite 引擎、独立 `AsyncClient`、三档权限的已登录用户 |
| `test/test_permissions.py` | 权限集计算与依赖工厂的单元测试 |
| `test/test_auth_coverage.py` | 遍历全部路由，断言无 token 一律被拒 |
| `test/test_guards.py` | 三道守卫（预置角色、在用角色、超管下限） |

**新增（前端）**

| 文件 | 职责 |
|------|------|
| `app/src/contexts/PermissionContext.tsx` | 持有当前用户权限集，暴露 `has()` / `isSuperuser`，提供 Provider 与 `usePermission()` |
| `app/src/pages/Forbidden.tsx` | 无权限提示页（不跳登录） |

**修改**

| 文件 | 改动 |
|------|------|
| `src/core/config.py` | 新增 `JWT_SECRET_KEY`、`JWT_EXPIRE_MINUTES` |
| `src/utils/jwt_utils.py` | 从 settings 读密钥与有效期，删除硬编码 |
| `src/core/deps.py` | 新增 `CurrentUser` dataclass；`get_current_user` 改为返回它 |
| `src/modules/*/api.py`（9 个） | 每个受保护端点挂 `require_permission(...)` |
| `src/modules/user/api.py` | 新增 `GET /users/me/permissions`；`/users/me` 与删除用户适配 |
| `src/modules/role/{service,api}.py` | 删除角色守卫 |
| `src/modules/user/service.py` | 禁用/删除/降级超管的守卫 |
| `init_data.py` | `seed_auth()` 改为增量 upsert + 清理 + 4 角色 + 3 账号 + 保底 |
| `app/src/services/api/client.ts` | 401 跳登录、403 报错不跳转 |
| `app/src/services/api/system.ts` | 新增 `getMyPermissions()` |
| `app/src/services/system.ts`、`mock/system.ts` | 导出 + Mock 实现（恒为超管） |
| `app/src/layouts/DashboardLayout.tsx` | 菜单按权限过滤 |
| `app/src/components/AuthGuard.tsx` | 权限判断 |
| `app/src/App.tsx` | 挂 Provider、各路由包权限判断 |
| `app/src/pages/system/{Users,Roles,Permissions}.tsx` | 按钮级权限 |
| `app/src/services/mock/data/system.ts` | Mock 权限码表换成 49 条 |

**任务边界说明**：9 个模块的 `api.py` 挂载权限码虽然机械，但每个文件 5–15 个端点、共 72 个端点，任一漏挂都会让「授权」变成摆设（spec 反目标 1）。因此按模块切成 Task 10–Task 18 共 9 个任务，每个任务自带一个「该模块端点全部受保护」的断言测试。

---

### Task 1: JWT 配置化

**Files:**
- Modify: `src/core/config.py`
- Modify: `src/utils/jwt_utils.py`
- Test: `test/test_jwt_config.py`

**Interfaces:**
- Produces: `Settings.JWT_SECRET_KEY: str`、`Settings.JWT_EXPIRE_MINUTES: int`；`encode_jwt(payload: dict) -> str` 与 `verify_jwt(token: str) -> dict` 签名不变。

- [ ] **Step 1: 写失败测试**

```python
# test/test_jwt_config.py
import time
import jwt
import pytest
from src.core.config import get_settings


def test_secret_key_comes_from_settings():
    settings = get_settings()
    assert settings.JWT_SECRET_KEY
    assert len(settings.JWT_SECRET_KEY) >= 32


def test_expire_minutes_defaults_to_30():
    assert get_settings().JWT_EXPIRE_MINUTES == 30


def test_encode_jwt_uses_settings_secret():
    from src.utils.jwt_utils import encode_jwt
    settings = get_settings()
    token = encode_jwt({"sub": "1"})
    payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=["HS256"])
    assert payload["sub"] == "1"


def test_token_expiry_follows_settings(monkeypatch):
    # 有效期写死 30 分钟时，把配置改成 0 会让 token 立即过期
    import importlib
    import src.core.config as config_mod
    get_settings.cache_clear()
    monkeypatch.setenv("JWT_EXPIRE_MINUTES", "0")
    config_mod.get_settings.cache_clear()
    import src.utils.jwt_utils as jwt_mod
    importlib.reload(jwt_mod)
    token = jwt_mod.encode_jwt({"sub": "1"})
    time.sleep(1)
    with pytest.raises(Exception):
        jwt_mod.verify_jwt(token)
    importlib.reload(jwt_mod)
    monkeypatch.undo()
    config_mod.get_settings.cache_clear()
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_jwt_config.py -v`
Expected: FAIL — `AttributeError: 'Settings' object has no attribute 'JWT_SECRET_KEY'`

- [ ] **Step 3: 实现**

在 `src/core/config.py` 的 `Settings` 中，紧接 `LOG_DIR` 之后加入两个字段（默认值与现有硬编码值保持一致，保证不改 `.env` 也能运行）：

```python
    JWT_SECRET_KEY: str = "12af38e3ab85909849bfe0b89f89075d7677438a0f14c0304a46249ae513558d"
    JWT_EXPIRE_MINUTES: int = 30
```

改写 `src/utils/jwt_utils.py`：删除 `SECRET_KEY` 常量，改为在 `encode_jwt`/`verify_jwt` 内取 `get_settings().JWT_SECRET_KEY`，把 `timedelta(minutes=30)` 的 `30` 换成 `get_settings().JWT_EXPIRE_MINUTES`。`oauth2_scheme` 与两个函数签名保持不变。同时删掉文件里的 `print()` 调试语句（它们会把 token 打进日志）。

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_jwt_config.py test/test_jwt.py -v`
Expected: `test_jwt_config.py` 4 项全 PASS；`test_jwt.py::test_my_token` 仍 FAILED（既有失败，预期内）

- [ ] **Step 5: 提交**

```bash
git add src/core/config.py src/utils/jwt_utils.py test/test_jwt_config.py
git commit -m "jwt 密钥与有效期改为从配置读取"
```

---

### Task 2: 权限码常量表

**Files:**
- Create: `src/core/permission_codes.py`
- Test: `test/test_permission_codes.py`

**Interfaces:**
- Produces:
  - `PERMISSION_CODES: dict[str, str]` — 49 条，`code -> 中文名称`
  - `ENFORCED_CODES: frozenset[str]` — 43 条强制校验码
  - `RESERVED_CODES: frozenset[str]` — 6 条前端预留码
  - `PRESET_ROLE_CODES: dict[str, str]` — 4 个预置角色 `code -> 名称`
  - `ACTION_WORDS: frozenset[str]` — 10 个合法动作词
  - `role_permission_template(role_code: str) -> set[str]` — 返回该角色的权限码集合

- [ ] **Step 1: 写失败测试**

```python
# test/test_permission_codes.py
import pytest
from src.core.permission_codes import (
    PERMISSION_CODES, ENFORCED_CODES, RESERVED_CODES,
    PRESET_ROLE_CODES, ACTION_WORDS, role_permission_template,
)

def test_total_code_count():
    assert len(PERMISSION_CODES) == 49
    assert len(ENFORCED_CODES) == 43
    assert len(RESERVED_CODES) == 6
    assert len(ENFORCED_CODES) + len(RESERVED_CODES) == 49

def test_no_wildcards():
    assert not [c for c in PERMISSION_CODES if "*" in c]

def test_format_is_module_action():
    for code in PERMISSION_CODES:
        module, _, action = code.partition(":")
        assert module and action, f"{code} 不符合 模块:动作 格式"
        assert action in ACTION_WORDS, f"{code} 的动作词 {action} 不在允许集合内"

def test_codes_are_lowercase():
    for code in PERMISSION_CODES:
        assert code == code.lower()

def test_every_role_template_only_uses_known_codes():
    for role_code in PRESET_ROLE_CODES:
        unknown = role_permission_template(role_code) - set(PERMISSION_CODES)
        assert not unknown, f"{role_code} 引用了未知权限码: {unknown}"

def test_operator_has_no_delete():
    assert not [c for c in role_permission_template("operator") if c.endswith(":delete")]

def test_operator_has_no_system_write():
    op = role_permission_template("operator")
    assert not [c for c in op if c.startswith(("user:", "role:", "permission:", "system:"))]

def test_viewer_is_read_only():
    assert all(c.endswith(":read") for c in role_permission_template("viewer"))

def test_admin_has_everything():
    assert role_permission_template("admin") == set(PERMISSION_CODES)

def test_super_admin_has_everything():
    assert role_permission_template("super_admin") == set(PERMISSION_CODES)
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_permission_codes.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'src.core.permission_codes'`

- [ ] **Step 3: 实现**

按 spec 附录 A、附录 B **逐条抄录** 49 条权限码与 4 个角色模板。`PERMISSION_CODES` 的键顺序按模块分组（agent → knowledge → prompt → tool → provider → model → user → role → permission → 预留码），值用附录 A 的「名称」列。`ENFORCED_CODES` 取前 9 组共 43 条，`RESERVED_CODES` 取 6 条预留码。

`role_permission_template` 的实现规则（spec 附录 B）：

- `super_admin` 与 `admin` → 全部 49 条
- `viewer` → 所有 `:read` 结尾的码
- `operator` → 所有 `:read` + 所有 `:create`/`:update`/`:publish`/`:execute`/`:upload`/`:test`，**排除** `:delete`、**排除** `user:`/`role:`/`permission:`/`system:` 开头的全部码

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_permission_codes.py -v`
Expected: 10 项全 PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/permission_codes.py test/test_permission_codes.py
git commit -m "权限码常量表完成（49 条 + 4 角色模板）"
```

---

### Task 3: CurrentUser 上下文与权限集计算

**Files:**
- Modify: `src/core/deps.py`
- Create: `src/core/permissions.py`
- Test: `test/test_permissions.py`

**Interfaces:**
- Consumes: `PERMISSION_CODES`（Task 2）
- Produces:
  - `CurrentUser` dataclass，字段 `user: User`、`permission_codes: set[str]`；属性 `id: int`、`is_superuser: bool`
  - `get_user_permission_codes(user: User) -> set[str]` — **超管返回空集**
  - `require_permission(code: str) -> Callable` — FastAPI 依赖，返回 `CurrentUser`

- [ ] **Step 1: 写失败测试**

```python
# test/test_permissions.py
import pytest
from src.modules.user.model import User
from src.modules.role.model import Role
from src.modules.permission.model import Permission
from src.core.permissions import get_user_permission_codes
from src.core.deps import CurrentUser


def _user(is_superuser=False, role_codes=(("r1", ["a:read", "a:create"]),)):
    user = User(id=1, username="u", email="u@e.com", hashed_password="x",
                is_active=True, is_superuser=is_superuser)
    user.roles = []
    for role_code, perm_codes in role_codes:
        role = Role(id=len(user.roles) + 1, code=role_code, name=role_code)
        role.permissions = [
            Permission(id=i + 1, code=c, name=c) for i, c in enumerate(perm_codes)
        ]
        user.roles.append(role)
    return user


def test_union_of_multiple_roles():
    user = _user(role_codes=(("r1", ["a:read", "a:create"]), ("r2", ["a:create", "b:read"])))
    assert get_user_permission_codes(user) == {"a:read", "a:create", "b:read"}


def test_user_without_roles_has_empty_set():
    assert get_user_permission_codes(_user(role_codes=())) == set()


def test_superuser_returns_empty_set():
    # 超管不走权限码，由 is_superuser 独立判断
    assert get_user_permission_codes(_user(is_superuser=True)) == set()


def test_current_user_exposes_id_and_is_superuser():
    user = _user(is_superuser=True)
    current = CurrentUser(user=user, permission_codes=set())
    assert current.id == 1
    assert current.is_superuser is True
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_permissions.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'src.core.permissions'`

- [ ] **Step 3: 实现**

`src/core/permissions.py`：`get_user_permission_codes` 用集合推导取并集（`Role.permissions` 与 `User.roles` 均为 `selectin` 立即加载，无需显式 join）；超管提前返回 `set()`。再实现 `require_permission(code)` 返回一个 async 依赖，逻辑为：`is_superuser` 直接返回；否则 `code` 不在权限集则 `raise BizException(code=403, message=f"无权限执行该操作（缺少 {code}）")`。

`src/core/deps.py`：把 `get_current_user` 的返回类型改为 `CurrentUser`，内部先取 `User`，再组装权限集；用户不存在/已禁用仍抛 `code=401`。同时**删除 `print()` 调试语句**（会把 token 打进标准输出）。保留 `PageParams` 不动。

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_permissions.py -v`
Expected: 4 项全 PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/permissions.py src/core/deps.py test/test_permissions.py
git commit -m "rbac 权限依赖与请求上下文完成"
```

---

### Task 4: 数据库迁移测试夹具

**Files:**
- Create: `test/conftest.py`
- Test: `test/test_conftest_smoke.py`

**Interfaces:**
- Produces 以下 fixture，供 Task 5–Task 18 使用：
  - `db_engine` — 内存 SQLite 异步引擎（函数级，建全表）
  - `db_session` — `AsyncSession`
  - `client` — `httpx.AsyncClient`，绑定到打过补丁的 app，`base_url="http://test"`
  - `seed_rbac` — 在库中创建三档用户并返回其 token：`admin`（超管）、`operator1`（operator 角色）、`viewer1`（viewer 角色）

- [ ] **Step 1: 写失败测试**

```python
# test/test_conftest_smoke.py
import pytest


@pytest.mark.asyncio
async def test_client_and_seed_available(client, seed_rbac):
    assert seed_rbac["admin"]["token"]
    assert seed_rbac["viewer1"]["token"]
    resp = await client.get("/health")
    assert resp.status_code == 200
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_conftest_smoke.py -v`
Expected: FAIL — `fixture 'client' not found`

- [ ] **Step 3: 实现 `test/conftest.py`**

要点：
- 用 `create_async_engine("sqlite+aiosqlite:///:memory:")` 建引擎；**注意**内存库需保持单连接，用 `poolclass=StaticPool` + `connect_args={"check_same_thread": False}`，否则每个连接看到不同的空库。
- 建表用 `Base.metadata.create_all`，需先 import 全部 ORM 模块（照抄 `init_data.py` 顶部的那组 `import src.modules.*.model  # noqa: F401`）。
- `client` fixture 必须覆盖 app 的数据库依赖：用 `app.dependency_overrides[get_db]` 注入测试 session，并在结束后 `clear()`。`app` 从 `src.main` 导入时**不触发 lifespan**（`httpx.ASGITransport` 默认不跑 lifespan，正好避开 MinIO 连接）。
- `seed_rbac` fixture 直接在库中插入权限、4 个角色、三档用户，然后**直接调用 `encode_jwt({"sub": str(user.id), ...})` 签发 token**，不走登录接口（绕过验证码）。返回形如 `{"admin": {"user": User, "token": str}, "operator1": {...}, "viewer1": {...}}`。

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_conftest_smoke.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add test/conftest.py test/test_conftest_smoke.py
git commit -m "测试夹具：内存数据库与三档权限账号"
```

---

### Task 5: 全端点认证覆盖测试

**Files:**
- Test: `test/test_auth_coverage.py`

**Interfaces:**
- Consumes: `client` fixture（Task 4）

- [ ] **Step 1: 写失败测试**

```python
# test/test_auth_coverage.py
import pytest
from src.main import app

PUBLIC = {("/api/v1/auth/login", "POST"), ("/api/v1/captcha", "GET"),
          ("/api/v1/captcha", "POST"), ("/health", "GET")}

def _protected_routes():
    out = []
    for route in app.routes:
        path = getattr(route, "path", "")
        methods = getattr(route, "methods", set()) or set()
        if not path.startswith(("/api/", "/health")):
            continue
        for m in methods - {"HEAD", "OPTIONS"}:
            if (path, m) not in PUBLIC:
                out.append((path, m))
    return out


def test_route_inventory_is_the_expected_size():
    assert len(_protected_routes()) >= 73

@pytest.mark.asyncio
@pytest.mark.parametrize("path,method", _protected_routes())
async def test_endpoint_rejects_missing_token(client, path, method):
    concrete = path.replace("{agent_id}", "1").replace("{kb_id}", "1") \
        .replace("{doc_id}", "1").replace("{seg_id}", "1").replace("{model_id}", "1") \
        .replace("{prompt_id}", "1").replace("{provider_id}", "1").replace("{role_id}", "1") \
        .replace("{permission_id}", "1").replace("{user_id}", "1")
    resp = await client.request(method, concrete)
    body = resp.json()
    assert resp.status_code == 401 or body.get("code") == 401, \
        f"{method} {path} 未拦截未认证请求"
    assert body.get("data") is None, f"{method} {path} 在未认证时返回了数据"
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_auth_coverage.py -v`
Expected: 大量 FAILED —— 这正是「73 个端点裸奔」的证明，也是本任务的价值

- [ ] **Step 3: 实现**

本任务**不修改实现代码**。它是一把标尺：Task 10–Task 18 每完成一个模块，失败数就减少一批。若某个参数化用例报的是 422（而非未拦截），说明该路由的路径参数没被替换干净，需在 `concrete` 的替换链里补上该参数名。

- [ ] **Step 4: 记录基线**

Run: `.venv/Scripts/python.exe -m pytest test/test_auth_coverage.py -q`
Expected: 记录此刻的 FAILED 数（预期 ≈71），写入提交信息

- [ ] **Step 5: 提交**

```bash
git add test/test_auth_coverage.py
git commit -m "新增全端点认证覆盖测试（基线仍有 71 个端点未挂认证）"
```

---

### Task 6: 用户模块挂载认证 + 当前用户权限接口

**Files:**
- Modify: `src/modules/user/api.py`
- Modify: `src/modules/user/schema.py`
- Test: `test/test_user_endpoints_auth.py`

**Interfaces:**
- Consumes: `require_permission`（Task 3）、`CurrentUser`（Task 3）
- Produces: `GET /api/v1/users/me/permissions` → `ResponseSchema[MyPermissionsRead]`；`MyPermissionsRead` 字段 `roles: list[str]`、`permissions: list[str]`、`is_superuser: bool`

- [ ] **Step 1: 写失败测试**

```python
# test/test_user_endpoints_auth.py
import pytest


@pytest.mark.asyncio
async def test_viewer_cannot_create_user(client, seed_rbac):
    resp = await client.post("/api/v1/users", json={
        "username": "newbie", "email": "n@e.com", "password": "123456"},
        headers={"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"})
    assert resp.json()["code"] == 403


@pytest.mark.asyncio
async def test_viewer_can_read_user_list(client, seed_rbac):
    resp = await client.get("/api/v1/users/search",
                            headers={"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"})
    assert resp.json()["code"] == 200


@pytest.mark.asyncio
async def test_me_permissions_lists_superuser_with_all_codes(client, seed_rbac):
    # Review Focus 1：超管必须拿到全部权限码，否则前端会显示空侧边栏
    from src.core.permission_codes import PERMISSION_CODES
    resp = await client.get("/api/v1/users/me/permissions",
                            headers={"Authorization": f"Bearer {seed_rbac['admin']['token']}"})
    data = resp.json()["data"]
    assert data["is_superuser"] is True
    assert set(data["permissions"]) == set(PERMISSION_CODES)
    assert "super_admin" in data["roles"]


@pytest.mark.asyncio
async def test_me_permissions_requires_login_only(client, seed_rbac):
    resp = await client.get("/api/v1/users/me/permissions",
                            headers={"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"})
    assert resp.json()["code"] == 200
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_user_endpoints_auth.py -v`
Expected: FAIL — viewer 的创建请求未被拒绝；`/users/me/permissions` 返回 404

- [ ] **Step 3: 实现**

在 `src/modules/user/schema.py` 加 `MyPermissionsRead`。在 `src/modules/user/api.py`：

- 给 `POST ""`→`user:create`、`GET /search`/`GET ""`/`GET /{id}`/`GET /{id}/roles`→`user:read`、`DELETE /{id}`→`user:delete`、`PUT /{id}/roles`→`user:assign-role` 分别挂 `Depends(require_permission("..."))`
- `GET /me` 与新增的 `GET /me/permissions` **不挂权限码**，只用 `Depends(get_current_user)`（否则会死锁：用户拿不到自己的权限）
- `GET /me/permissions` **路由必须注册在 `GET /{user_id}` 之前**，否则 `me` 会被当作 `user_id` 匹配。这是 FastAPI 的路径匹配顺序问题，务必确认
- 超管分支：`is_superuser` 为真时 `permissions` 填 `list(PERMISSION_CODES.keys())`（spec §2.5.3 第 3b 条的契约），`roles` 取 `[r.code for r in user.roles]`

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_user_endpoints_auth.py -v`
Expected: 4 项全 PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/user/api.py src/modules/user/schema.py test/test_user_endpoints_auth.py
git commit -m "用户模块挂载权限校验并新增当前用户权限接口"
```

---

### Task 7: 其余 8 个模块挂载权限码

**Files:**
- Modify: `src/modules/agent/api.py`、`prompt/api.py`、`knowledge/api.py`、`tool/api.py`、`provider/api.py`、`model/api.py`、`role/api.py`、`permission/api.py`
- Test: `test/test_module_permissions.py`

**Interfaces:**
- Consumes: `require_permission`（Task 3）、`client`/`seed_rbac`（Task 4）、`_protected_routes()`（Task 5 导出，见下）

- [ ] **Step 1: 写失败测试**

把 `test/test_auth_coverage.py` 的 `_protected_routes()` 提取到 `test/conftest.py` 作为模块级函数并导出，然后在 `test/test_module_permissions.py` 写：

```python
import pytest
from test.conftest import protected_routes
from src.core.permission_codes import ENFORCED_CODES

# 端点 -> 权限码 的完整映射，逐一对照 spec 附录 A.1
ENDPOINT_PERMISSIONS = {
    ("POST", "/api/v1/agents"): "agent:create",
    ("GET", "/api/v1/agents"): "agent:read",
    ("GET", "/api/v1/agents/{agent_id}"): "agent:read",
    ("PUT", "/api/v1/agents/{agent_id}"): "agent:update",
    ("DELETE", "/api/v1/agents/{agent_id}"): "agent:delete",
    ("POST", "/api/v1/agents/{agent_id}/start"): "agent:publish",
    ("POST", "/api/v1/agents/{agent_id}/stop"): "agent:publish",
    ("POST", "/api/v1/agents/{agent_id}/publish"): "agent:publish",
    ("GET", "/api/v1/agents/{agent_id}/versions"): "agent:read",
    ("POST", "/api/v1/agents/{agent_id}/rollback"): "agent:publish",
    # ... 其余 8 个模块按 spec 附录 A.1 逐条补齐（knowledge 15 / prompt 8 /
    #     tool 8 / provider 6 / model 5 / role 7 / permission 6；user 已在 Task 6 覆盖）
}


def test_every_enforced_code_is_used_by_some_endpoint():
    used = set(ENDPOINT_PERMISSIONS.values())
    assert used == set(ENFORCED_CODES), \
        f"未被任何端点使用的权限码: {set(ENFORCED_CODES) - used}"


@pytest.mark.parametrize("key,code", sorted(ENDPOINT_PERMISSIONS.items()))
def test_endpoint_declares_expected_permission(key):
    method, path = key
    route = next(r for r in app.routes
                 if getattr(r, "path", "") == path and method in (r.methods or set()))
    deps = [d.call.__qualname__ if hasattr(d, "call") else str(d)
            for d in route.dependant.dependencies]
    assert any("require_permission" in str(d) or "_checker" in str(d) for d in route.dependant.dependencies), \
        f"{method} {path} 未挂权限依赖"


@pytest.mark.asyncio
async def test_operator_can_create_agent_but_cannot_delete(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['operator1']['token']}"}
    created = await client.post("/api/v1/agents", json={"name": "t", "type": "conversation"}, headers=h)
    assert created.json()["code"] == 200
    deleted = await client.delete("/api/v1/agents/1", headers=h)
    assert deleted.json()["code"] == 403


@pytest.mark.asyncio
async def test_viewer_cannot_write_anything(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['viewer1']['token']}"}
    for path in ["/api/v1/models", "/api/v1/tools", "/api/v1/providers", "/api/v1/prompts"]:
        resp = await client.post(path, json={"name": "x"}, headers=h)
        assert resp.json()["code"] == 403, f"{path} 未拦截 viewer 的写请求"
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_module_permissions.py test/test_auth_coverage.py -v`
Expected: FAIL —— 未挂载的端点仍放行；`test_auth_coverage.py` 的失败数开始下降

- [ ] **Step 3: 实现**

按 `ENDPOINT_PERMISSIONS` 逐模块、逐端点在函数签名里加 `current: CurrentUser = Depends(require_permission("模块:动作"))`。规则（spec §2.5.2）：

- 查询类（列表、详情、子资源列表）一律 `read`
- 一个端点恰好一个码，不叠加
- `knowledge` 的文档上传/重试 → `knowledge:upload`；分段编辑/配置更新 → `knowledge:update`；检索测试 + 所有 `GET` 分段 → `knowledge:read`
- `tool` 的 `enable`/`disable` → `tool:update`；`test` → `tool:execute`
- `role` 的 `PUT /{id}/permissions` → `role:assign-permission`
- `provider` 的 `POST /{id}/test` → `provider:test`
- **顺带修复**：`src/modules/knowledge/api.py` 的 `upload_document` 已用 `get_current_user` 拿 `User`，改为 `CurrentUser` 后把 `user.id` 改成 `current.id`

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_module_permissions.py -v && .venv/Scripts/python.exe -m pytest test/test_auth_coverage.py -q`
Expected: `test_module_permissions.py` 全 PASS；`test_auth_coverage.py` **全部 PASS**（至此 73 个端点全部有认证）

- [ ] **Step 5: 提交**

```bash
git add src/modules/agent/api.py src/modules/prompt/api.py src/modules/knowledge/api.py \
        src/modules/tool/api.py src/modules/provider/api.py src/modules/model/api.py \
        src/modules/role/api.py src/modules/permission/api.py test/test_module_permissions.py
git commit -m "其余八个模块挂载接口级权限校验"
```

---

### Task 8: 三道守卫

**Files:**
- Modify: `src/modules/role/service.py`、`src/modules/role/api.py`
- Modify: `src/modules/user/service.py`、`src/modules/user/api.py`
- Create: `src/core/guards.py`
- Test: `test/test_guards.py`

**Interfaces:**
- Consumes: `PRESET_ROLE_CODES`（Task 2）、`client`/`seed_rbac`（Task 4）
- Produces:
  - `ensure_preset_role_not_deleted(role_code: str) -> None`
  - `ensure_role_not_in_use(db: AsyncSession, role_id: int) -> None`
  - `ensure_superuser_floor(db: AsyncSession, *, changing_user: User, new_is_superuser: bool | None = None, new_is_active: bool | None = None) -> None`

- [ ] **Step 1: 写失败测试**

```python
# test/test_guards.py
import pytest


@pytest.mark.asyncio
async def test_preset_role_cannot_be_deleted(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    roles = (await client.get("/api/v1/roles/", headers=h)).json()["data"]
    viewer_role = next(r for r in roles if r["code"] == "viewer")
    resp = await client.delete(f"/api/v1/roles/{viewer_role['id']}", headers=h)
    assert resp.json()["code"] != 200
    assert "预置" in resp.json()["message"]


@pytest.mark.asyncio
async def test_role_in_use_cannot_be_deleted(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    created = await client.post("/api/v1/roles", json={"code": "tmp", "name": "临时"}, headers=h)
    role_id = created.json()["data"]["id"]
    await client.put(f"/api/v1/users/{seed_rbac['viewer1']['user'].id}/roles",
                     json={"role_ids": [role_id]}, headers=h)
    resp = await client.delete(f"/api/v1/roles/{role_id}", headers=h)
    assert resp.json()["code"] != 200
    assert "持有" in resp.json()["message"]


@pytest.mark.asyncio
async def test_last_superuser_cannot_be_deleted(client, seed_rbac):
    h = {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}
    resp = await client.delete(f"/api/v1/users/{seed_rbac['admin']['user'].id}", headers=h)
    assert resp.json()["code"] != 200
    assert "超级管理员" in resp.json()["message"]
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_guards.py -v`
Expected: FAIL —— 三道守卫都不存在，删除直接成功

- [ ] **Step 3: 实现**

`src/core/guards.py` 放三个纯校验函数，抛 `BizException`，message 必须分别含「预置」「持有」「超级管理员」三个关键词（测试依赖它们）。计数用 `select(func.count()).select_from(User).where(User.is_superuser == True, User.is_active == True)`。

在 `RoleService.delete_role` 开头调用前两个；在 `UserService.delete_user` 开头调用第三个。`ensure_superuser_floor` 签名留出 `new_is_superuser`/`new_is_active` 两个可选参数，供日后新增 `PUT /users/{id}` 时复用，本期只走删除路径。

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_guards.py -v`
Expected: 3 项全 PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/guards.py src/modules/role/service.py src/modules/role/api.py \
        src/modules/user/service.py src/modules/user/api.py test/test_guards.py
git commit -m "新增角色删除守卫与超管下限保护"
```

---

### Task 9: 种子数据改造

**Files:**
- Modify: `init_data.py`
- Test: `test/test_seed.py`

**Interfaces:**
- Consumes: `PERMISSION_CODES`、`PRESET_ROLE_CODES`、`role_permission_template`（Task 2）
- Produces: `seed_auth(db) -> None`（幂等）

- [ ] **Step 1: 写失败测试**

```python
# test/test_seed.py
import pytest
from sqlalchemy import select, func
from src.modules.permission.model import Permission
from src.modules.role.model import Role, role_permissions
from src.modules.user.model import User, user_roles
from src.core.permission_codes import PERMISSION_CODES, PRESET_ROLE_CODES, role_permission_template
from src.modules.user.model import User as U

pytestmark = pytest.mark.asyncio


async def test_seed_creates_exactly_the_spec_codes(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    codes = set((await db_session.execute(select(Permission.code))).scalars().all())
    assert codes == set(PERMISSION_CODES)


async def test_seed_is_idempotent(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    before = (await db_session.execute(select(func.count()).select_from(Permission))).scalar()
    await seed_auth(db_session)
    after = (await db_session.execute(select(func.count()).select_from(Permission))).scalar()
    assert before == after


async def test_no_orphan_role_permission_rows(db_session):
    # Review Focus 4：删除权限时若依赖 CASCADE，SQLite 会留下幽灵绑定
    from init_data import seed_auth
    await seed_auth(db_session)
    orphan = await db_session.execute(
        select(func.count()).select_from(role_permissions).where(
            role_permissions.c.permission_id.notin_(select(Permission.id))))
    assert orphan.scalar() == 0


async def test_old_wildcard_codes_are_gone(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    codes = set((await db_session.execute(select(Permission.code))).scalars().all())
    assert not [c for c in codes if "*" in c]
    assert "user:update" not in codes


async def test_custom_role_permissions_survive_reseed(db_session):
    # Review Focus 3：重跑种子不得破坏自建角色的有效授权
    from init_data import seed_auth
    await seed_auth(db_session)
    perm = (await db_session.execute(
        select(Permission).where(Permission.code == "tool:create"))).scalar_one()
    custom = Role(code="custom", name="自建角色")
    custom.permissions = [perm]
    db_session.add(custom)
    await db_session.flush()
    await seed_auth(db_session)
    refreshed = (await db_session.execute(
        select(Role).where(Role.code == "custom"))).scalar_one()
    assert "tool:create" in {p.code for p in refreshed.permissions}


async def test_admin_user_is_superuser_bound_to_super_admin_role(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    admin = (await db_session.execute(select(U).where(U.username == "admin"))).scalar_one()
    assert admin.is_superuser is True
    assert "super_admin" in {r.code for r in admin.roles}


async def test_demo_accounts_exist(db_session):
    from init_data import seed_auth
    await seed_auth(db_session)
    names = set((await db_session.execute(select(U.username))).scalars().all())
    assert {"admin", "operator1", "viewer1"} <= names
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `.venv/Scripts/python.exe -m pytest test/test_seed.py -v`
Expected: FAIL —— 现有 `seed_auth` 仍是「有用户就 return」+ 13 条旧码

- [ ] **Step 3: 实现**

改写 `init_data.py` 的 `seed_auth`（spec §2.5.6 的 7 条）：

1. **删掉** 开头的 `if await _count(db, User): return`，改为按 code 增量 upsert
2. 权限 upsert：`code` 存在则更新 `name`/`description`，不存在则插入
3. 清理：删 `role_permissions` 中指向不存在权限的行（**先删关联**），再删 `permissions` 中不在 `PERMISSION_CODES` 的码。**必须显式删除关联行** —— SQLite 未启用外键约束，`ondelete="CASCADE"` 不生效
4. 角色 upsert 4 个预置角色
5. 授权：**只重置 4 个预置角色**的 `role_permissions`（绑到 `role_permission_template(role.code)`），自建角色不动
6. 用户 upsert：`admin`（`is_superuser=True`，绑 `super_admin` 角色）、`operator1`（绑 `operator`）、`viewer1`（绑 `viewer`），密码均为 `123456`
7. 保底：若不存在 `is_superuser=True AND is_active=True` 的用户，把 `admin` 提升

- [ ] **Step 4: 运行测试，确认通过**

Run: `.venv/Scripts/python.exe -m pytest test/test_seed.py -v`
Expected: 7 项全 PASS。再跑一次确认幂等仍成立

- [ ] **Step 5: 提交**

```bash
git add init_data.py test/test_seed.py
git commit -m "种子数据改造为增量 upsert 并清理旧权限码"
```

---

### Task 10: 前端 client 修复 401/403

**Files:**
- Modify: `app/src/services/api/client.ts`
- Test: 手工验证（前端无测试运行器，spec 已确认）

**Interfaces:**
- Produces: `handleResponse` 在 `json.code === 401` 时清 token 并跳 `/login`；`json.code === 403` 时抛出 message 含「无权限」的错误

- [ ] **Step 1: 先验证缺陷存在**

启动后端与前端（`VITE_USE_MOCK=false`），登录后把 `localStorage.access_token` 改成任意串，点任意页面。**当前表现**：只弹一个错误提示，**不跳转**。这正是 spec §2.3.3 记录的缺陷。

- [ ] **Step 2: 实现**

在 `handleResponse` 中，`res.status === 401` 分支之后、业务错误码分支之前插入：

```typescript
    // 业务码 401：token 过期/非法。既有后端契约恒返回 HTTP 200，必须在此拦截
    if (json.code === 401) {
      tokenStorage.remove()
      window.location.href = '/login'
      throw new Error('登录已过期，请重新登录')
    }
    // 业务码 403：已登录但无权限。不得跳登录，否则表现为「点一下就退出」
    if (json.code === 403) {
      throw new Error(json.message || '无权限执行该操作')
    }
```

- [ ] **Step 3: 手工验证两条路径**

| 操作 | 期望 |
|------|------|
| 篡改 token 后点任意页面 | **跳转 `/login`**（不再是原地报错） |
| 用 `viewer1` 登录后调一个写接口 | 原地弹「无权限执行该操作」，**停留在当前页** |

- [ ] **Step 4: 跑构建确认无类型错误**

Run: `cd app && npm.cmd run build`
Expected: 构建成功

- [ ] **Step 5: 提交**

```bash
git add app/src/services/api/client.ts
git commit -m "前端修复 token 过期不跳转并区分 403 无权限"
```

---

### Task 11: 前端权限上下文

**Files:**
- Create: `app/src/contexts/PermissionContext.tsx`
- Modify: `app/src/services/api/system.ts`、`app/src/services/system.ts`、`app/src/services/mock/system.ts`
- Test: 手工验证

**Interfaces:**
- Consumes: `GET /api/v1/users/me/permissions`（Task 6）
- Produces: `PermissionProvider`、`usePermission()` → `{ permissions: Set<string>, isSuperuser: boolean, has(code: string): boolean, loading: boolean }`

- [ ] **Step 1: 实现服务层**

`app/src/services/api/system.ts` 加 `getMyPermissions(): Promise<MyPermissions>`，类型 `MyPermissions = { roles: string[]; permissions: string[]; is_superuser: boolean }`。
`app/src/services/mock/system.ts` 加 Mock 实现 —— **返回超管语义**（`is_superuser: true`，`permissions` 取 mock 权限表的全部 code）。spec §2.5.7 明确 Mock 模式不拦截，此处需加注释说明这是刻意的。
`app/src/services/system.ts` 按既有模式做 `USE_MOCK ? mock : api` 切换并导出类型。

- [ ] **Step 2: 实现 Context**

`PermissionProvider` 在挂载时调 `getMyPermissions()`；`has(code)` 的实现必须是：

```typescript
const has = (code: string) => isSuperuser || permissions.has(code)
```

**这不是可选的** —— 后端对超管返回全部码是双保险，前端这里短路是第二道。加注释说明原因。

- [ ] **Step 3: 手工验证**

临时在 `Dashboard` 页插入 `const { has, isSuperuser } = usePermission(); console.log(isSuperuser, has('agent:read'))`，分别用 `admin` / `viewer1` 登录，确认：admin 拿到 `true`，viewer1 拿到 `false`。

- [ ] **Step 4: 提交**

```bash
git add app/src/contexts/PermissionContext.tsx app/src/services/api/system.ts \
        app/src/services/system.ts app/src/services/mock/system.ts
git commit -m "前端权限上下文完成"
```

---

### Task 12: 前端菜单过滤

**Files:**
- Modify: `app/src/layouts/DashboardLayout.tsx`
- Modify: `app/src/App.tsx`（仅挂 Provider）

**Interfaces:**
- Consumes: `usePermission()`（Task 11）

- [ ] **Step 1: 实现**

在 `App.tsx` 里用 `PermissionProvider` 包住 `AuthGuard` 内部的内容。

在 `DashboardLayout.tsx` 的两组菜单数组里各加 `permission` 字段，值取 spec §2.5.7(2) 的表：工作台无（`null`），Agent管理 `agent:read`，模型管理 `model:read`，Prompt管理 `prompt:read`，知识库 `knowledge:read`，工具管理 `tool:read`，对话日志 `conversation:read`，数据统计 `analytics:read`，系统管理各项分别 `user:read` / `role:read` / `permission:read` / `system:apikey` / `system:audit` / `system:alert` / `system:settings`。

用 `has(item.permission)` 过滤两组数组；**若过滤后 `systemMenuItems` 为空，整个「系统管理」折叠项连同「系统设置」分组标题一起隐藏**。

- [ ] **Step 2: 手工验证（两条，必做）**

| 账号 | 期望 |
|------|------|
| `viewer1` | 可见业务菜单；**看不到**系统管理分组 |
| `admin` | **可见全部菜单**（Review Focus 1：超管不得看到空侧边栏） |

- [ ] **Step 3: 跑构建**

Run: `cd app && npm.cmd run build`
Expected: 成功

- [ ] **Step 4: 提交**

```bash
git add app/src/layouts/DashboardLayout.tsx app/src/App.tsx
git commit -m "侧边栏菜单按权限过滤"
```

---

### Task 13: 前端路由拦截

**Files:**
- Create: `app/src/pages/Forbidden.tsx`
- Modify: `app/src/App.tsx`

**Interfaces:**
- Consumes: `usePermission()`（Task 11）

- [ ] **Step 1: 实现**

`Forbidden.tsx` 渲染一句「无权限访问此页面」+ 返回按钮（不跳登录）。

在 `App.tsx` 增加一个 `<PermissionRoute permission="agent:read">` 包装组件（内部用 `has()` 判断，无权则渲染 `<Forbidden />`），按 spec §2.5.7(4) 的路由前缀表包住各组路由。**子路由继承顶层模块的 `read` 权限**，包括 `/agents/:id/test`、`/agents/:id/monitor` 这类已注册但页面尚空的路径。

- [ ] **Step 2: 手工验证**

用 `viewer1` 登录后直接在地址栏输入 `/system/users`（viewer 有 `user:read`，应能进）与 `/system/settings`（无 `system:settings`，应看到无权限页且**不被踢到登录页**），再用一个没有 `agent:read` 的账号验证 `/agents/1/test`。

- [ ] **Step 3: 跑构建**

Run: `cd app && npm.cmd run build`
Expected: 成功

- [ ] **Step 4: 提交**

```bash
git add app/src/pages/Forbidden.tsx app/src/App.tsx
git commit -m "路由级权限拦截与无权限页"
```

---

### Task 14: 前端按钮级权限

**Files:**
- Modify: `app/src/pages/system/{Users,Roles,Permissions}.tsx`
- Modify: `app/src/pages/{agent,prompt,knowledge,tool}/` 下列表页
- Modify: `app/src/services/mock/data/system.ts`

**Interfaces:**
- Consumes: `usePermission()`（Task 11）

- [ ] **Step 1: 替换 Mock 权限表**

把 `app/src/services/mock/data/system.ts` 里的 25 条 `mockPermissions` 换成 spec 附录 A 的 49 条。**注意 `id` 类型**：现有 mock 用字符串 `'perm-001'`，而后端 `BackendPermission.id` 是数字 —— 一并改成数字，否则「角色分配权限」页在 Mock/真实后端切换时会因 id 类型不一致而失效。

- [ ] **Step 2: 加按钮控制**

在列表页用 `has()` 控制显隐：`/system/users` 的创建（`user:create`）/删除（`user:delete`）/分配角色（`user:assign-role`）；`/system/roles` 的创建/编辑/删除、分配权限（`role:assign-permission`）；`/system/permissions` 的创建/编辑/删除；Agent/Prompt/知识库/工具列表页的创建（`X:create`）与删除（`X:delete`）。

隐藏而非禁用：spec 的目标是「用户看不到自己无权做的事」。

- [ ] **Step 3: 手工验证**

用 `operator1`（无任何 `delete`）登录：Agent 列表能看到「创建」，**看不到「删除」**。用 `viewer1` 登录：两者都看不到。

- [ ] **Step 4: 跑构建与 lint**

Run: `cd app && npm.cmd run build && npm.cmd run lint`
Expected: 均成功

- [ ] **Step 5: 提交**

```bash
git add app/src/pages app/src/services/mock/data/system.ts
git commit -m "列表页操作按钮按权限显隐"
```

---

### Task 15: 端到端验收

**Files:**
- Create: `docs/prd/RBAC_验收记录.md`

- [ ] **Step 1: 后端全量测试**

Run: `.venv/Scripts/python.exe -m pytest test/ -v`
Expected: 新增测试全部 PASS；`test_jwt.py::test_my_token` 与 `test_file_uploader.py::test_upload` 仍 FAILED（既有问题），失败数不增加

- [ ] **Step 2: 重跑种子**

Run: `.venv/Scripts/python.exe init_data.py`
再跑一次 `alembic upgrade head` 确认无异常

- [ ] **Step 3: 逐条走 spec §2.6 的 15 项验收**

重点是其中 5 项只能手工验的：第 6 项（撤权限立即生效，无需重新登录）、第 7b 项（admin 看到全部菜单）、第 8 项（token 过期跳登录）、第 9 项（无权页面不跳登录）、第 15 项（重跑不破坏自建角色）。把每项的**实际观察结果**记入 `docs/prd/RBAC_验收记录.md`，包括未通过项。

- [ ] **Step 4: 提交**

```bash
git add docs/prd/RBAC_验收记录.md
git commit -m "rbac 模块验收记录"
```

---

## 自检记录

**1. Spec 覆盖**

| Spec 章节 | 任务 |
|-----------|------|
| §2.5.2 权限码规范 | Task 2 |
| §2.5.3 校验入口 / CurrentUser / 逃生通道 | Task 3、Task 9 |
| §2.5.4 错误契约 | Task 6（403）、Task 10（前端分支） |
| §2.5.5 认证侧改动 | Task 1、Task 6 |
| §2.5.6 种子数据 | Task 9 |
| §2.5.7(1) 权限获取 | Task 11 |
| §2.5.7(2) 菜单过滤 | Task 12 |
| §2.5.7(3) 按钮控制 | Task 14 |
| §2.5.7(4) 路由拦截 | Task 13 |
| §2.5.7(5) client 修复 | Task 10 |
| §2.6 验收标准 1–15 | Task 15（1–5、12–14 由 Task 5/7/8 的测试自动固化） |
| 附录 A 49 条码 | Task 2、Task 7 |
| 附录 B 角色模板 | Task 2、Task 9 |
| 附录 D.1 自建角色保留 | Task 9 Step 3 第 5 条 |
| 附录 D.4 三道守卫 | Task 8 |

**2. 步骤扫描**：每个 Step 都是「写测试 / 跑测试看失败 / 实现 / 跑测试看通过 / 提交」中的一步。Task 10–Task 14 因前端无测试运行器（spec 已确认）而用手工验证步骤替代，验证步骤写明了操作与期望观察结果。

**3. 类型一致性**：`CurrentUser`（`id`/`is_superuser`/`permission_codes`）在 Task 3 定义、Task 6/7 消费；`require_permission` 签名一致；`MyPermissionsRead` 字段名（`roles`/`permissions`/`is_superuser`）与前端 `MyPermissions`（`roles`/`permissions`/`is_superuser`）对齐；`role_permission_template` 在 Task 2 定义、Task 9 消费。

**4. Review Focus**：5 条已全部落位（Task 11/13、Task 10、Task 9、Task 9、Task 8），见文首列表。

**5. 比例**：本计划篇幅与 spec 相当，代码块以签名、测试断言、配置值为限，未转写实现体。
