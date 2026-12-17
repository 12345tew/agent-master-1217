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


def test_current_user_carries_the_permission_set():
    user = _user()
    current = CurrentUser(user=user, permission_codes=get_user_permission_codes(user))
    assert current.permission_codes == {"a:read", "a:create"}
