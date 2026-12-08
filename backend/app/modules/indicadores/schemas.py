from datetime import date

from pydantic import BaseModel

from app.core.schemas import Money


class PorEstado(BaseModel):
    estado: str
    cantidad: int


class MovPeriodo(BaseModel):
    cantidad: int
    total_abonos: Money
    total_cargos: Money


class PorDia(BaseModel):
    fecha: date
    abonos: Money
    cargos: Money


class IndicadoresOut(BaseModel):
    desde: date
    hasta: date
    solicitudes_pendientes: int
    solicitudes_por_estado: list[PorEstado]
    movimientos_periodo: MovPeriodo
    asociados_activos: int
    asociados_pendientes_afiliacion: int
    movimientos_por_dia: list[PorDia]
