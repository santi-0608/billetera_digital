from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.enums import Canal, Operacion, Resultado
from app.core.time import limites_dia
from app.modules.audit.models import AuditLog


def registrar(
    db: Session,
    operacion: Operacion,
    resultado: Resultado,
    canal: Canal,
    usuario_id: int | None = None,
    usuario: str | None = None,
    detalle: str | None = None,
) -> None:
    """Guarda el evento de inmediato, para que también quede si la petición luego falla."""
    db.add(
        AuditLog(
            usuario_id=usuario_id,
            usuario=usuario,
            operacion=operacion.value,
            resultado=resultado.value,
            canal=canal.value,
            detalle=(detalle or None) and detalle[:255],
        )
    )
    db.commit()


def consultar(
    db: Session,
    usuario: str | None,
    operacion: str | None,
    desde: date | None,
    hasta: date | None,
    limit: int,
    offset: int,
):
    """RF-06: filtros por usuario, fecha y tipo de operación (días en hora local, TZ_OFFSET_HORAS)."""
    stmt = select(AuditLog)
    if usuario:
        stmt = stmt.where(AuditLog.usuario == usuario.strip().lower())
    if operacion:
        stmt = stmt.where(AuditLog.operacion == operacion)
    ini, fin = limites_dia(desde, hasta)
    if ini:
        stmt = stmt.where(AuditLog.fecha >= ini)
    if fin:
        stmt = stmt.where(AuditLog.fecha < fin)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = db.scalars(stmt.order_by(AuditLog.id.desc()).limit(limit).offset(offset)).all()
    return total, items
