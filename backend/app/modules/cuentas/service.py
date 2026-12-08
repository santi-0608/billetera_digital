"""Cuentas y bolsillos virtuales (RF-09, RF-10)."""
import secrets

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.enums import Afiliacion, Canal, Operacion, Resultado
from app.modules.audit import service as audit
from app.modules.cuentas.models import Cuenta
from app.modules.cuentas.schemas import CuentaOut, cuenta_out
from app.modules.notificaciones import service as notif
from app.modules.parametrizacion.models import TipoProducto
from app.modules.users.models import User


def _numero_nuevo(db: Session) -> str:
    while True:
        n = "".join(secrets.choice("0123456789") for _ in range(10))
        if not db.scalar(select(Cuenta.id).where(Cuenta.numero == n)):
            return n


def listar_de_usuario(db: Session, user_id: int) -> list[CuentaOut]:
    cuentas = db.scalars(
        select(Cuenta).options(selectinload(Cuenta.tipo_producto)).where(Cuenta.usuario_id == user_id).order_by(Cuenta.id)
    ).all()
    return [cuenta_out(c) for c in cuentas]


def crear(db: Session, user: User, tipo_producto_id: int, nombre: str, canal: Canal) -> CuentaOut:
    if user.afiliacion != Afiliacion.AFILIADO.value:
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            "Su afiliación está pendiente: un funcionario debe aprobarla antes de crear cuentas")
    tipo = db.get(TipoProducto, tipo_producto_id)
    if tipo is None or not tipo.activo:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Tipo de producto no disponible")
    nombre = nombre.strip()
    if db.scalar(select(Cuenta.id).where(Cuenta.usuario_id == user.id, Cuenta.nombre == nombre)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ya tiene un producto con ese nombre")
    c = Cuenta(usuario_id=user.id, tipo_producto_id=tipo.id, numero=_numero_nuevo(db), nombre=nombre)
    db.add(c)
    notif.crear(db, user.id, "Producto creado", f"Se creó su {tipo.categoria} «{nombre}».", "producto")
    db.commit()
    audit.registrar(db, Operacion.CREACION_CUENTA, Resultado.EXITOSO, canal, user.id, user.usuario,
                    f"{tipo.categoria} {c.numero}")
    return cuenta_out(c)


def obtener(db: Session, cuenta_id: int) -> Cuenta:
    c = db.get(Cuenta, cuenta_id)
    if c is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cuenta no encontrada")
    return c


def obtener_propia(db: Session, user: User, cuenta_id: int) -> Cuenta:
    c = obtener(db, cuenta_id)
    if c.usuario_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cuenta no encontrada")
    return c
