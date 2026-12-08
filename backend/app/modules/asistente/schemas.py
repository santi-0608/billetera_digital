from typing import Literal

from pydantic import BaseModel, Field


class TurnoIn(BaseModel):
    rol: Literal["usuario", "asistente"]
    texto: str = Field(max_length=2000)


class ConsultaIn(BaseModel):
    mensaje: str = Field(min_length=1, max_length=1000)
    historial: list[TurnoIn] = Field(default_factory=list, max_length=40)


class RespuestaOut(BaseModel):
    respuesta: str
    orientativo: bool = True
    aviso: str


class EstadoOut(BaseModel):
    disponible: bool
