"""Solicitudes: radicar, adjuntar, consultar, atender y reasignar (RF-17 a RF-21)."""
from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.enums import Afiliacion, Canal, EstadoCuenta, Operacion, Resultado, Rol, TipoSolicitud
from app.core.time import utcnow
from app.modules.audit import service as audit
from app.modules.cuentas.models import Cuenta
from app.modules.notificaciones import service as notif
from app.modules.parametrizacion.models import EstadoSolicitud
from app.modules.solicitudes.models import Solicitud, SolicitudAdjunto, SolicitudHistorial
from app.modules.solicitudes.schemas import (
    AdjuntoOut, EstadoRef, HistorialOut, PersonaRef, SolicitudIn, SolicitudOut,
)
from app.modules.users.models import User


def _persona(u: User | None, con_documento: bool = False) -> PersonaRef | None:
    if u is None:
        return None
    return PersonaRef(id=u.id, usuario=u.usuario, nombre=f"{u.nombres} {u.apellidos}",
                      documento=u.documento if con_documento else None)


def salida(s: Solicitud) -> SolicitudOut:
    return SolicitudOut(
        id=s.id, tipo=s.tipo, asunto=s.asunto, descripcion=s.descripcion,
        estado=EstadoRef(id=s.estado.id, nombre=s.estado.nombre, final=s.estado.final),
        cuenta_id=s.cuenta_id, cuenta_numero=s.cuenta.numero if s.cuenta else None,
        responsable=_persona(s.responsable), solicitante=_persona(s.solicitante, True),
        creado_en=s.creado_en, actualizado_en=s.actualizado_en,
        adjuntos=[AdjuntoOut(id=a.id, nombre=a.nombre, tamano_kb=a.tamano_kb) for a in s.adjuntos],
        historial=[HistorialOut(fecha=h.fecha, usuario=h.usuario.usuario if h.usuario else None,
                                estado=h.estado, comentario=h.comentario) for h in s.historial],
    )


def _estado_inicial(db: Session) -> EstadoSolicitud:
    e = db.scalar(select(EstadoSolicitud).where(EstadoSolicitud.activo.is_(True)).order_by(EstadoSolicitud.orden, EstadoSolicitud.id).limit(1))
    if e is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "No hay estados de solicitud configurados")
    return e


def _responsable_automatico(db: Session) -> User | None:
    """RF-21: se asigna el funcionario activo con menos solicitudes abiertas."""
    abiertas = (
        select(Solicitud.responsable_id, func.count(Solicitud.id).label("n"))
        .join(EstadoSolicitud, EstadoSolicitud.id == Solicitud.estado_id)
        .where(EstadoSolicitud.final.is_(False)).group_by(Solicitud.responsable_id).subquery()
    )
    fila = db.execute(
        select(User).outerjoin(abiertas, abiertas.c.responsable_id == User.id)
        .where(User.rol == Rol.FUNCIONARIO.value, User.activo.is_(True))
        .order_by(func.coalesce(abiertas.c.n, 0), User.id).limit(1)
    ).scalars().first()
    return fila


def _cargar(db: Session, solicitud_id: int) -> Solicitud:
    s = db.get(Solicitud, solicitud_id)
    if s is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Solicitud no encontrada")
    return s


def radicar(db: Session, user: User, d: SolicitudIn, canal: Canal) -> SolicitudOut:
    if user.afiliacion != Afiliacion.AFILIADO.value:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Su afiliación está pendiente: aún no puede radicar solicitudes")
    cuenta = None
    if d.cuenta_id is not None:
        cuenta = db.get(Cuenta, d.cuenta_id)
        if cuenta is None or cuenta.usuario_id != user.id:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "La cuenta indicada no es válida")
        if d.tipo == TipoSolicitud.DESBLOQUEO and cuenta.estado != EstadoCuenta.BLOQUEADA.value:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Solo puede solicitar el desbloqueo de una cuenta bloqueada")
    estado = _estado_inicial(db)
    responsable = _responsable_automatico(db)
    s = Solicitud(
        usuario_id=user.id, tipo=d.tipo.value, asunto=d.asunto.strip(), descripcion=d.descripcion.strip(),
        estado_id=estado.id, cuenta_id=cuenta.id if cuenta else None,
        responsable_id=responsable.id if responsable else None,
    )
    db.add(s)
    db.flush()
    db.add(SolicitudHistorial(solicitud_id=s.id, usuario_id=user.id, estado=estado.nombre, comentario="Solicitud radicada"))
    for a in d.adjuntos:
        db.add(SolicitudAdjunto(solicitud_id=s.id, nombre=a.nombre, tamano_kb=a.tamano_kb))
    notif.crear(db, user.id, "Solicitud radicada", f"Su solicitud #{s.id} «{s.asunto}» fue recibida.", "solicitud")
    if responsable:
        notif.crear(db, responsable.id, "Nueva solicitud asignada", f"Solicitud #{s.id}: {s.asunto}", "solicitud")
    db.commit()
    db.refresh(s)
    audit.registrar(db, Operacion.SOLICITUD, Resultado.EXITOSO, canal, user.id, user.usuario, f"radicó #{s.id} ({s.tipo})")
    return salida(s)


def adjuntar(db: Session, user: User, solicitud_id: int, nombre: str, tamano_kb: int, canal: Canal) -> SolicitudOut:
    s = _cargar(db, solicitud_id)
    if s.usuario_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Solicitud no encontrada")
    if s.estado.final:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "La solicitud ya está cerrada")
    db.add(SolicitudAdjunto(solicitud_id=s.id, nombre=nombre, tamano_kb=tamano_kb))
    s.actualizado_en = utcnow()
    db.commit()
    db.refresh(s)
    audit.registrar(db, Operacion.SOLICITUD, Resultado.EXITOSO, canal, user.id, user.usuario, f"adjuntó soporte a #{s.id}")
    return salida(s)


def obtener(db: Session, user: User, solicitud_id: int) -> SolicitudOut:
    s = _cargar(db, solicitud_id)
    if user.rol == Rol.ASOCIADO.value and s.usuario_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Solicitud no encontrada")
    return salida(s)


def mias(db: Session, user: User, estado_id: int | None):
    stmt = select(Solicitud).where(Solicitud.usuario_id == user.id)
    if estado_id:
        stmt = stmt.where(Solicitud.estado_id == estado_id)
    filas = db.scalars(stmt.order_by(Solicitud.id.desc()).limit(100)).unique().all()
    return {"total": len(filas), "items": [salida(s) for s in filas]}


def listar(db: Session, estado_id, tipo, responsable_id, q, limit, offset):
    conds = []
    if estado_id:
        conds.append(Solicitud.estado_id == estado_id)
    if tipo:
        conds.append(Solicitud.tipo == tipo)
    if responsable_id:
        conds.append(Solicitud.responsable_id == responsable_id)
    if q:
        like = f"%{q.strip()}%"
        conds.append(or_(Solicitud.asunto.like(like), Solicitud.descripcion.like(like),
                         Solicitud.usuario_id.in_(select(User.id).where(or_(User.nombres.like(like), User.apellidos.like(like), User.documento.like(like), User.usuario.like(like))))))
    total = db.scalar(select(func.count(Solicitud.id)).where(*conds)) or 0
    filas = db.scalars(select(Solicitud).where(*conds).order_by(Solicitud.id.desc()).limit(limit).offset(offset)).unique().all()
    return {"total": total, "items": [salida(s) for s in filas]}


def cambiar_estado(db: Session, actor: User, solicitud_id: int, estado_id: int, comentario: str | None, canal: Canal) -> SolicitudOut:
    s = _cargar(db, solicitud_id)
    nuevo = db.get(EstadoSolicitud, estado_id)
    if nuevo is None or not nuevo.activo:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Estado no válido")
    if s.estado.final:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "La solicitud ya está cerrada y no admite cambios de estado")
    if nuevo.id == s.estado_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "La solicitud ya está en ese estado")

    s.estado_id = nuevo.id
    s.estado = nuevo
    s.actualizado_en = utcnow()
    if s.responsable_id is None:
        s.responsable_id = actor.id
    extra = ""
    if nuevo.aprobatorio and s.cuenta_id:
        cuenta = db.get(Cuenta, s.cuenta_id)
        if s.tipo == TipoSolicitud.BLOQUEO.value and cuenta and cuenta.estado == EstadoCuenta.ACTIVA.value:
            cuenta.estado = EstadoCuenta.BLOQUEADA.value
            extra = f" La cuenta {cuenta.numero} fue bloqueada."
        elif s.tipo == TipoSolicitud.DESBLOQUEO.value:
            if cuenta is None or cuenta.estado != EstadoCuenta.BLOQUEADA.value:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "La cuenta ya no está bloqueada y no puede desbloquearse")
            cuenta.estado = EstadoCuenta.ACTIVA.value
            extra = f" La cuenta {cuenta.numero} fue desbloqueada."
    db.add(SolicitudHistorial(solicitud_id=s.id, usuario_id=actor.id, estado=nuevo.nombre, comentario=comentario))
    notif.crear(db, s.usuario_id, "Su solicitud cambió de estado",
                f"Solicitud #{s.id} «{s.asunto}»: {nuevo.nombre}.{extra}", "solicitud")
    db.commit()
    db.refresh(s)
    audit.registrar(db, Operacion.CAMBIO_ESTADO_SOLICITUD, Resultado.EXITOSO, canal, actor.id, actor.usuario,
                    f"#{s.id} -> {nuevo.nombre}")
    return salida(s)


def reasignar(db: Session, actor: User, solicitud_id: int, responsable_id: int, canal: Canal) -> SolicitudOut:
    s = _cargar(db, solicitud_id)
    nuevo = db.get(User, responsable_id)
    if nuevo is None or nuevo.rol != Rol.FUNCIONARIO.value or not nuevo.activo:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "El responsable debe ser un funcionario activo")
    s.responsable_id = nuevo.id
    s.responsable = nuevo
    s.actualizado_en = utcnow()
    db.add(SolicitudHistorial(solicitud_id=s.id, usuario_id=actor.id, estado=s.estado.nombre,
                              comentario=f"Reasignada a {nuevo.usuario}"))
    notif.crear(db, nuevo.id, "Solicitud reasignada", f"Se le asignó la solicitud #{s.id}: {s.asunto}", "solicitud")
    db.commit()
    db.refresh(s)
    audit.registrar(db, Operacion.SOLICITUD, Resultado.EXITOSO, canal, actor.id, actor.usuario,
                    f"reasignó #{s.id} a {nuevo.usuario}")
    return salida(s)


def funcionarios(db: Session):
    filas = db.scalars(select(User).where(User.rol == Rol.FUNCIONARIO.value, User.activo.is_(True)).order_by(User.nombres)).all()
    return [{"id": u.id, "usuario": u.usuario, "nombre": f"{u.nombres} {u.apellidos}"} for u in filas]
