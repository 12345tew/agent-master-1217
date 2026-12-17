# RBAC 授权模块设计计划书

> 模块路径：`src/core/permissions.py`、`src/core/permission_codes.py`、`src/core/deps.py`（`CurrentUser`）
> 适用 PRD：`docs/prd/PROJECT_SPEC_V2.md` 第 2.5.1–2.5.4 节、附录 A
> 本计划书只做设计，不含实现代码。

---

## 一、模块边界与职责

授权模块回答「你能不能做这件事」。对应 PRD 用例 1.2，本期**从零实现**。

| 职责 | 落点文件 | 说明 |
|------|---------|------|
| 权限码常量表（49 条，唯一事实来源） | `src/core/permission_codes.py` | 43 条强制校验 + 6 条前端预留；被 `permissions.py` 与 `init_data.py` 共同引用 |
| 权限集计算 | `src/core/permissions.py:get_user_permission_codes(user)` | 用户全部角色权限的并集；超管返回空集，由 `is_superuser` 独立判断 |
| 依赖工厂 | `src/core/permissions.py:require_permission(code)` | 返回 FastAPI 依赖，供各模块 `api.py` 挂载 |
| 请求上下文 | `src/core/deps.py:CurrentUser` | `user` + `permission_codes`，`is_superuser`/`id` 属性；`get_current_user` 返回它 |
| 超管逃生通道 | `is_superuser` 短路 + 种子脚本保底 | 见《RBAC-种子数据-plan.md》§逃生通道 |

**不在本模块范围**：login/JWT（认证模块）、权限码 CRUD（权限管理模块）、角色 CRUD（角色模块）、用户 CRUD（用户管理模块）、前端权限上下文（前端权限控制）。

---

## 二、架构设计

### 2.1 判定链路（每个受保护请求）

```
请求 → OAuth2PasswordBearer 提取 token
     → get_current_user 解析 JWT → 查 User（roles 为 selectin 立即加载）
       → get_user_permission_codes(user) → set[str]（2 次 SELECT：角色一次、权限一次）
       → CurrentUser(user, permission_codes)
     → require_permission(code) 依赖：
          is_superuser == True         → 放行
          code in permission_codes     → 放行
          否则                          → raise BizException(code=403, message="无权限执行该操作（缺少 {code}）")
     → 端点执行
```

- **每次请求查库**（PRD §2.4 选择二）：权限撤销必须**立即生效**，不写进 JWT、不做缓存。
- `User.roles`、`Role.permissions` 已配置 `lazy="selectin"`，权限集计算无需额外 `await`。
- 权限集计算是**自由函数**而非 `User` 的属性（PRD §2.5.3 已说明是风格选择）：将来改缓存方案时只动 `permissions.py` 一处。

### 2.2 `require_permission` 契约

- 入参：`code: str`（必须是附录 A 中 49 条之一）。
- 返回：FastAPI 依赖函数，形参 `current: CurrentUser = Depends(get_current_user)`，返回 `CurrentUser`。
- 端点挂载方式：`current: CurrentUser = Depends(require_permission("agent:create"))`，**替换原有 `get_current_user` 依赖**（一个端点恰好挂一个码，不叠加）。
- 若漏挂权限码：由 `test/test_auth_coverage.py` 遍历 `app.routes` 在验收阶段兜底暴露（PRD 反目标 1 的防线）。

### 2.3 `CurrentUser` 上下文（破坏性改动）

| 字段/属性 | 类型 | 说明 |
|-----------|------|------|
| `user` | `User` | ORM 用户对象 |
| `permission_codes` | `set[str]` | 由 `get_user_permission_codes` 计算；超管为空集 |
| `is_superuser` | `bool`（property） | 透传 `user.is_superuser` |
| `id` | `int`（property） | 透传 `user.id` |

- 现有直接调用点仅 2 处：`GET /users/me`、`POST /knowledge-bases/{id}/documents`，同步适配。
- `GET /users/me` 返回结构**保持不变**（`UserRead`）。

### 2.4 超管契约（关键）

1. `GET /users/me/permissions` 对超管返回**全部 49 条权限码**（服务端展开）+ `is_superuser: true`（详见《用户管理模块-plan.md》）。
2. 前端 `has(code)` 实现为 `isSuperuser || permissions.includes(code)`，双保险。
3. `is_superuser` 短路是逃生通道，任何改动不得削弱（PRD 反目标 2）。

### 2.5 错误契约

| 场景 | HTTP | body.code | 前端行为 |
|------|------|-----------|---------|
| 无 token | 401 | — | 清 token → 跳 `/login` |
| token 非法/过期 | 200 | 401 | 清 token → 跳 `/login` |
| 用户不存在/已禁用 | 200 | 401 | 清 token → 跳 `/login` |
| 已登录但缺权限 | 200 | 403 | **不跳转**，提示无权限，停留原页 |

---

## 三、权限码规范（PRD §2.5.2，附录 A 为唯一事实来源）

- 格式：`模块:动作`，全小写；**禁止通配符**。
- 动作封闭集合（10 个）：`read`、`create`、`update`、`delete`、`publish`、`execute`、`upload`、`test`、`assign-role`、`assign-permission`。
- 规则：一个端点恰好绑定一个权限码；查询类端点绑定 `read`（含子资源列表）；`GET /users/me` 与 `GET /users/me/permissions` 不绑码（登录即可）。
- 共 **49 条** = 43 条强制校验 + 6 条前端预留（`analytics:read`、`conversation:read`、`system:apikey`、`system:audit`、`system:alert`、`system:settings`）。

### 3.1 `permission_codes.py` 设计约束

- 导出常量集合，由 `permissions.py` 与 `init_data.py` 共同 import，避免两处硬编码漂移。
- **不得**在代码里凭记忆手写权限码：以 PRD 附录 A 逐行核对。
- 端点挂载按 PRD 附录 A.1 的模块映射表执行（Agent 5 码、知识库 6 码、Prompt 5 码、工具 5 码、供应商 5 码、模型 4 码、用户 4 码、角色 5 码、权限 4 码）。

---

## 四、待办任务清单

| 任务 | 内容 | 产出/验收 |
|------|------|----------|
| T1 | 建立 `src/core/permission_codes.py`（49 条码） | 文件存在，与附录 A 逐条比对一致 |
| T2 | 实现 `get_user_permission_codes(user)` | 单元测试：多角色并集、无角色空集、超管空集 |
| T3 | 实现 `require_permission(code)` 依赖工厂 | 单测：超管放行、有码放行、无码 403 |
| T4 | `deps.py` 新增 `CurrentUser`，`get_current_user` 返回它 | 全项目 2 处调用点适配 |
| T5 | 9 个模块 `api.py` 按附录 A 挂载权限码 | 每模块「该模块端点全部受保护」断言测试 |
| T6 | 认证覆盖测试扩展 | `test_auth_coverage.py`：无 token 对所有受保护端点返回 401 语义 |

---

## 五、验收对照（PRD §2.6）

| # | 验收项 | 预期 |
|---|--------|------|
| 1 | 每个需认证端点无 token 调用 | 401 语义，无任何业务数据 |
| 2 | `viewer1` token 调任一写接口 | `code=403`，数据库无变更 |
| 3 | `operator1` 删 Agent | `code=403` |
| 4 | `operator1` 创建 Agent | 成功 |
| 5 | `admin`（超管）调任一接口 | 全部成功 |
| 6 | 移除角色某权限后该角色用户立即失去权限 | 无需重新登录即 403 |

> 第 1 项由自动化测试固化：遍历 `app.routes`，跳过公开端点（`/health`、`/auth/login`、`/captcha`），断言全部被拒。

---

## 六、风险与注意事项

1. **漏挂端点**是本期最大失败模式：9 个模块共 74 个端点（改造后总数，PRD §2.6 验收项 1），按模块拆任务并逐模块断言。
2. `get_current_user` 返回类型变化会影响 `response_model=ResponseSchema[UserRead]` 相关端点，需核对序列化字段。
3. 权限集计算对超管返回空集——**不得**在对外接口暴露空集（见 §2.4）。
4. 权限变更后立即生效依赖「每次请求查库」，**禁止**在实现中引入任何缓存或写 token。

---

## 七、与其他计划书的关系

- 《认证模块-plan.md》：token 签发与解析、配置化。
- 《RBAC-种子数据-plan.md》：49 条权限的写入、4 个预置角色模板、演示账号。
- 《前端权限控制-plan.md》：消费 `/users/me/permissions`、菜单/按钮/路由三处拦截、`client.ts` 的 401/403 分支。
- 用户/角色/权限管理模块各自的计划书：守卫（预置角色不可删、在用角色不可删、超管下限）与接口挂码。
