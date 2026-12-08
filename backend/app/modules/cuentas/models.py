from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.enums import EstadoCuenta
from app.core.time import utcnow


class Cuenta(Base):
    """Cuenta o bolsillo virtual (la categoría la define su tipo de producto)."""

    __tablename__ = "cuentas"
    __table_args__ = (CheckConstraint("saldo >= 0", name="ck_cuentas_saldo_no_negativo"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"), index=True)
    tipo_producto_id: Mapped[int] = mapped_column(ForeignKey("tipos_producto.id"))
    numero: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    nombre: Mapped[str] = mapped_column(String(60))
    saldo: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    estado: Mapped[str] = mapped_column(String(10), default=EstadoCuenta.ACTIVA.value)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    tipo_producto = relationship("TipoProducto")
    titular = relationship("User", foreign_keys=[usuario_id])
