"""测试夹具：内存数据库、HTTP 客户端、三档权限账号。

设计说明：
- 用内存 SQLite 建全表，配合 StaticPool 保证所有连接看到同一个库。
- client 夹具用 dependency_overrides 注入测试库，并在结束后清理。
  httpx 的 ASGITransport 不触发 lifespan，因此不会连接 MinIO。
- seed_rbac 直接签发 JWT 而不走登录接口，绕开验证码。
"""

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.pool import StaticPool

# 导入全部 ORM 模块，确保 Base.metadata 包含所有表
from src.core.base_model import Base
import src.modules.provider.model  # noqa: F401
import src.modules.model.model  # noqa: F401
import src.modules.prompt.model  # noqa: F401
import src.modules.knowledge.model  # noqa: F401
import src.modules.tool.model  # noqa: F401
import src.modules.agent.model  # noqa: F401
import src.modules.assistant.model  # noqa: F401

from src.infra.database import get_db
from src.main import app
from src.modules.user.model import User, user_roles
from src.modules.role.model import Role, role_permissions
from src.modules.permission.model import Permission
from src.core.permission_codes import (
    PERMISSION_CODES, PRESET_ROLE_CODES, role_permission_template,
)
from src.utils.jwt_utils import encode_jwt
from src.utils.password_utils import hash_password

DEMO_PASSWORD = "123456"


@pytest_asyncio.fixture
async def db_engine():
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def db_session(db_engine):
    maker = async_sessionmaker(db_engine, class_=AsyncSession, expire_on_commit=False)
    async with maker() as session:
        yield session


@pytest_asyncio.fixture
async def client(db_session):
    async def _override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def seed_rbac(db_session):
    """在测试库中建好权限、4 个预置角色、三档用户，返回其 token。"""
    perms: dict[str, Permission] = {}
    for code, name in PERMISSION_CODES.items():
        perm = Permission(code=code, name=name, description=None)
        db_session.add(perm)
        perms[code] = perm
    await db_session.flush()

    roles: dict[str, Role] = {}
    for role_code, role_name in PRESET_ROLE_CODES.items():
        role = Role(code=role_code, name=role_name, description=None)
        role.permissions = [perms[c] for c in role_permission_template(role_code)]
        db_session.add(role)
        roles[role_code] = role
    await db_session.flush()

    accounts = {
        "admin": ("admin", "super_admin", True),
        "operator1": ("operator1", "operator", False),
        "viewer1": ("viewer1", "viewer", False),
    }
    seeded: dict[str, dict] = {}
    for key, (username, role_code, is_superuser) in accounts.items():
        user = User(
            username=username,
            email=f"{username}@example.com",
            hashed_password=hash_password(DEMO_PASSWORD),
            is_active=True,
            is_superuser=is_superuser,
        )
        user.roles = [roles[role_code]]
        db_session.add(user)
        await db_session.flush()
        token = encode_jwt({"sub": str(user.id), "username": user.username})
        seeded[key] = {"user": user, "token": token, "role": roles[role_code]}

    await db_session.commit()
    return seeded


# 公开端点：无需认证（与 PROJECT_SPEC_V2 §1.3 一致）
PUBLIC_ENDPOINTS = {
    ("/api/v1/auth/login", "POST"),
    ("/api/v1/captcha", "GET"),
    ("/api/v1/captcha", "POST"),
    ("/health", "GET"),
}


def protected_routes():
    """返回全部需要认证的 (path, method)。供认证覆盖测试遍历。"""
    out = []
    for route in app.routes:
        path = getattr(route, "path", "")
        methods = getattr(route, "methods", set()) or set()
        if not path.startswith(("/api/", "/health")):
            continue
        for method in methods - {"HEAD", "OPTIONS"}:
            if (path, method) not in PUBLIC_ENDPOINTS:
                out.append((path, method))
    return out
