from fastapi import APIRouter

from app.core.deps import AdminDep, CanalDep, CurrentUser, DbDep
from app.core.enums import Rol
from app.modules.parametrizacion import service
from app.modules.parametrizacion.schemas import (
    EstadoSolicitudIn, EstadoSolicitudOut, EstadoSolicitudPatch, ParametroIn, ParametroOut,
    TipoProductoIn, TipoProductoOut, TipoProductoPatch,
)

router = APIRouter(tags=["Parametrización"])


@router.get("/tipos-producto", response_model=list[TipoProductoOut])
def tipos(db: DbDep, user: CurrentUser, todos: bool = False):
    """Cualquier usuario ve los tipos activos; solo el administrador puede pedir todos."""
    return service.listar_tipos(db, todos and user.rol == Rol.ADMINISTRADOR.value)


@router.post("/tipos-producto", response_model=TipoProductoOut, status_code=201)
def crear_tipo(body: TipoProductoIn, db: DbDep, admin: AdminDep, canal: CanalDep):
    return service.crear_tipo(db, admin, body.nombre, body.categoria.value, body.descripcion, canal)


@router.patch("/tipos-producto/{tipo_id}", response_model=TipoProductoOut)
def editar_tipo(tipo_id: int, body: TipoProductoPatch, db: DbDep, admin: AdminDep, canal: CanalDep):
    return service.editar_tipo(db, admin, tipo_id, body.model_dump(exclude_unset=True), canal)


@router.get("/parametros", response_model=list[ParametroOut])
def parametros(db: DbDep, _admin: AdminDep):
    return service.listar_parametros(db)


@router.put("/parametros/{clave}", response_model=ParametroOut)
def guardar_parametro(clave: str, body: ParametroIn, db: DbDep, admin: AdminDep, canal: CanalDep):
    return service.guardar_parametro(db, admin, clave, body.valor, canal)


@router.get("/estados-solicitud", response_model=list[EstadoSolicitudOut])
def estados(db: DbDep, user: CurrentUser, todos: bool = False):
    return service.listar_estados(db, todos and user.rol == Rol.ADMINISTRADOR.value)


@router.post("/estados-solicitud", response_model=EstadoSolicitudOut, status_code=201)
def crear_estado(body: EstadoSolicitudIn, db: DbDep, admin: AdminDep, canal: CanalDep):
    return service.crear_estado(db, admin, body.nombre, body.final, body.aprobatorio, canal)


@router.patch("/estados-solicitud/{estado_id}", response_model=EstadoSolicitudOut)
def editar_estado(estado_id: int, body: EstadoSolicitudPatch, db: DbDep, admin: AdminDep, canal: CanalDep):
    return service.editar_estado(db, admin, estado_id, body.model_dump(exclude_unset=True), canal)
