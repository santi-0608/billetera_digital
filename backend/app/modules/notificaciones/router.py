from fastapi import APIRouter, Response, status

from app.core.deps import CurrentUser, DbDep
from app.modules.notificaciones import service
from app.modules.notificaciones.schemas import NotificacionList, NotificacionOut

router = APIRouter(prefix="/notificaciones", tags=["Notificaciones"])


@router.get("", response_model=NotificacionList)
def listar(db: DbDep, user: CurrentUser, solo_no_leidas: bool = False):
    """RF-23: consultar notificaciones propias."""
    return service.listar(db, user.id, solo_no_leidas)


@router.post("/leer-todas", status_code=status.HTTP_204_NO_CONTENT)
def leer_todas(db: DbDep, user: CurrentUser):
    service.marcar_todas(db, user.id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/{notificacion_id}/leida", response_model=NotificacionOut)
def leida(notificacion_id: int, db: DbDep, user: CurrentUser):
    return service.marcar_leida(db, user.id, notificacion_id)
