"""Dependencias comunes: sesión, canal, usuario autenticado y control de roles (RS-02)."""
from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.enums import Canal, Rol
from app.core.security import TokenError, decode_token
from app.modules.users.models import User

_bearer = HTTPBearer(auto_error=False)
_NO_AUTH = HTTPException(
    status.HTTP_401_UNAUTHORIZED, "Sesión no válida o expirada", headers={"WWW-Authenticate": "Bearer"}
)

DbDep = Annotated[Session, Depends(get_db)]


def get_canal(x_canal: Annotated[str, Header()] = "web") -> Canal:
    """Los clientes indican su canal con la cabecera X-Canal: web | movil."""
    try:
        return Canal(x_canal.lower())
    except ValueError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "X-Canal debe ser 'web' o 'movil'")


CanalDep = Annotated[Canal, Depends(get_canal)]


def get_current_user(
    creds: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)], db: DbDep
) -> User:
    if creds is None:
        raise _NO_AUTH
    try:
        payload = decode_token(creds.credentials)
        user = db.get(User, int(payload["sub"]))
    except (TokenError, ValueError):
        raise _NO_AUTH
    # El rol y el estado se toman de la BD: un usuario desactivado pierde el acceso de inmediato (RF-02).
    if user is None or not user.activo:
        raise _NO_AUTH
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_roles(*roles: Rol):
    permitidos = {r.value for r in roles}

    def checker(user: CurrentUser) -> User:
        if user.rol not in permitidos:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "No tiene permisos para esta operación")
        return user

    return checker


AsociadoDep = Annotated[User, Depends(require_roles(Rol.ASOCIADO))]
FuncionarioDep = Annotated[User, Depends(require_roles(Rol.FUNCIONARIO))]
AdminDep = Annotated[User, Depends(require_roles(Rol.ADMINISTRADOR))]
PersonalDep = Annotated[User, Depends(require_roles(Rol.FUNCIONARIO, Rol.ADMINISTRADOR))]
