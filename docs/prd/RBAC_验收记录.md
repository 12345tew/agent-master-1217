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

## 四、已知问题与遗留（供决策）

1. **前端类型门禁本来就是红的**：`npm.cmd run build`（`tsc -b && vite build`）因 **185 个既有类型错误**失败，集中在 `mock/data/system.ts`、`mock/data/conversations.ts`、`pages/system/Audit.tsx`、`pages/conversation/Detail.tsx` 等，与 RBAC 无关。
   - 本次改动后错误数为 **184**（净减 1：顺带修掉了 `Permissions.tsx` 因权限 id 类型不一致产生的既有错误），**未新增任何错误**。
   - `npx vite build`（实际打包）**通过**。
   - 建议单独开一个任务清理这些类型错误 —— 它不属于 RBAC 范围。
2. **MinIO 未启动时后端启动会卡住一段时间**：`src/main.py` 的 lifespan 会调用 `ensure_bucket_exists()`，虽有 try/except 但连接超时要等一会儿才放行。上传文档端点则硬依赖 MinIO。
3. **前端按钮显隐只覆盖了 spec §2.5.7(3) 列举的页面**：系统管理的用户/角色/权限页，以及 Agent/工具/知识库/Prompt 列表页的创建与删除。列表内其他次要操作（如「启用/禁用」）未逐一下沉到权限码粒度。
4. **`system:apikey` / `system:audit` / `system:alert` / `system:settings` 四条预留码**目前只用于菜单显隐（后端对应模块尚未实现），且命名是名词而非动词 —— 详见实现计划里的相关 ruling。
