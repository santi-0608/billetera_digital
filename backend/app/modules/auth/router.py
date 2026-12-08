from fastapi import APIRouter, Response, status

from app.core.deps import CanalDep, CurrentUser, DbDep
from app.modules.auth import service
from app.modules.auth.schemas import (
    LoginIn, PasswordResetConfirm, PasswordResetMessage, PasswordResetRequest, TokenOut,
)
from app.modules.users import service as users_service
from app.modules.users.schemas import RegistroIn, UsuarioOut

router = APIRouter(prefix="/auth", tags=["Autenticación"])


@router.post("/register", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
def registrar(body: RegistroIn, db: DbDep, canal: CanalDep):
    """RF-27: autorregistro. Queda como asociado con afiliación pendiente."""
    return users_service.registrar(db, body, canal)


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, db: DbDep, canal: CanalDep):
    return service.login(db, body, canal)


@router.post("/password-reset/request", response_model=PasswordResetMessage, status_code=status.HTTP_202_ACCEPTED)
def solicitar_recuperacion(body: PasswordResetRequest, db: DbDep):
    return service.solicitar_recuperacion(db, body)


@router.post("/password-reset/confirm", response_model=PasswordResetMessage)
def confirmar_recuperacion(body: PasswordResetConfirm, db: DbDep, canal: CanalDep):
    return service.confirmar_recuperacion(db, body, canal)


@router.post("/refresh", response_model=TokenOut)
def refrescar(user: CurrentUser):
    return service.refrescar(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(user: CurrentUser, db: DbDep, canal: CanalDep):
    """El cliente descarta el token; aquí se deja constancia en la auditoría."""
    service.logout(db, user, canal)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", response_model=UsuarioOut)
def me(user: CurrentUser):
    return user
