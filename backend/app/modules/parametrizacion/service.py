"""RF-03: tipos de producto, límites simulados y estados de solicitud."""
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.enums import Canal, Operacion, Resultado
from app.modules.audit import service as audit
from app.modules.parametrizacion.models import EstadoSolicitud, Parametro, TipoProducto
from app.modules.users.models import User


# ---------- lectura usada por otros módulos ----------
def valor_parametro(db: Session, clave: str, defecto: Decimal) -> Decimal:
    p = db.get(Parametro, clave)
    return p.valor if p else defecto


# ---------- tipos de producto ----------
def listar_tipos(db: Session, todos: bool) -> list[TipoProducto]:
    stmt = select(TipoProducto).order_by(TipoProducto.id)
    if not todos:
        stmt = stmt.where(TipoProducto.activo.is_(True))
    return list(db.scalars(stmt))


def crear_tipo(db: Session, actor: User, nombre: str, categoria: str, descripcion: str | None, canal: Canal):
    nombre = nombre.strip()
    if db.scalar(select(TipoProducto.id).where(func.lower(TipoProducto.nombre) == nombre.lower())):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un tipo de producto con ese nombre")
    t = TipoProducto(nombre=nombre, categoria=categoria, descripcion=descripcion, activo=True)
    db.add(t)
    db.commit()
    audit.registrar(db, Operacion.PARAMETRIZACION, Resultado.EXITOSO, canal, actor.id, actor.usuario,
                    f"tipo de producto creado: {t.nombre}")
    return t


def editar_tipo(db: Session, actor: User, tipo_id: int, datos: dict, canal: Canal):
    t = db.get(TipoProducto, tipo_id)
    if t is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Tipo de producto no encontrado")
    if datos.get("nombre"):
        nuevo = datos["nombre"].strip()
        otro = db.scalar(select(TipoProducto.id).where(func.lower(TipoProducto.nombre) == nuevo.lower(), TipoProducto.id != t.id))
        if otro:
            raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un tipo de producto con ese nombre")
        t.nombre = nuevo
    if "descripcion" in datos:
        t.descripcion = datos["descripcion"]
    if datos.get("activo") is not None:
        t.activo = datos["activo"]
    db.commit()
    audit.registrar(db, Operacion.PARAMETRIZACION, Resultado.EXITOSO, canal, actor.id, actor.usuario,
                    f"tipo de producto editado: {t.nombre}")
    return t


# ---------- parámetros (límites simulados) ----------
def listar_parametros(db: Session) -> list[Parametro]:
    return list(db.scalars(select(Parametro).order_by(Parametro.clave)))


def guardar_parametro(db: Session, actor: User, clave: str, valor: Decimal, canal: Canal) -> Parametro:
    p = db.get(Parametro, clave)
    if p is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Parámetro no encontrado")
    anterior = p.valor
    p.valor = valor
    db.commit()
    audit.registrar(db, Operacion.PARAMETRIZACION, Resultado.EXITOSO, canal, actor.id, actor.usuario,
                    f"{clave}: {anterior} -> {valor}")
    return p


# ---------- estados de solicitud ----------
def listar_estados(db: Session, todos: bool) -> list[EstadoSolicitud]:
    stmt = select(EstadoSolicitud).order_by(EstadoSolicitud.orden, EstadoSolicitud.id)
    if not todos:
        stmt = stmt.where(EstadoSolicitud.activo.is_(True))
    return list(db.scalars(stmt))


def crear_estado(db: Session, actor: User, nombre: str, final: bool, aprobatorio: bool, canal: Canal):
    nombre = nombre.strip().lower()
    if db.scalar(select(EstadoSolicitud.id).where(EstadoSolicitud.nombre == nombre)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un estado con ese nombre")
    if aprobatorio and not final:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Un estado aprobatorio debe ser final")
    orden = (db.scalar(select(func.max(EstadoSolicitud.orden))) or 0) + 1
    e = EstadoSolicitud(nombre=nombre, final=final, aprobatorio=aprobatorio, orden=orden, activo=True)
    db.add(e)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un estado con ese nombre")
    audit.registrar(db, Operacion.PARAMETRIZACION, Resultado.EXITOSO, canal, actor.id, actor.usuario,
                    f"estado de solicitud creado: {e.nombre}")
    return e


def editar_estado(db: Session, actor: User, estado_id: int, datos: dict, canal: Canal):
    e = db.get(EstadoSolicitud, estado_id)
    if e is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Estado no encontrado")
    if datos.get("nombre"):
        nuevo = datos["nombre"].strip().lower()
        otro = db.scalar(select(EstadoSolicitud.id).where(EstadoSolicitud.nombre == nuevo, EstadoSolicitud.id != e.id))
        if otro:
            raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un estado con ese nombre")
        e.nombre = nuevo
    if datos.get("orden") is not None:
        e.orden = datos["orden"]
    if datos.get("activo") is not None:
        if datos["activo"] is False:
            activos = db.scalar(select(func.count()).select_from(EstadoSolicitud).where(EstadoSolicitud.activo.is_(True), EstadoSolicitud.id != e.id)) or 0
            if activos == 0:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "Debe quedar al menos un estado activo")
        e.activo = datos["activo"]
    db.commit()
    audit.registrar(db, Operacion.PARAMETRIZACION, Resultado.EXITOSO, canal, actor.id, actor.usuario,
                    f"estado de solicitud editado: {e.nombre}")
    return e
