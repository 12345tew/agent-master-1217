import time
import jwt
import pytest
from src.core.config import get_settings


def test_secret_key_comes_from_settings():
    settings = get_settings()
    assert settings.JWT_SECRET_KEY
    assert len(settings.JWT_SECRET_KEY) >= 32


def test_expire_minutes_defaults_to_30():
    assert get_settings().JWT_EXPIRE_MINUTES == 30


def test_encode_jwt_uses_settings_secret():
    from src.utils.jwt_utils import encode_jwt
    settings = get_settings()
    token = encode_jwt({"sub": "1"})
    payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=["HS256"])
    assert payload["sub"] == "1"


def test_token_expiry_follows_settings(monkeypatch):
    # 有效期写死 30 分钟时，把配置改成 0 会让 token 立即过期
    import importlib
    import src.core.config as config_mod
    get_settings.cache_clear()
    monkeypatch.setenv("JWT_EXPIRE_MINUTES", "0")
    config_mod.get_settings.cache_clear()
    import src.utils.jwt_utils as jwt_mod
    importlib.reload(jwt_mod)
    token = jwt_mod.encode_jwt({"sub": "1"})
    time.sleep(1)
    with pytest.raises(Exception):
        jwt_mod.verify_jwt(token)
    importlib.reload(jwt_mod)
    monkeypatch.undo()
    config_mod.get_settings.cache_clear()
