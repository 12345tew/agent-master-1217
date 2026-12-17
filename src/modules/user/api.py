from src.core.deps import PageParams
from src.modules.role.schema import RoleRead
from src.modules.user.model import User
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from src.infra.database import get_db
from src.core.base_schema import ResponseSchema, PageResult
from src.modules.user.schema import (
    UserCreate, UserRead, UserAssignRoles, UserWithRolesRead, MyPermissionsRead,
)
from src.modules.user.service import UserService
from src.core.deps import CurrentUser, get_current_user
from src.core.permissions import require_permission
from src.core.permission_codes import PERMISSION_CODES

router = APIRouter(prefix="/users", tags=["User"])

# 依赖注入 UserService
def get_user_service(db: AsyncSession = Depends(get_db)) -> UserService:
    return UserService(db)


# POST /users
@router.post("", response_model=ResponseSchema[UserRead], summary="创建用户")
async def create_user(
    data: UserCreate,
    current: CurrentUser = Depends(require_permission("user:create")),
    svc: UserService = Depends(get_user_service),
):
    # 由于返回的是 ORM 模型对象
    user = await svc.create_user(data)

    return ResponseSchema(data=UserRead.model_validate(user))

@router.get("/search", response_model=ResponseSchema[PageResult[UserRead]], summary="分页搜索用户")
async def list_search_results(svc: UserService = Depends(get_user_service),
                              params: PageParams = Depends(),
                              current: CurrentUser = Depends(require_permission("user:read"))):
    """分页搜索权限"""
    users, total_count = await svc.search_page(params.offset, params.page_size, params.keyword)

    # 列表推导式
    users = [UserRead.model_validate(p) for p in users]
    page_result =  PageResult(
        items=users,
        total=total_count,
        page=params.page,
        page_size=params.page_size,
    )
    return ResponseSchema(data=page_result)

@router.get("/me", response_model=ResponseSchema[UserRead], summary="获取当前登录用户信息")
async def read_current_user(
    current: CurrentUser = Depends(get_current_user),
):
    # 登录即可访问，不挂权限码：否则用户拿不到自己的信息会形成死锁
    return ResponseSchema(data=UserRead.model_validate(current.user))


# 注意：必须注册在 /{user_id} 之前，否则 "me" 会被当作 user_id 匹配
@router.get("/me/permissions", response_model=ResponseSchema[MyPermissionsRead], summary="获取当前用户权限")
async def read_my_permissions(
    current: CurrentUser = Depends(get_current_user),
):
    """返回当前用户的角色与权限码集合，供前端控制菜单/按钮/路由。

    登录即可访问，不挂权限码（理由同 /me）。
    超管返回全部权限码，而不是空集 —— 见 schema 中的说明。
    """
    if current.is_superuser:
        permissions = list(PERMISSION_CODES.keys())
    else:
        permissions = sorted(current.permission_codes)

    return ResponseSchema(data=MyPermissionsRead(
        roles=[r.code for r in current.user.roles],
        permissions=permissions,
        is_superuser=current.is_superuser,
    ))

@router.get("/{user_id}", response_model=ResponseSchema[UserWithRolesRead])
async def get_user(
    user_id: int,
    current: CurrentUser = Depends(require_permission("user:read")),
    svc: UserService = Depends(get_user_service),
):
    user = await svc.get_user(user_id)
    return ResponseSchema(data=UserWithRolesRead.model_validate(user))


@router.get("", response_model=ResponseSchema[list[UserRead]])
async def list_users(
    offset: int = 0,
    limit: int = 100,
    current: CurrentUser = Depends(require_permission("user:read")),
    svc: UserService = Depends(get_user_service),
):
    users = await svc.list_users(offset, limit)
    return ResponseSchema(data=[UserRead.model_validate(u) for u in users])

# PUT	/api/v1/users/{user_id}/roles	给用户分配角色
@router.put("/{user_id}/roles", response_model=ResponseSchema[UserWithRolesRead])
async def user_assign_roles(
    user_id: int,
    roles: UserAssignRoles,
    current: CurrentUser = Depends(require_permission("user:assign-role")),
    svc: UserService = Depends(get_user_service),
):
    user = await svc.assign_roles(user_id, roles.role_ids)
    return ResponseSchema(data=UserWithRolesRead.model_validate(user))


# GET	/api/v1/users/{user_id}/roles	查看用户的角色列表
@router.get("/{user_id}/roles",response_model=ResponseSchema[list[RoleRead]])
async def get_user_roles_list(
    user_id: int,
    current: CurrentUser = Depends(require_permission("user:read")),
    svc: UserService = Depends(get_user_service),
):
    user = await svc.get_user_with_roles(user_id)
    if user.roles:
        return ResponseSchema(data=[RoleRead.model_validate(r) for r in user.roles])
    return ResponseSchema(data=[])


@router.delete("/{user_id}", response_model=ResponseSchema[bool])
async def delete_user(
    user_id: int,
    current: CurrentUser = Depends(require_permission("user:delete")),
    svc: UserService = Depends(get_user_service),
):
    user = await svc.delete_user(user_id)
    return ResponseSchema()
