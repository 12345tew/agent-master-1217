# RBAC 模块验收记录

> 对应 `docs/prd/PROJECT_SPEC_V2.md` §2.6 验收标准。日期：2026-12-17。分支：`2026-12-17-rbac-module`。

## 一、自动化测试

| 命令 | 结果 |
|------|------|
| `.venv/Scripts/python.exe -m pytest test/ -q` | **131 passed, 2 failed** |
| `.venv/Scripts/python.exe -m pytest test/test_auth_coverage.py -q` | **75 passed, 0 failed** |

两个失败为**改动前即存在**、与本次无关：

| 失败用例 | 原因 |
|---------|------|
| `test/test_jwt.py::test_my_token` | 用例里写死了一个已过期的 token 字面量 |
| `test/test_file_uploader.py::test_upload` | 依赖未启动的 MinIO |

改动前基线同为 2 failed；本次未新增失败。

**认证覆盖标尺的收敛**（`test/test_auth_coverage.py`）：

| 阶段 | 结果 |
|------|------|
| Task 5（挂认证之前） | 71 failed / 3 passed |
| Task 7（8 个模块挂完） | **75 passed / 0 failed** |

基线 71 与 PROJECT_SPEC_V2 §1.3 所述「71 个端点不带任何校验」完全吻合。

## 二、§2.6 验收标准逐条核对

后端部分用真实 HTTP 请求跑通（脚本：`.superpowers/sdd/2026-12-17-rbac-module/acceptance.py`），**13/13 通过**：

| # | 验收项 | 结果 | 实测证据 |
|---|-------|------|---------|
| 1 | 无 token 访问每个受保护端点均被拒 | ✅ | 74/74 端点全部返回 401 |
| 2 | viewer1 写接口 403 且数据库无变更 | ✅ | `code=403`，agents 数 4→4 |
| 3 | operator1 删除 Agent 被拒 | ✅ | `code=403` |
| 4 | operator1 创建 Agent 成功 | ✅ | `code=200`，新建 id=5 |
| 5 | admin 调用接口成功 | ✅ | `code=200` |
| 6 | 撤权限立即生效（不重新登录） | ✅ | 同一 token：`200 → 403 → 200`（还原后恢复） |
| 7 | viewer1 前端菜单过滤 | ⚠️ **待人工** | 见下「三、待人工验收」 |
| 7b | admin 拿到全部 49 条权限 | ✅ | `permissions` 49 条、`is_superuser=true`、角色 `super_admin` |
| 8 | token 失效前端跳登录 | ⚠️ **部分** | 后端契约已验证：非法 token → HTTP 200 + `body.code=401`（正是前端分支所依赖的）。浏览器实际跳转待人工 |
| 9 | 无权页面显示「无权限」不跳登录 | ⚠️ **待人工** | 路由已包裹 `PermissionRoute`（37 条），静态逻辑可复核，界面待人工 |
| 10 | 公开端点无需 token | ✅ | `/health` 200、`/captcha` 200 |
| 11 | 权限变更后刷新即生效 | ✅ | 同 #6（无需重新登录） |
| 12 | 预置角色不可删除 | ✅ | 「系统预置角色不可删除（只读人员）」 |
| 13 | 仍被用户持有的角色不可删除 | ✅ | 「该角色仍被 1 个用户持有，请先解除绑定」 |
| 14 | 最后一个启用超管不可删除 | ✅ | 「系统必须保留至少一个启用的超级管理员，该操作已被拒绝」 |
| 15 | 重跑种子幂等且不破坏自建角色 | ✅ | 连跑两次：权限恒 49 条、绑定数不变、悬空绑定 0；既有 `zhangsan` 账号及其 `operator` 角色完整保留 |

## 三、待人工验收（我无法自动化验证的部分）

本项目**没有前端测试框架**，我也没有浏览器工具，因此以下三项需要你在浏览器里确认：

```bash
# 1) 后端（已在跑，或重新启动）
.venv/Scripts/python.exe -m uvicorn src.main:app --port 8080 --reload

# 2) 前端
cd app && npm.cmd run dev
```

登录密码均为 `123456`，账号：`admin` / `operator1` / `viewer1`。

| 账号 | 期望看到 |
|------|---------|
| `admin` | 侧边栏**全部**菜单（工作台 + 8 个业务菜单 + 系统管理分组） |
| `operator1` | 业务菜单可见；详情页有「创建」，**没有「删除」**；看不到系统管理分组 |
| `viewer1` | 菜单可见但**无任何创建/删除按钮**；看不到系统管理分组 |

另外两项：
- **token 过期跳登录**：登录后手工把 `localStorage.access_token` 改成任意串，点任意页面 → 应**跳转 /login**（改动前是原地报错不跳转）。
- **无权页面**：用 `viewer1` 直接访问 `http://localhost:5173/system/settings` → 应显示「无权限访问此页面」并**停留在该页**，不得跳登录。

## 四、独立评审批次（2026-12-17）

对整条分支（`c8464b9..ad70491`）做了一次独立评审，发现并处理如下：

### 已修复：C1 —— 删除权限/用户后留下的悬空绑定会变成真实越权（严重）

**问题**：SQLite 未启用外键约束，`role_permissions` / `user_roles` 上声明的 `ondelete="CASCADE"` 不生效；而 SQLite 会**复用刚空出的 rowid**。于是：

```
建权限 custom:thing (id=60) → 绑给某角色 → 通过界面删除该权限
→ 新建权限 user:export，分到的 id 恰好是 60
→ 该角色凭空获得了从未授予它的 user:export 权限
```

已实测复现（id 60 被复用，角色凭空多出该权限）。同一缺陷也存在于**删除用户**：被删用户的 `user_roles` 绑定会残留，新用户一旦拿到同一个 id 就会继承他的角色。

**修复**（`src/core/junctions.py` 新增，并在三处删除路径显式调用）：

| 位置 | 改动 |
|------|------|
| `PermissionService.delete_permission` | 先删 `role_permissions` 关联行 |
| `RoleService.delete_role` | 先删 `role_permissions` 与 `user_roles` 关联行 |
| `UserService.delete_user` | 先删 `user_roles` 关联行 |
| `init_data.seed_auth` | 兜底清理：清掉所有指向已不存在权限的绑定 |

配套新增 `test/test_orphan_bindings.py`（4 个用例，先看它们失败再修）。其中一个用例专门断言「新权限复用 id 后该角色权限仍为空」——**不能只断言悬空绑定计数为 0**，因为 id 复用后计数会变成 0 而 bug 恰好藏在那时。

**修复后通过真实 HTTP 接口复验**（走 `DELETE /api/v1/permissions/{id}` 这条真实路径）：

```
1) 建权限 c1:probe → id=60
2) 角色 5 绑定后权限: ['c1:probe']
3) 删除权限 → code=200
4) 新建权限 c1:probe2 → id=60   ← id 确实被复用了
5) 角色现在显示的权限: []        ← PASS，未凭空获得权限
```

> 记录一个过程教训：我最初写的种子测试断言的是「悬空计数为 0」，它在 bug 存在时**照样通过**（因为 id 被复用后那条绑定不再是"悬空"）。是评审指出的 id 复用机制让我发现测试断言错了对象。改后测试盯的是**实际授予结果**。
>
> 另一个过程教训：第一次跑上面这段复验脚本时结果是 FAIL，我一度以为修复没生效 —— 实际是**上一轮的旧服务进程仍占着 8080 端口**，新进程没起来，请求打在了旧代码上。必须先确认端口上跑的是哪份代码，再判断结果。用 `tasklist` + `Uvicorn running` 日志确认后重跑才得到上面的 PASS。

### 已修复：前端权限加载期与失败态（重要）

原先权限未就绪时，菜单与按钮会先按「无权限」渲染一遍再突然冒出来；若拉取失败（非 401 的网络错误不会触发跳登录），用户会停在一个**只剩「工作台」的界面**且没有任何解释。

现改为：`PermissionProvider` 在权限就绪前不渲染业务界面；拉取失败时显示明确提示与「重试」按钮。

### 已修复：按钮权限显隐补齐（重要）

原先只做了删除按钮。现按 spec §2.5.7(3) 补上：角色页的**创建**与**分配权限**、权限页的**创建**、用户页的**分配角色**，以及 Prompt / 知识库 / 工具三个列表页的**创建与删除**。

### 更正一处此前的过度声明（重要）

计划的 Review Focus 5 写的是「最后一个超管被**禁用/降级**后平台锁死」。实际情况是：**后端没有 `PUT /users/{id}`，也不存在禁用或降级超管的接口**，因此这条路径当前**不可达**，平台的锁死风险不成立。超管下限守卫只在唯一存在的变更路径（删除用户）上生效。

`ensure_superuser_floor` 已为未来的 `new_is_superuser` / `new_is_active` 参数预留了分支，但**目前没有任何调用方**。若日后新增用户编辑/禁用接口，必须接上它。已在 `UserService.assign_roles` 处留注释说明。

### 明确记录为非目标：横向提权（一个跳板）

持有 `role:assign-permission` 的人可以给**任意角色**（包括自己持有的角色）授予任意权限，因此可以一步步把自己提到接近 `admin`。这是教科书式的 RBAC 行为，spec §2.2 也已把数据级/归属控制排除在本期之外 —— 但它此前没有被**显式**记为「有意接受的风险」，现补记于此。

### 评审意见中经核实**不成立**的一条

评审称「移除某个端点的 `require_permission` 装饰器后整个测试套件仍然全绿」。我实测否定了这一条：故意移除 `/agents` 列表端点的权限依赖后，`test_auth_coverage.py` 与 `test_module_permissions.py` **各有 1 个用例失败**（共 2 个），护栏是有效的。评审这一条判断有误，未据此改动代码。

## 五、已知问题与遗留（供决策）

1. **前端类型门禁本来就是红的**：`npm.cmd run build`（`tsc -b && vite build`）因 **185 个既有类型错误**失败，集中在 `mock/data/system.ts`、`mock/data/conversations.ts`、`pages/system/Audit.tsx`、`pages/conversation/Detail.tsx` 等，与 RBAC 无关。
   - 本次改动后错误数为 **184**（净减 1：顺带修掉了 `Permissions.tsx` 因权限 id 类型不一致产生的既有错误），**未新增任何错误**。
   - `npx vite build`（实际打包）**通过**。
   - 建议单独开一个任务清理这些类型错误 —— 它不属于 RBAC 范围。
2. **MinIO 未启动时后端启动会卡住一段时间**：`src/main.py` 的 lifespan 会调用 `ensure_bucket_exists()`，虽有 try/except 但连接超时要等一会儿才放行。上传文档端点则硬依赖 MinIO。
3. **列表内次要操作未下沉到权限码**：创建/删除/分配等主要操作已按权限显隐，但行内的「启用/禁用」「编辑」等次要操作仍按页面可见性展示。
4. **`system:apikey` / `system:audit` / `system:alert` / `system:settings` 四条预留码**目前只用于菜单显隐（后端对应模块尚未实现），且命名是名词而非动词 —— 详见实现计划里的相关 ruling。
