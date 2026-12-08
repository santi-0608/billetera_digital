from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.time import utcnow


class Solicitud(Base):
    __tablename__ = "solicitudes"

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"), index=True)
    tipo: Mapped[str] = mapped_column(String(25), index=True)
    asunto: Mapped[str] = mapped_column(String(150))
    descripcion: Mapped[str] = mapped_column(Text)
    estado_id: Mapped[int] = mapped_column(ForeignKey("estados_solicitud.id"), index=True)
    cuenta_id: Mapped[int | None] = mapped_column(ForeignKey("cuentas.id"), nullable=True)
    responsable_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id"), nullable=True, index=True)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    actualizado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    solicitante = relationship("User", foreign_keys=[usuario_id], lazy="joined")
    responsable = relationship("User", foreign_keys=[responsable_id], lazy="joined")
    estado = relationship("EstadoSolicitud", lazy="joined")
    cuenta = relationship("Cuenta", lazy="joined")
    adjuntos = relationship("SolicitudAdjunto", order_by="SolicitudAdjunto.id", lazy="selectin")
    historial = relationship("SolicitudHistorial", order_by="SolicitudHistorial.id", lazy="selectin")


class SolicitudAdjunto(Base):
    """Soporte simulado: solo se guarda el nombre y el tamaño, no el contenido."""

    __tablename__ = "solicitud_adjuntos"

    id: Mapped[int] = mapped_column(primary_key=True)
    solicitud_id: Mapped[int] = mapped_column(ForeignKey("solicitudes.id"), index=True)
    nombre: Mapped[str] = mapped_column(String(150))
    tamano_kb: Mapped[int] = mapped_column(Integer)


class SolicitudHistorial(Base):
    __tablename__ = "solicitud_historial"

    id: Mapped[int] = mapped_column(primary_key=True)
    solicitud_id: Mapped[int] = mapped_column(ForeignKey("solicitudes.id"), index=True)
    fecha: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id"), nullable=True)
    estado: Mapped[str] = mapped_column(String(40))
    comentario: Mapped[str | None] = mapped_column(String(300), nullable=True)

    usuario = relationship("User", lazy="joined")
