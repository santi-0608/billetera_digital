from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.modules.notificaciones.models import Notificacion


def crear(db: Session, usuario_id: int, titulo: str, mensaje: str, tipo: str) -> None:
    """RF-22. No hace commit: se guarda junto con la operación que la genera."""
    db.add(Notificacion(usuario_id=usuario_id, titulo=titulo[:120], mensaje=mensaje[:300], tipo=tipo))


def listar(db: Session, usuario_id: int, solo_no_leidas: bool):
    base = select(Notificacion).where(Notificacion.usuario_id == usuario_id)
    no_leidas = db.scalar(
        select(func.count()).select_from(Notificacion).where(
            Notificacion.usuario_id == usuario_id, Notificacion.leida.is_(False)
        )
    ) or 0
    stmt = base.where(Notificacion.leida.is_(False)) if solo_no_leidas else base
    items = db.scalars(stmt.order_by(Notificacion.fecha.desc(), Notificacion.id.desc()).limit(100)).all()
    return {"total": len(items), "no_leidas": no_leidas, "items": items}


def marcar_leida(db: Session, usuario_id: int, notificacion_id: int) -> Notificacion:
    n = db.get(Notificacion, notificacion_id)
    if n is None or n.usuario_id != usuario_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Notificación no encontrada")
    n.leida = True
    db.commit()
    return n


def marcar_todas(db: Session, usuario_id: int) -> None:
    db.execute(
        update(Notificacion)
        .where(Notificacion.usuario_id == usuario_id, Notificacion.leida.is_(False))
        .values(leida=True)
    )
    db.commit()
