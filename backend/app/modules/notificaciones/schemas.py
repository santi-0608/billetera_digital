from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NotificacionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    titulo: str
    mensaje: str
    tipo: str
    leida: bool
    fecha: datetime


class NotificacionList(BaseModel):
    total: int
    no_leidas: int
    items: list[NotificacionOut]
