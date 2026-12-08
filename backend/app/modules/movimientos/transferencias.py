"""Transferencias internas (RF-12, RF-13, RF-14) con transacción atómica (RNF-006)."""
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.enums import Afiliacion, Canal, EstadoCuenta, Operacion, Resultado, TipoMovimiento
from app.core.time import hoy_local, inicio_dia_utc
from app.modules.audit import service as audit
from app.modules.cuentas.models import Cuenta
from app.modules.movimientos.models import Movimiento, Transferencia
from app.modules.movimientos.schemas import (
    TransferenciaConfirmadaIn, TransferenciaIn, TransferenciaOut, ValidacionOut, _Destino, _Origen,
)
from app.modules.movimientos.service import bloquear_cuentas, fmt_cop
from app.modules.notificaciones import service as notif
from app.modules.parametrizacion.service import valor_parametro
from app.modules.users.models import User

LIMITE_OPERACION = Decimal("5000000")
LIMITE_DIARIO = Decimal("10000000")


def _enmascarar(u: User) -> str:
    """Nombre y primera letra del apellido (no se expone el nombre completo de otro asociado)."""
    return f"{u.nombres.split()[0]} {u.apellidos.split()[0][0]}."


def _enviado_hoy(db: Session, user_id: int) -> Decimal:
    return db.scalar(
        select(func.coalesce(func.sum(Transferencia.monto), 0)).where(
            Transferencia.usuario_id == user_id, Transferencia.estado == "exitosa",
            Transferencia.fecha >= inicio_dia_utc(hoy_local()),
        )
    ) or Decimal("0")


def _motivo(db: Session, user: User, origen: Cuenta, destino: Cuenta | None, monto: Decimal) -> str | None:
    """RF-14: devuelve el motivo del rechazo, o None si la transferencia es válida."""
    if user.afiliacion != Afiliacion.AFILIADO.value:
        return "Su afiliación está pendiente de aprobación"
    if origen.estado != EstadoCuenta.ACTIVA.value:
        return f"La cuenta de origen está {origen.estado}"
    if destino is None:
        return "La cuenta de destino no existe"
    if destino.id == origen.id:
        return "La cuenta de origen y la de destino son la misma"
    if destino.estado != EstadoCuenta.ACTIVA.value:
        return f"La cuenta de destino está {destino.estado}"
    if not destino.titular.activo:
        return "La cuenta de destino no está disponible"
    limite = valor_parametro(db, "limite_transferencia", LIMITE_OPERACION)
    if monto > limite:
        return f"El monto supera el límite por transferencia ({fmt_cop(limite)})"
    if origen.saldo < monto:
        return "Saldo insuficiente"
    diario = valor_parametro(db, "limite_diario", LIMITE_DIARIO)
    if _enviado_hoy(db, user.id) + monto > diario:
        return f"Superaría el límite diario de transferencias ({fmt_cop(diario)})"
    return None


def _origen_propio(db: Session, user: User, cuenta_id: int) -> Cuenta:
    c = db.get(Cuenta, cuenta_id)
    if c is None or c.usuario_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cuenta de origen no encontrada")
    return c


def validar(db: Session, user: User, d: TransferenciaIn) -> ValidacionOut:
    """Paso previo a la confirmación (RF-13): no modifica nada."""
    origen = _origen_propio(db, user, d.cuenta_origen_id)
    destino = db.scalar(select(Cuenta).where(Cuenta.numero == d.numero_destino))
    motivo = _motivo(db, user, origen, destino, d.monto)
    return ValidacionOut(
        valida=motivo is None, motivo=motivo, monto=d.monto,
        origen=_Origen(id=origen.id, numero=origen.numero, nombre=origen.nombre, saldo=origen.saldo),
        destino=_Destino(numero=destino.numero, titular=_enmascarar(destino.titular), estado=destino.estado) if destino else None,
        limite_por_operacion=valor_parametro(db, "limite_transferencia", LIMITE_OPERACION),
    )


def _out(t: Transferencia) -> TransferenciaOut:
    titular = _enmascarar(t.destino.titular) if t.destino else "—"
    return TransferenciaOut(
        id=t.id, estado=t.estado, motivo=t.motivo, monto=t.monto, concepto=t.concepto,
        origen_numero=t.origen.numero, destino_numero=t.numero_destino, destino_titular=titular, fecha=t.fecha,
    )


def ejecutar(db: Session, user: User, d: TransferenciaConfirmadaIn, canal: Canal) -> TransferenciaOut:
    if not d.confirmar:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Debe confirmar la transferencia antes de ejecutarla")
    origen0 = _origen_propio(db, user, d.cuenta_origen_id)
    destino0 = db.scalar(select(Cuenta).where(Cuenta.numero == d.numero_destino))

    # Bloqueo de las filas de saldo y reevaluación dentro de la misma transacción.
    ids = [origen0.id] + ([destino0.id] if destino0 else [])
    bloqueadas = bloquear_cuentas(db, ids)
    origen = bloqueadas[origen0.id]
    destino = bloqueadas.get(destino0.id) if destino0 else None

    motivo = _motivo(db, user, origen, destino, d.monto)
    t = Transferencia(
        usuario_id=user.id, cuenta_origen_id=origen.id, cuenta_destino_id=destino.id if destino else None,
        numero_destino=d.numero_destino, monto=d.monto, concepto=(d.concepto or None),
        estado="rechazada" if motivo else "exitosa", motivo=motivo,
    )
    db.add(t)
    db.flush()

    if motivo:
        notif.crear(db, user.id, "Transferencia rechazada", f"{fmt_cop(d.monto)} no se envió: {motivo}.", "transferencia")
        db.commit()
        audit.registrar(db, Operacion.TRANSFERENCIA, Resultado.FALLIDO, canal, user.id, user.usuario, motivo)
        return _out(t)

    origen.saldo -= d.monto
    destino.saldo += d.monto
    quien_envia, quien_recibe = _enmascarar(user), _enmascarar(destino.titular)
    base = d.concepto.strip() if d.concepto else "Transferencia"
    db.add_all([
        Movimiento(
            cuenta_id=origen.id, tipo=TipoMovimiento.TRANSFERENCIA_ENVIADA.value, monto=-d.monto,
            saldo_posterior=origen.saldo, concepto=f"{base} a {quien_recibe}", categoria="Transferencias",
            transferencia_id=t.id, contraparte=f"{quien_recibe} (…{destino.numero[-4:]})", responsable_id=user.id,
        ),
        Movimiento(
            cuenta_id=destino.id, tipo=TipoMovimiento.TRANSFERENCIA_RECIBIDA.value, monto=d.monto,
            saldo_posterior=destino.saldo, concepto=f"{base} de {quien_envia}", categoria="Transferencias",
            transferencia_id=t.id, contraparte=f"{quien_envia} (…{origen.numero[-4:]})", responsable_id=user.id,
        ),
    ])
    notif.crear(db, user.id, "Transferencia exitosa", f"Envió {fmt_cop(d.monto)} a {quien_recibe}.", "transferencia")
    if destino.usuario_id != user.id:
        notif.crear(db, destino.usuario_id, "Transferencia recibida", f"Recibió {fmt_cop(d.monto)} de {quien_envia}.", "transferencia")
    db.commit()
    audit.registrar(db, Operacion.TRANSFERENCIA, Resultado.EXITOSO, canal, user.id, user.usuario,
                    f"{d.monto} de {origen.numero} a {destino.numero}")
    return _out(t)


def listar(db: Session, user: User):
    filas = db.scalars(
        select(Transferencia).options(selectinload(Transferencia.origen), selectinload(Transferencia.destino).selectinload(Cuenta.titular))
        .where(Transferencia.usuario_id == user.id).order_by(Transferencia.id.desc()).limit(100)
    ).all()
    return {"total": len(filas), "items": [_out(t) for t in filas]}
