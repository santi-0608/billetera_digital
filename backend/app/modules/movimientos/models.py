from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.time import utcnow


class Transferencia(Base):
    __tablename__ = "transferencias"

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"), index=True)
    cuenta_origen_id: Mapped[int] = mapped_column(ForeignKey("cuentas.id"))
    cuenta_destino_id: Mapped[int | None] = mapped_column(ForeignKey("cuentas.id"), nullable=True)
    numero_destino: Mapped[str] = mapped_column(String(20))
    monto: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    concepto: Mapped[str | None] = mapped_column(String(200), nullable=True)
    estado: Mapped[str] = mapped_column(String(10))  # exitosa | rechazada
    motivo: Mapped[str | None] = mapped_column(String(200), nullable=True)
    fecha: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    origen = relationship("Cuenta", foreign_keys=[cuenta_origen_id])
    destino = relationship("Cuenta", foreign_keys=[cuenta_destino_id])


class Movimiento(Base):
    """Movimiento con signo: monto > 0 abona a la cuenta, monto < 0 carga."""

    __tablename__ = "movimientos"

    id: Mapped[int] = mapped_column(primary_key=True)
    cuenta_id: Mapped[int] = mapped_column(ForeignKey("cuentas.id"), index=True)
    tipo: Mapped[str] = mapped_column(String(25), index=True)
    monto: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    saldo_posterior: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    concepto: Mapped[str] = mapped_column(String(200))
    categoria: Mapped[str | None] = mapped_column(String(40), nullable=True)
    fecha: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    responsable_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id"), nullable=True)
    transferencia_id: Mapped[int | None] = mapped_column(ForeignKey("transferencias.id"), nullable=True)
    contraparte: Mapped[str | None] = mapped_column(String(120), nullable=True)

    cuenta = relationship("Cuenta")
    responsable = relationship("User", foreign_keys=[responsable_id])
