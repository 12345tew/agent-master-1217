import pytest


@pytest.mark.asyncio
async def test_client_and_seed_available(client, seed_rbac):
    assert seed_rbac["admin"]["token"]
    assert seed_rbac["viewer1"]["token"]
    resp = await client.get("/health")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_seed_creates_three_accounts_with_distinct_roles(client, seed_rbac):
    assert seed_rbac["admin"]["user"].is_superuser is True
    assert seed_rbac["admin"]["role"].code == "super_admin"
    assert seed_rbac["operator1"]["role"].code == "operator"
    assert seed_rbac["viewer1"]["role"].code == "viewer"


def test_protected_routes_excludes_public_endpoints():
    from test.conftest import protected_routes, PUBLIC_ENDPOINTS

    routes = set(protected_routes())
    for public in PUBLIC_ENDPOINTS:
        assert public not in routes
    assert ("/api/v1/auth/login", "POST") not in routes
