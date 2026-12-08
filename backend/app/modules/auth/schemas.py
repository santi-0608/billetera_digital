import re

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.modules.users.schemas import UsuarioOut


class LoginIn(BaseModel):
    usuario: str = Field(min_length=1, max_length=30)
    password: str = Field(min_length=1, max_length=128)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # segundos
    usuario: UsuarioOut


class PasswordResetRequest(BaseModel):
    correo: EmailStr


class PasswordResetConfirm(BaseModel):
    correo: EmailStr
    codigo: str = Field(pattern=r"^\d{6}$")
    nueva_contrasena: str = Field(min_length=8, max_length=128)

    @field_validator("nueva_contrasena")
    @classmethod
    def _contrasena_fuerte(cls, value: str) -> str:
        if not re.search(r"[A-Za-z]", value) or not re.search(r"\d", value):
            raise ValueError("La contraseña debe tener al menos una letra y un número")
        return value


class PasswordResetMessage(BaseModel):
    mensaje: str
