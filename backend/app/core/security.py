"""Hash de contraseñas (scrypt, solo librería estándar) y tokens JWT (RNF-001)."""
import base64
import hashlib
import hmac
import os
import uuid
from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import get_settings

# Parámetros scrypt recomendados por OWASP: N=2^15, r=8, p=3
_N, _R, _P = 2**15, 8, 3
_MAXMEM = 256 * 1024 * 1024


def _b64(b: bytes) -> str:
    return base64.b64encode(b).decode("ascii")


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=_N, r=_R, p=_P, dklen=32, maxmem=_MAXMEM)
    return f"scrypt${_N}${_R}${_P}${_b64(salt)}${_b64(digest)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt, digest = stored.split("$")
        if scheme != "scrypt":
            return False
        expected = base64.b64decode(digest)
        calc = hashlib.scrypt(
            password.encode("utf-8"),
            salt=base64.b64decode(salt),
            n=int(n), r=int(r), p=int(p),
            dklen=len(expected), maxmem=_MAXMEM,
        )
        return hmac.compare_digest(calc, expected)
    except (ValueError, TypeError):
        return False


_dummy_hash: str | None = None


def verify_dummy(password: str) -> None:
    """Gasta el mismo tiempo cuando el usuario no existe (evita revelar usuarios por tiempo de respuesta)."""
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = hash_password("dummy-password")
    verify_password(password, _dummy_hash)


class TokenError(Exception):
    pass


def create_access_token(user_id: int, rol: str) -> tuple[str, int]:
    """Devuelve (token, segundos de vigencia)."""
    s = get_settings()
    now = datetime.now(timezone.utc)
    exp = now + timedelta(minutes=s.token_minutes)
    payload = {"sub": str(user_id), "rol": rol, "iat": now, "exp": exp, "jti": uuid.uuid4().hex}
    return jwt.encode(payload, s.jwt_secret, algorithm=s.jwt_algorithm), s.token_minutes * 60


def decode_token(token: str) -> dict:
    s = get_settings()
    try:
        return jwt.decode(
            token, s.jwt_secret, algorithms=[s.jwt_algorithm], options={"require": ["exp", "sub"]}
        )
    except jwt.PyJWTError as exc:
        raise TokenError(str(exc)) from exc
