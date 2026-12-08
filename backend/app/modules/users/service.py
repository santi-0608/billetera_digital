"""Reglas de negocio de usuarios: registro (RF-27), roles (RF-01) y estado (RF-02)."""
from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.enums import Afiliacion, Canal, Operacion, Resultado, Rol
from app.core.security import hash_password
from app.modules.audit import service as audit
from app.modules.users import repository as repo
from app.modules.users.models import User
from app.modules.users.schemas import RegistroIn


def registrar(db: Session, data: RegistroIn, canal: Canal) -> User:
    conflictos = repo.find_conflicts(db, data.usuario, data.correo, data.documento)
    if conflictos:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Ya existe un usuario con ese {', '.join(conflictos)}",
        )
    user = User(
        nombres=data.nombres,
        apellidos=data.apellidos,
        documento=data.documento,
        correo=data.correo,
        usuario=data.usuario,
        password_hash=hash_password(data.password),
        rol=Rol.ASOCIADO.value,
        activo=True,
        afiliacion=Afiliacion.PENDIENTE.value,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # carrera entre dos registros simultáneos
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya existe un usuario con esos datos")
    audit.registrar(db, Operacion.REGISTRO_USUARIO, Resultado.EXITOSO, canal, user.id, user.usuario)
    return user


def listar(db: Session, q, rol, activo, limit, offset):
    return repo.search(db, q, rol.value if rol else None, activo, limit, offset)


def obtener(db: Session, user_id: int) -> User:
    user = repo.get_by_id(db, user_id)
    if not user:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Usuario no encontrado")
    return user


def cambiar_rol(db: Session, actor: User, user_id: int, nuevo: Rol, canal: Canal) -> User:
    user = obtener(db, user_id)
    if user.id == actor.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No puede cambiar su propio rol")
    anterior = user.rol
    if anterior != nuevo.value:
        user.rol = nuevo.value
        db.commit()
        audit.registrar(
            db, Operacion.CAMBIO_ROL, Resultado.EXITOSO, canal, actor.id, actor.usuario,
            f"{user.usuario}: {anterior} -> {nuevo.value}",
        )
    return user


def cambiar_estado(db: Session, actor: User, user_id: int, activo: bool, canal: Canal) -> User:
    user = obtener(db, user_id)
    if user.id == actor.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No puede desactivar su propio usuario")
    if user.activo != activo:
        user.activo = activo
        db.commit()
        audit.registrar(
            db, Operacion.CAMBIO_ESTADO, Resultado.EXITOSO, canal, actor.id, actor.usuario,
            f"{user.usuario}: {'activado' if activo else 'desactivado'}",
        )
    return user
