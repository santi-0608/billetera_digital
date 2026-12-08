from datetime import date

from fastapi import APIRouter, Query

from app.core.deps import AsociadoDep, CanalDep, DbDep, FuncionarioDep
from app.core.enums import Afiliacion
from app.modules.asociados import service
from app.modules.asociados.schemas import AsociadoList, ContactoIn, DatosAsociadoIn, PerfilConCuentasOut, PerfilOut
from app.modules.cuentas import service as cuentas_service
from app.modules.cuentas.schemas import CuentaOut
from app.modules.movimientos import service as mov_service
from app.modules.movimientos.schemas import MovimientoList

perfil_router = APIRouter(prefix="/perfil", tags=["Perfil del asociado"])
router = APIRouter(prefix="/asociados", tags=["Asociados (funcionario)"])


@perfil_router.get("", response_model=PerfilOut)
def mi_perfil(db: DbDep, user: AsociadoDep):
    return service.perfil(db, user)


@perfil_router.patch("/contacto", response_model=PerfilOut)
def actualizar_contacto(body: ContactoIn, db: DbDep, user: AsociadoDep, canal: CanalDep):
    """RF-08: solo datos de contacto; los sensibles van por solicitud (RF-17)."""
    return service.actualizar_contacto(db, user, body.telefono, body.correo, body.direccion, canal)


@router.get("", response_model=AsociadoList)
def listar(
    db: DbDep, _f: FuncionarioDep, q: str | None = None, afiliacion: Afiliacion | None = None,
    limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0),
):
    return service.listar(db, q, afiliacion.value if afiliacion else None, limit, offset)


@router.get("/{user_id}", response_model=PerfilConCuentasOut)
def detalle(user_id: int, db: DbDep, _f: FuncionarioDep):
    return service.obtener(db, user_id)


@router.put("/{user_id}/datos", response_model=PerfilOut)
def guardar_datos(user_id: int, body: DatosAsociadoIn, db: DbDep, f: FuncionarioDep, canal: CanalDep):
    return service.guardar_datos(db, f, user_id, body, canal)


@router.post("/{user_id}/afiliar", response_model=PerfilOut)
def afiliar(user_id: int, db: DbDep, f: FuncionarioDep, canal: CanalDep):
    return service.afiliar(db, f, user_id, canal)


@router.get("/{user_id}/cuentas", response_model=list[CuentaOut])
def cuentas(user_id: int, db: DbDep, _f: FuncionarioDep):
    service._usuario_asociado(db, user_id)
    return cuentas_service.listar_de_usuario(db, user_id)


@router.get("/{user_id}/movimientos", response_model=MovimientoList)
def movimientos(
    user_id: int, db: DbDep, _f: FuncionarioDep, cuenta_id: int | None = None, tipo: str | None = None,
    desde: date | None = None, hasta: date | None = None,
    limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0),
):
    service._usuario_asociado(db, user_id)
    return mov_service.listar(db, user_id, cuenta_id, tipo, desde, hasta, limit, offset)
