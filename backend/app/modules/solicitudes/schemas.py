from datetime import datetime

from pydantic import BaseModel, Field, model_validator

from app.core.enums import TipoSolicitud


class AdjuntoIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=150)
    tamano_kb: int = Field(ge=0, le=10_240_000)


class SolicitudIn(BaseModel):
    tipo: TipoSolicitud
    asunto: str = Field(min_length=3, max_length=150)
    descripcion: str = Field(min_length=5, max_length=2000)
    cuenta_id: int | None = None
    adjuntos: list[AdjuntoIn] = Field(default_factory=list, max_length=10)

    @model_validator(mode="after")
    def _bloqueo_o_desbloqueo_requiere_cuenta(self):
        if self.tipo in (TipoSolicitud.BLOQUEO, TipoSolicitud.DESBLOQUEO) and self.cuenta_id is None:
            raise ValueError("La solicitud debe indicar la cuenta")
        return self


class CambioEstadoIn(BaseModel):
    estado_id: int
    comentario: str | None = Field(default=None, max_length=300)


class ReasignarIn(BaseModel):
    responsable_id: int


class PersonaRef(BaseModel):
    id: int
    usuario: str
    nombre: str
    documento: str | None = None


class EstadoRef(BaseModel):
    id: int
    nombre: str
    final: bool


class AdjuntoOut(BaseModel):
    id: int
    nombre: str
    tamano_kb: int


class HistorialOut(BaseModel):
    fecha: datetime
    usuario: str | None
    estado: str
    comentario: str | None


class SolicitudOut(BaseModel):
    id: int
    tipo: TipoSolicitud
    asunto: str
    descripcion: str
    estado: EstadoRef
    cuenta_id: int | None
    cuenta_numero: str | None
    responsable: PersonaRef | None
    solicitante: PersonaRef
    creado_en: datetime
    actualizado_en: datetime
    adjuntos: list[AdjuntoOut]
    historial: list[HistorialOut]


class SolicitudList(BaseModel):
    total: int
    items: list[SolicitudOut]
