from pydantic import BaseModel, EmailStr

from src.modules.role.schema import RoleRead


class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str


class UserRead(BaseModel):
    id: int
    username: str
    email: str
    is_active: bool

    # 从 orm 模型中读取数据时，需要设置 from_attributes=True
    # java 以前的 beanutils.copyProperties 方法
    model_config = {"from_attributes": True}

class UserWithRolesRead(BaseModel):
    id: int
    username: str
    email: str
    is_active: bool
    roles: list[RoleRead] = []     # 从 role 模块导入 RoleRead
    model_config = {"from_attributes": True}

class UserAssignRoles(BaseModel):
    role_ids: list[int]


class MyPermissionsRead(BaseModel):
    """当前用户的权限上下文，供前端控制菜单/按钮/路由。

    注意 is_superuser 为真时 permissions 亦为全部权限码 —— 这是刻意的契约
    （见 PROJECT_SPEC_V2 §2.5.3 第 3b 条）：任何消费方即使忽略 is_superuser
    也不会把管理员锁在门外。
    """

    roles: list[str] = []
    permissions: list[str] = []
    is_superuser: bool = False