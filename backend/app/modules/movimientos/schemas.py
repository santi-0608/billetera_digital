from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field, model_validator

from app.core.enums import EstadoCuenta, TipoMovimiento
from app.core.schemas import Money


class MovimientoOut(BaseModel):
    id: int
    cuenta_id: int
    cuenta_numero: str
    cuenta_nombre: str
    tipo: TipoMovimiento
    monto: Money  # con signo
    saldo_posterior: Money
    concepto: str
    categoria: str | None
    fecha: datetime
    responsable: str | None
    contraparte: str | None


class MovimientoList(BaseModel):
    total: int
    items: list[MovimientoOut]


class MovimientoIn(BaseModel):
    """RF-11: abonos, cargos y ajustes simulados. El responsable es el funcionario autenticado."""

    cuenta_id: int
    tipo: TipoMovimiento
    monto: Decimal = Field(max_digits=14, decimal_places=2)
    concepto: str = Field(min_length=3, max_length=200)
    categoria: str | None = Field(default=None, max_length=40)

    @model_validator(mode="after")
    def _coherencia(self):
        if self.tipo not in (TipoMovimiento.ABONO, TipoMovimiento.CARGO, TipoMovimiento.AJUSTE):
            raise ValueError("El tipo debe ser abono, cargo o ajuste")
        if self.tipo == TipoMovimiento.AJUSTE:
            if self.monto == 0:
                raise ValueError("El ajuste no puede ser cero")
        elif self.monto <= 0:
            raise ValueError("El monto debe ser mayor que cero")
        return self


class ExtractoOut(BaseModel):
    titular: dict
    cuenta: dict
    desde: date
    hasta: date
    saldo_inicial: Money
    total_abonos: Money
    total_cargos: Money  # valor absoluto
    saldo_final: Money
    movimientos: list[MovimientoOut]


class TransferenciaIn(BaseModel):
    cuenta_origen_id: int
    numero_destino: str = Field(pattern=r"^[0-9]{6,20}$")
    monto: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    concepto: str | None = Field(default=None, max_length=200)


class TransferenciaConfirmadaIn(TransferenciaIn):
    confirmar: bool = False


class _Origen(BaseModel):
    id: int
    numero: str
    nombre: str
    saldo: Money


class _Destino(BaseModel):
    numero: str
    titular: str
    estado: EstadoCuenta


class ValidacionOut(BaseModel):
    valida: bool
    motivo: str | None
    monto: Money
    origen: _Origen | None
    destino: _Destino | None
    limite_por_operacion: Money


class TransferenciaOut(BaseModel):
    id: int
    estado: str
    motivo: str | None
    monto: Money
    concepto: str | None
    origen_numero: str
    destino_numero: str
    destino_titular: str
    fecha: datetime


class TransferenciaList(BaseModel):
    total: int
    items: list[TransferenciaOut]
