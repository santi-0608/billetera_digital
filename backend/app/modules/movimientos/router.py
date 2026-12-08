from datetime import date

from fastapi import APIRouter, Query

from app.core.deps import AsociadoDep, CanalDep, DbDep, FuncionarioDep
from app.modules.movimientos import service, transferencias
from app.modules.movimientos.schemas import (
    MovimientoIn, MovimientoList, MovimientoOut, TransferenciaConfirmadaIn, TransferenciaIn,
    TransferenciaList, TransferenciaOut, ValidacionOut,
)

router = APIRouter(tags=["Movimientos y transferencias"])


@router.get("/movimientos", response_model=MovimientoList)
def historial(
    db: DbDep, user: AsociadoDep, cuenta_id: int | None = None, tipo: str | None = None,
    desde: date | None = None, hasta: date | None = None,
    limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0),
):
    """RF-15: historial propio filtrable por fecha, tipo y cuenta."""
    return service.listar(db, user.id, cuenta_id, tipo, desde, hasta, limit, offset)


@router.post("/movimientos", response_model=MovimientoOut, status_code=201)
def registrar(body: MovimientoIn, db: DbDep, funcionario: FuncionarioDep, canal: CanalDep):
    """RF-11: el funcionario registra abonos, cargos y ajustes simulados."""
    return service.registrar(db, funcionario, body, canal)


@router.post("/transferencias/validar", response_model=ValidacionOut)
def validar(body: TransferenciaIn, db: DbDep, user: AsociadoDep):
    return transferencias.validar(db, user, body)


@router.post("/transferencias", response_model=TransferenciaOut)
def transferir(body: TransferenciaConfirmadaIn, db: DbDep, user: AsociadoDep, canal: CanalDep):
    """RF-12/13/14: ejecuta (o rechaza con motivo) una transferencia ya confirmada."""
    return transferencias.ejecutar(db, user, body, canal)


@router.get("/transferencias", response_model=TransferenciaList)
def mis_transferencias(db: DbDep, user: AsociadoDep):
    return transferencias.listar(db, user)
