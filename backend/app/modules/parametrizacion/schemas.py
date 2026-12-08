from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.core.enums import Categoria
from app.core.schemas import Money


class TipoProductoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nombre: str
    categoria: Categoria
    descripcion: str | None
    activo: bool


class TipoProductoIn(BaseModel):
    nombre: str = Field(min_length=2, max_length=60)
    categoria: Categoria
    descripcion: str | None = Field(default=None, max_length=200)


class TipoProductoPatch(BaseModel):
    nombre: str | None = Field(default=None, min_length=2, max_length=60)
    descripcion: str | None = Field(default=None, max_length=200)
    activo: bool | None = None


class ParametroOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    clave: str
    valor: Money
    descripcion: str
    unidad: str


class ParametroIn(BaseModel):
    valor: Decimal = Field(gt=0, max_digits=14, decimal_places=2)


class EstadoSolicitudOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nombre: str
    final: bool
    aprobatorio: bool
    orden: int
    activo: bool


class EstadoSolicitudIn(BaseModel):
    nombre: str = Field(min_length=3, max_length=40)
    final: bool = False
    aprobatorio: bool = False


class EstadoSolicitudPatch(BaseModel):
    nombre: str | None = Field(default=None, min_length=3, max_length=40)
    activo: bool | None = None
    orden: int | None = Field(default=None, ge=0, le=999)
