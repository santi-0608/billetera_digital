from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.core.deps import CanalDep, DbDep, require_roles
from app.core.enums import Rol
from app.modules.users import service
from app.modules.users.models import User
from app.modules.users.schemas import CambioEstadoIn, CambioRolIn, UsuarioList, UsuarioOut

router = APIRouter(prefix="/usuarios", tags=["Usuarios (administrador)"])
AdminDep = Annotated[User, Depends(require_roles(Rol.ADMINISTRADOR))]


@router.get("", response_model=UsuarioList)
def listar(
    db: DbDep,
    _admin: AdminDep,
    q: str | None = None,
    rol: Rol | None = None,
    activo: bool | None = None,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    total, items = service.listar(db, q, rol, activo, limit, offset)
    return {"total": total, "items": items}


@router.get("/{user_id}", response_model=UsuarioOut)
def detalle(user_id: int, db: DbDep, _admin: AdminDep):
    return service.obtener(db, user_id)


@router.patch("/{user_id}/rol", response_model=UsuarioOut)
def cambiar_rol(user_id: int, body: CambioRolIn, db: DbDep, admin: AdminDep, canal: CanalDep):
    """RF-01: asignar y modificar roles."""
    return service.cambiar_rol(db, admin, user_id, body.rol, canal)


@router.patch("/{user_id}/estado", response_model=UsuarioOut)
def cambiar_estado(user_id: int, body: CambioEstadoIn, db: DbDep, admin: AdminDep, canal: CanalDep):
    """RF-02: activar o desactivar usuarios."""
    return service.cambiar_estado(db, admin, user_id, body.activo, canal)
