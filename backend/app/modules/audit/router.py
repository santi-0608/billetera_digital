from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.core.deps import DbDep, require_roles
from app.core.enums import Rol
from app.modules.audit import service
from app.modules.audit.schemas import AuditList
from app.modules.users.models import User

router = APIRouter(prefix="/auditoria", tags=["Auditoría"])
AdminDep = Annotated[User, Depends(require_roles(Rol.ADMINISTRADOR))]


@router.get("", response_model=AuditList)
def consultar(
    db: DbDep,
    _admin: AdminDep,
    usuario: str | None = None,
    operacion: str | None = None,
    desde: date | None = None,
    hasta: date | None = None,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    """RF-06: consulta del registro de auditoría."""
    total, items = service.consultar(db, usuario, operacion, desde, hasta, limit, offset)
    return {"total": total, "items": items}
