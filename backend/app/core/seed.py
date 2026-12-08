"""Datos iniciales de parametrización (idempotente): tipos de producto, límites y estados de solicitud (RF-03)."""
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.parametrizacion.models import EstadoSolicitud, Parametro, TipoProducto

TIPOS = [
    ("Cuenta de ahorros", "cuenta", "Cuenta principal para guardar y mover su dinero simulado"),
    ("Bolsillo de ahorro", "bolsillo", "Espacio apartado dentro de su cuenta para una meta"),
]
PARAMETROS = [
    ("limite_transferencia", Decimal("5000000"), "Monto máximo por transferencia", "COP"),
    ("limite_diario", Decimal("10000000"), "Monto máximo transferido por día por asociado", "COP"),
]
ESTADOS = [  # nombre, final, aprobatorio, orden
    ("recibida", False, False, 1),
    ("en proceso", False, False, 2),
    ("resuelta", True, True, 3),
    ("rechazada", True, False, 4),
]


def sembrar(db: Session) -> None:
    if db.scalar(select(TipoProducto.id).limit(1)) is None:
        db.add_all(TipoProducto(nombre=n, categoria=c, descripcion=d, activo=True) for n, c, d in TIPOS)
    if db.scalar(select(Parametro.clave).limit(1)) is None:
        db.add_all(Parametro(clave=k, valor=v, descripcion=d, unidad=u) for k, v, d, u in PARAMETROS)
    if db.scalar(select(EstadoSolicitud.id).limit(1)) is None:
        db.add_all(
            EstadoSolicitud(nombre=n, final=f, aprobatorio=a, orden=o, activo=True) for n, f, a, o in ESTADOS
        )
    db.commit()
