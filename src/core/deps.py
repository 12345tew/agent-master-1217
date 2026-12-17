from dataclasses import dataclass, field

from fastapi import Depends
from fastapi.params import Query
from sqlalchemy.ext.asyncio import AsyncSession
from src.infra.database import get_db
from src.core.exceptions import BizException
from src.utils.jwt_utils import verify_jwt, oauth2_scheme
from src.modules.user.model import User


@dataclass
class CurrentUser:
    """当前登录用户的请求上下文。

    权限集在 get_current_user 中一次性算好并随请求传递，避免每个依赖重复计算。
    注意 permission_codes 对超管是**空集** —— 超管能力由 is_superuser 表达，
    对外暴露时（如 /users/me/permissions）需要单独展开，见 PROJECT_SPEC_V2 §2.5.3。
    """

    user: User
    permission_codes: set[str] = field(default_factory=set)

    @property
    def id(self) -> int:
        return self.user.id

    @property
    def is_superuser(self) -> bool:
        return bool(self.user.is_superuser)


# oauth2_scheme  是  fastapi 自带的功能，从 Authorization 头中提取 bearer 开头的 token
# 以后前端发送请求；
# GET xxx
# Authorization: Bearer <你的令牌>

# 根据 token 的用户id ，查询用户的详细信息，并组装带权限集的请求上下文
async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> CurrentUser:
    """从 JWT token 中解析当前登录用户及其权限集，用于保护接口"""
    try:
        payload = verify_jwt(token)
        user_id = int(payload.get("sub"))
    except Exception as e:
        print(f"token 校验失败: {e}")
        raise BizException(code=401, message="未登录或 token 已过期")

    user = await db.get(User, user_id)
    if not user:
        raise BizException(code=401, message="用户不存在")
    if not user.is_active:
        raise BizException(code=401, message="账号已被禁用")

    # 函数内导入：permissions 模块依赖本模块的 CurrentUser，模块级导入会形成循环
    from src.core.permissions import get_user_permission_codes

    return CurrentUser(user=user, permission_codes=get_user_permission_codes(user))


# api/v1/users?page=1&page_size=10&keyword=张三
# select * from users where name like '%张三%' limit 20,10
class PageParams:
    """通用分页参数，通过 Depends 注入到接口中"""

    def __init__(
        self,
        page: int = Query(1, ge=1, description="页码，从1开始"),
        page_size: int = Query(10, ge=1, le=100, description="每页条数"),
        keyword: str | None = Query(None, description="搜索关键词"),
    ):
        self.page = page
        self.page_size = page_size
        self.keyword = keyword

    # 动态计算 offset 值，用于 SQL 查询中的 LIMIT 子句
    @property
    def offset(self) -> int:
        """计算 SQL OFFSET"""
        return (self.page - 1) * self.page_size
