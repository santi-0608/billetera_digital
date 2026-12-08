from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    fecha: datetime
    usuario_id: int | None
    usuario: str | None
    operacion: str
    resultado: str
    canal: str
    detalle: str | None


class AuditList(BaseModel):
    total: int
    items: list[AuditOut]
