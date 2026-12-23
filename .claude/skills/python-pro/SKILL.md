---
name: python-pro
description: 辰光 Agent 平台 Python 后端开发规范。当编写、审查或修改 FastAPI + SQLAlchemy 2.0 async + Pydantic v2 后端代码时使用，确保类型提示、分层结构与项目约定一致。
---

# python-pro

辰光 Agent 平台后端（Python 3.13）的开发规范要点。

## 技术栈约定

- Web 框架：FastAPI；路由统一挂载在 `/api/v1` 前缀下。
- ORM：SQLAlchemy 2.0 async（`AsyncSession`）；模型继承 `src/core/base_model.py:BaseModel`。
- 校验/序列化：Pydantic v2（`model_validate`、`model_config = {"from_attributes": True}`）。
- HTTP 客户端（测试）：`httpx.AsyncClient` + `ASGITransport`。
- 缓存：fakeredis（开发期内存实现）；对象存储：MinIO。

## 分层与代码风格

- 模块五件套：`model.py`（ORM）/ `schema.py`（Pydantic）/ `repository.py` / `service.py` / `api.py`。
- `api.py` 只做参数接收、依赖注入、调用 Service、封装 `ResponseSchema`；业务逻辑放 Service。
- Repository 继承 `BaseRepository[T]`，复用 CRUD 与 `get_page`。
- 遵循 PEP 8 / PEP 257，函数与变量必须有类型提示；使用 `Depends` 注入依赖。
- 业务异常统一抛 `BizException(code, message)`；全局异常处理器返回 **HTTP 200** + `body.code`（401 未登录/过期、403 无权限），不得改成真实 HTTP 状态码。
- 不要保留 `print()` 等调试残留；日志使用 loguru/项目 logger。
- 不要为不可达场景添加兜底或校验；只在系统边界（用户输入、外部接口）做校验。

## RBAC 相关约束

- 权限码常量唯一事实来源：`src/core/permission_codes.py`（49 条，禁止通配符）。
- 权限校验入口：`src/core/permissions.py:require_permission(code)`；请求上下文：`src/core/deps.py:CurrentUser`。
- 每次请求查库计算权限集，不缓存、不写 JWT；`is_superuser` 短路放行。
- SQLite 未启用外键约束：删除父记录时显式清理关联表（见 `src/core/junctions.py`）。

## 运行与验证

- 解释器：`.venv/Scripts/python.exe`。
- 测试：`.venv/Scripts/python.exe -m pytest test/ -q`（异步用例逐个加 `@pytest.mark.asyncio`）。
- 既有失败测试（与 RBAC 无关，不要修）：`test/test_jwt.py::test_my_token`、`test/test_file_uploader.py::test_upload`。
