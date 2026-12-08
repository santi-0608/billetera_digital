import os

import pytest

os.environ.setdefault("JWT_SECRET", "clave-de-pruebas-clave-de-pruebas-123456")
from app.core import security


def test_hash_y_verificacion():
    h = security.hash_password("Clave1234")
    assert h != "Clave1234" and h.startswith("scrypt$")
    assert security.verify_password("Clave1234", h)
    assert not security.verify_password("otra", h)


def test_hash_con_sal_distinta():
    assert security.hash_password("x1234567") != security.hash_password("x1234567")


def test_hash_corrupto_no_verifica():
    assert not security.verify_password("a", "basura")


def test_token_ida_y_vuelta():
    token, seg = security.create_access_token(7, "administrador")
    p = security.decode_token(token)
    assert p["sub"] == "7" and p["rol"] == "administrador" and seg > 0


def test_token_manipulado():
    token, _ = security.create_access_token(1, "asociado")
    with pytest.raises(security.TokenError):
        security.decode_token(token[:-2] + "xx")


def test_token_expirado(monkeypatch):
    from app.core import config

    s = config.get_settings()
    monkeypatch.setattr(config, "get_settings", lambda: type(s)(**{**s.__dict__, "token_minutes": -1}))
    monkeypatch.setattr(security, "get_settings", config.get_settings)
    token, _ = security.create_access_token(1, "asociado")
    with pytest.raises(security.TokenError):
        security.decode_token(token)
