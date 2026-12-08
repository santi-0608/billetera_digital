"""Asociados: perfil (RF-08), listado y afiliación (RF-07)."""
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.core.enums import Afiliacion, Canal, Operacion, Resultado, Rol
from app.core.time import utcnow
from app.modules.asociados.models import Asociado, Beneficiario
from app.modules.asociados.schemas import (
    AsociadoResumen, BeneficiarioOut, DatosAsociadoIn, DatosAsociadoOut, PerfilConCuentasOut, PerfilOut,
)
from app.modules.audit import service as audit
from app.modules.cuentas import service as cuentas_service
from app.modules.cuentas.models import Cuenta
from app.modules.notificaciones import service as notif
from app.modules.users.models import User
from app.modules.users.schemas import UsuarioOut


def _usuario_asociado(db: Session, user_id: int) -> User:
    u = db.get(User, user_id)
    if u is None or u.rol != Rol.ASOCIADO.value:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Asociado no encontrado")
    return u


def _datos(db: Session, user_id: int) -> Asociado | None:
    return db.get(Asociado, user_id)


def _datos_o_nuevo(db: Session, user_id: int) -> Asociado:
    a = _datos(db, user_id)
    if a is None:
        a = Asociado(usuario_id=user_id)
        db.add(a)
    return a


def perfil(db: Session, user: User) -> PerfilOut:
    a = _datos(db, user.id)
    bens = db.scalars(select(Beneficiario).where(Beneficiario.usuario_id == user.id).order_by(Beneficiario.id)).all()
    return PerfilOut(
        usuario=UsuarioOut.model_validate(user),
        datos=DatosAsociadoOut(
            telefono=a.telefono if a else None, direccion=a.direccion if a else None,
            fecha_nacimiento=a.fecha_nacimiento if a else None,
            fecha_afiliacion=a.fecha_afiliacion if a else None,
        ),
        beneficiarios=[BeneficiarioOut.model_validate(b) for b in bens],
    )


def perfil_con_cuentas(db: Session, user: User) -> PerfilConCuentasOut:
    p = perfil(db, user)
    return PerfilConCuentasOut(**p.model_dump(), cuentas=cuentas_service.listar_de_usuario(db, user.id))


def obtener(db: Session, user_id: int) -> PerfilConCuentasOut:
    return perfil_con_cuentas(db, _usuario_asociado(db, user_id))


def listar(db: Session, q: str | None, afiliacion: str | None, limit: int, offset: int):
    conds = [User.rol == Rol.ASOCIADO.value]
    if q:
        like = f"%{q.strip()}%"
        conds.append(or_(User.nombres.like(like), User.apellidos.like(like), User.documento.like(like),
                         User.usuario.like(like), User.correo.like(like)))
    if afiliacion:
        conds.append(User.afiliacion == afiliacion)
    nprod = (
        select(func.count(Cuenta.id)).where(Cuenta.usuario_id == User.id).correlate(User).scalar_subquery()
    )
    total = db.scalar(select(func.count(User.id)).where(*conds)) or 0
    rows = db.execute(
        select(User, Asociado.telefono, Asociado.fecha_afiliacion, nprod)
        .outerjoin(Asociado, Asociado.usuario_id == User.id)
        .where(*conds).order_by(User.id).limit(limit).offset(offset)
    ).all()
    items = [
        AsociadoResumen(**UsuarioOut.model_validate(u).model_dump(), telefono=tel, fecha_afiliacion=fa, num_productos=n or 0)
        for u, tel, fa, n in rows
    ]
    return {"total": total, "items": items}


def guardar_datos(db: Session, actor: User, user_id: int, d: DatosAsociadoIn, canal: Canal) -> PerfilOut:
    u = _usuario_asociado(db, user_id)
    if d.beneficiarios:
        suma = sum((b.porcentaje for b in d.beneficiarios), Decimal("0"))
        if suma != Decimal("100"):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Los porcentajes de los beneficiarios deben sumar 100")
    otro = db.scalar(select(User.id).where(User.documento == d.documento, User.id != u.id))
    if otro:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un usuario con ese documento")

    u.nombres, u.apellidos, u.documento = d.nombres, d.apellidos, d.documento
    a = _datos_o_nuevo(db, u.id)
    a.telefono, a.direccion, a.fecha_nacimiento = d.telefono, d.direccion, d.fecha_nacimiento
    db.execute(delete(Beneficiario).where(Beneficiario.usuario_id == u.id))
    for b in d.beneficiarios:
        db.add(Beneficiario(usuario_id=u.id, nombre=b.nombre, parentesco=b.parentesco, porcentaje=b.porcentaje))
    notif.crear(db, u.id, "Datos actualizados", "Un funcionario actualizó sus datos personales.", "datos")
    db.commit()
    audit.registrar(db, Operacion.ACTUALIZACION_DATOS, Resultado.EXITOSO, canal, actor.id, actor.usuario,
                    f"datos personales de {u.usuario}")
    return perfil(db, u)


def afiliar(db: Session, actor: User, user_id: int, canal: Canal) -> PerfilOut:
    u = _usuario_asociado(db, user_id)
    if u.afiliacion == Afiliacion.AFILIADO.value:
        return perfil(db, u)
    a = _datos(db, u.id)
    bens = db.scalars(select(Beneficiario).where(Beneficiario.usuario_id == u.id)).all()
    faltan = []
    if a is None or not a.fecha_nacimiento:
        faltan.append("fecha de nacimiento")
    if a is None or not a.telefono:
        faltan.append("teléfono")
    if a is None or not a.direccion:
        faltan.append("dirección")
    if not bens:
        faltan.append("al menos un beneficiario")
    if faltan:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Complete antes de afiliar: " + ", ".join(faltan))

    u.afiliacion = Afiliacion.AFILIADO.value
    a.fecha_afiliacion = utcnow()
    notif.crear(db, u.id, "Afiliación aprobada",
                "Ya es asociado afiliado: puede crear cuentas y bolsillos y realizar transferencias.", "afiliacion")
    db.commit()
    audit.registrar(db, Operacion.AFILIACION, Resultado.EXITOSO, canal, actor.id, actor.usuario, f"afilió a {u.usuario}")
    return perfil(db, u)


def actualizar_contacto(db: Session, user: User, telefono, correo, direccion, canal: Canal) -> PerfilOut:
    if correo and correo != user.correo:
        if db.scalar(select(User.id).where(User.correo == correo, User.id != user.id)):
            raise HTTPException(status.HTTP_409_CONFLICT, "Ese correo ya está en uso")
        user.correo = correo
    if telefono is not None or direccion is not None:
        a = _datos_o_nuevo(db, user.id)
        if telefono is not None:
            a.telefono = telefono
        if direccion is not None:
            a.direccion = direccion
    db.commit()
    audit.registrar(db, Operacion.ACTUALIZACION_DATOS, Resultado.EXITOSO, canal, user.id, user.usuario, "datos de contacto")
    return perfil(db, user)
