from decimal import Decimal

from sqlalchemy import Boolean, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class TipoProducto(Base):
    __tablename__ = "tipos_producto"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(60), unique=True)
    categoria: Mapped[str] = mapped_column(String(10))  # cuenta | bolsillo
    descripcion: Mapped[str | None] = mapped_column(String(200), nullable=True)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)


class Parametro(Base):
    __tablename__ = "parametros"

    clave: Mapped[str] = mapped_column(String(50), primary_key=True)
    valor: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    descripcion: Mapped[str] = mapped_column(String(200))
    unidad: Mapped[str] = mapped_column(String(20), default="COP")


class EstadoSolicitud(Base):
    __tablename__ = "estados_solicitud"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(40), unique=True)
    final: Mapped[bool] = mapped_column(Boolean, default=False)
    aprobatorio: Mapped[bool] = mapped_column(Boolean, default=False)
    orden: Mapped[int] = mapped_column(Integer, default=0)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
