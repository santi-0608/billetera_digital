from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.core.enums import Afiliacion, Rol
from app.core.time import utcnow


class User(Base):
    __tablename__ = "usuarios"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombres: Mapped[str] = mapped_column(String(100))
    apellidos: Mapped[str] = mapped_column(String(100))
    documento: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    correo: Mapped[str] = mapped_column(String(150), unique=True)
    usuario: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    rol: Mapped[str] = mapped_column(String(20), default=Rol.ASOCIADO.value)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    intentos_login_fallidos: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"), nullable=False)
    login_bloqueado: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("0"), nullable=False)
    afiliacion: Mapped[str] = mapped_column(String(20), default=Afiliacion.PENDIENTE.value)
    creado_en: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    ultimo_acceso: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
