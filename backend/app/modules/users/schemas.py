import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.enums import Afiliacion, Rol


class RegistroIn(BaseModel):
    """RF-27: cualquier persona crea su propio usuario."""

    nombres: str = Field(min_length=2, max_length=100)
    apellidos: str = Field(min_length=2, max_length=100)
    documento: str = Field(pattern=r"^[A-Za-z0-9]{5,20}$")
    correo: EmailStr
    usuario: str = Field(pattern=r"^[A-Za-z0-9_.]{4,30}$")
    password: str = Field(min_length=8, max_length=128)

    @field_validator("nombres", "apellidos")
    @classmethod
    def _limpiar(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 2:
            raise ValueError("Valor demasiado corto")
        return v

    @field_validator("usuario", "correo")
    @classmethod
    def _minusculas(cls, v: str) -> str:
        return v.lower()

    @field_validator("password")
    @classmethod
    def _password_fuerte(cls, v: str) -> str:
        if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
            raise ValueError("La contraseña debe tener al menos una letra y un número")
        return v


class UsuarioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nombres: str
    apellidos: str
    documento: str
    correo: str
    usuario: str
    rol: Rol
    activo: bool
    afiliacion: Afiliacion
    creado_en: datetime
    ultimo_acceso: datetime | None = None


class UsuarioList(BaseModel):
    total: int
    items: list[UsuarioOut]


class CambioRolIn(BaseModel):
    rol: Rol


class CambioEstadoIn(BaseModel):
    activo: bool
