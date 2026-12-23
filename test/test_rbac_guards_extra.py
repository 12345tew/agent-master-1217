"""RBAC 守卫补充测试：4 个预置角色全部受保护、超管下限只统计“启用的”超管。"""

import pytest

from src.core.permission_codes import PRESET_ROLE_CODES
from src.modules.user.model import User
from src.utils.password_utils import hash_password


def _admin_headers(seed_rbac) -> dict[str, str]:
    return {"Authorization": f"Bearer {seed_rbac['admin']['token']}"}


@pytest.mark.asyncio
async def test_all_four_preset_roles_cannot_be_deleted(client, seed_rbac):
    headers = _admin_headers(seed_rbac)
    roles = (await client.get("/api/v1/roles/", headers=headers)).json()["data"]
    by_code = {r["code"]: r for r in roles}
    assert set(PRESET_ROLE_CODES) <= set(by_code)

    for code in PRESET_ROLE_CODES:
        resp = await client.delete(f"/api/v1/roles/{by_code[code]['id']}", headers=headers)
        body = resp.json()
        assert body["code"] == 403, f"预置角色 {code} 未被拒绝删除: {body}"
        assert "预置" in body["message"] and "不可删除" in body["message"]

    after = (await client.get("/api/v1/roles/", headers=headers)).json()["data"]
    assert set(PRESET_ROLE_CODES) <= {r["code"] for r in after}


@pytest.mark.asyncio
async def test_inactive_superuser_does_not_satisfy_superuser_floor(
    client, db_session, seed_rbac,
):
    inactive = User(
        username="inactive_su", email="inactive_su@example.com",
        hashed_password=hash_password("123456"),
        is_active=False, is_superuser=True,
    )
    inactive.roles = []
    db_session.add(inactive)
    await db_session.flush()
    await db_session.commit()

    admin_id = seed_rbac["admin"]["user"].id
    resp = await client.delete(f"/api/v1/users/{admin_id}", headers=_admin_headers(seed_rbac))
    body = resp.json()
    assert body["code"] == 403
    assert "超级管理员" in body["message"]

    me = await client.get("/api/v1/users/me", headers=_admin_headers(seed_rbac))
    assert me.json()["code"] == 200


@pytest.mark.asyncio
async def test_second_active_superuser_can_be_deleted(client, db_session, seed_rbac):
    second = User(
        username="second_su", email="second_su@example.com",
        hashed_password=hash_password("123456"),
        is_active=True, is_superuser=True,
    )
    second.roles = []
    db_session.add(second)
    await db_session.flush()
    await db_session.commit()

    resp = await client.delete(
        f"/api/v1/users/{second.id}", headers=_admin_headers(seed_rbac),
    )
    assert resp.json()["code"] == 200
