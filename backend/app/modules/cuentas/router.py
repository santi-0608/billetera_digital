from datetime import date

from fastapi import APIRouter

from app.core.deps import AsociadoDep, CanalDep, CurrentUser, DbDep
from app.modules.cuentas import service
from app.modules.cuentas.schemas import CuentaIn, CuentaOut
from app.modules.movimientos import service as mov_service
from app.modules.movimientos.schemas import ExtractoOut

router = APIRouter(prefix="/cuentas", tags=["Cuentas y bolsillos"])


@router.get("", response_model=list[CuentaOut])
def mis_cuentas(db: DbDep, user: AsociadoDep):
    """RF-10: cuentas y bolsillos del asociado con saldo y estado."""
    return service.listar_de_usuario(db, user.id)


@router.post("", response_model=CuentaOut, status_code=201)
def crear(body: CuentaIn, db: DbDep, user: AsociadoDep, canal: CanalDep):
    """RF-09: el asociado afiliado crea sus cuentas y bolsillos."""
    return service.crear(db, user, body.tipo_producto_id, body.nombre, canal)


@router.get("/{cuenta_id}/extracto", response_model=ExtractoOut)
def extracto(cuenta_id: int, desde: date, hasta: date, db: DbDep, user: CurrentUser):
    """RF-16: el asociado ve el de sus cuentas; el funcionario, el de cualquier asociado."""
    return mov_service.extracto(db, user, cuenta_id, desde, hasta)
