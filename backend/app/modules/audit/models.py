from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, event
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.core.time import utcnow


class AuditLog(Base):
    """RNF-009: registro de auditoría de solo inserción."""

    __tablename__ = "auditoria"

    id: Mapped[int] = mapped_column(primary_key=True)
    fecha: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id"), nullable=True, index=True)
    usuario: Mapped[str | None] = mapped_column(String(30), nullable=True)  # nombre de usuario al momento
    operacion: Mapped[str] = mapped_column(String(40), index=True)
    resultado: Mapped[str] = mapped_column(String(10))
    canal: Mapped[str] = mapped_column(String(10))
    detalle: Mapped[str | None] = mapped_column(String(255), nullable=True)


@event.listens_for(AuditLog, "before_update")
def _bloquear_update(mapper, connection, target):
    raise RuntimeError("Los registros de auditoría no se pueden modificar")


@event.listens_for(AuditLog, "before_delete")
def _bloquear_delete(mapper, connection, target):
    raise RuntimeError("Los registros de auditoría no se pueden eliminar")
