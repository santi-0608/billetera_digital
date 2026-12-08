from datetime import datetime

from pydantic import BaseModel, Field

from app.core.enums import Categoria, EstadoCuenta
from app.core.schemas import Money


class CuentaOut(BaseModel):
    id: int
    numero: str
    nombre: str
    categoria: Categoria
    tipo_producto_id: int
    tipo_producto: str
    saldo: Money
    estado: EstadoCuenta
    creado_en: datetime


class CuentaIn(BaseModel):
    tipo_producto_id: int
    nombre: str = Field(min_length=2, max_length=60)


def cuenta_out(c) -> CuentaOut:
    return CuentaOut(
        id=c.id, numero=c.numero, nombre=c.nombre, categoria=c.tipo_producto.categoria,
        tipo_producto_id=c.tipo_producto_id, tipo_producto=c.tipo_producto.nombre,
        saldo=c.saldo, estado=c.estado, creado_en=c.creado_en,
    )
