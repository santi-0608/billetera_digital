"""Movimientos simulados (RF-11), historial (RF-15) y extracto (RF-16)."""
from datetime import date
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.enums import Canal, EstadoCuenta, Operacion, Resultado, Rol, TipoMovimiento
from app.core.time import limites_dia
from app.modules.audit import service as audit
from app.modules.cuentas.models import Cuenta
from app.modules.movimientos.models import Movimiento
from app.modules.movimientos.schemas import ExtractoOut, MovimientoIn, MovimientoOut
from app.modules.notificaciones import service as notif
from app.modules.users.models import User


def fmt_cop(v: Decimal) -> str:
    return "$" + f"{abs(v):,.0f}".replace(",", ".")


def movimiento_out(m: Movimiento) -> MovimientoOut:
    return MovimientoOut(
        id=m.id, cuenta_id=m.cuenta_id, cuenta_numero=m.cuenta.numero, cuenta_nombre=m.cuenta.nombre,
        tipo=m.tipo, monto=m.monto, saldo_posterior=m.saldo_posterior, concepto=m.concepto,
        categoria=m.categoria, fecha=m.fecha, responsable=m.responsable.usuario if m.responsable else None,
        contraparte=m.contraparte,
    )


def bloquear_cuentas(db: Session, ids: list[int]) -> dict[int, Cuenta]:
    """Bloquea filas en orden de id (evita interbloqueos) para operar sobre saldos (RNF-006)."""
    filas = db.scalars(select(Cuenta).where(Cuenta.id.in_(sorted(set(ids)))).order_by(Cuenta.id).with_for_update().execution_options(populate_existing=True)).all()
    return {c.id: c for c in filas}


def registrar(db: Session, actor: User, data: MovimientoIn, canal: Canal) -> MovimientoOut:
    cuenta = bloquear_cuentas(db, [data.cuenta_id]).get(data.cuenta_id)
    if cuenta is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cuenta no encontrada")
    if cuenta.estado != EstadoCuenta.ACTIVA.value:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"La cuenta está {cuenta.estado}: no admite movimientos")

    delta = {
        TipoMovimiento.ABONO: data.monto,
        TipoMovimiento.CARGO: -data.monto,
        TipoMovimiento.AJUSTE: data.monto,
    }[data.tipo]
    nuevo = cuenta.saldo + delta
    if nuevo < 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "El movimiento dejaría la cuenta con saldo negativo")

    cuenta.saldo = nuevo
    m = Movimiento(
        cuenta_id=cuenta.id, tipo=data.tipo.value, monto=delta, saldo_posterior=nuevo,
        concepto=data.concepto.strip(), categoria=(data.categoria or None), responsable_id=actor.id,
    )
    db.add(m)
    signo = "abono" if delta > 0 else "cargo"
    notif.crear(db, cuenta.usuario_id, f"Nuevo {signo} en su cuenta",
                f"{m.concepto}: {fmt_cop(delta)} en «{cuenta.nombre}». Saldo: {fmt_cop(nuevo)}.", "movimiento")
    db.commit()
    db.refresh(m)
    audit.registrar(db, Operacion.MOVIMIENTO, Resultado.EXITOSO, canal, actor.id, actor.usuario,
                    f"{data.tipo.value} {delta} en cuenta {cuenta.numero}")
    return movimiento_out(m)


def _condiciones(user_id: int, cuenta_id, tipo, desde, hasta):
    conds = [Cuenta.usuario_id == user_id]
    if cuenta_id:
        conds.append(Movimiento.cuenta_id == cuenta_id)
    if tipo:
        conds.append(Movimiento.tipo == tipo)
    ini, fin = limites_dia(desde, hasta)
    if ini:
        conds.append(Movimiento.fecha >= ini)
    if fin:
        conds.append(Movimiento.fecha < fin)
    return conds


def listar(db: Session, user_id: int, cuenta_id: int | None, tipo: str | None,
           desde: date | None, hasta: date | None, limit: int, offset: int):
    """RF-15: historial de un asociado, filtrable por fecha, tipo y cuenta."""
    conds = _condiciones(user_id, cuenta_id, tipo, desde, hasta)
    total = db.scalar(
        select(func.count(Movimiento.id)).select_from(Movimiento).join(Cuenta, Cuenta.id == Movimiento.cuenta_id).where(*conds)
    ) or 0
    filas = db.scalars(
        select(Movimiento).join(Cuenta, Cuenta.id == Movimiento.cuenta_id)
        .options(selectinload(Movimiento.cuenta), selectinload(Movimiento.responsable))
        .where(*conds).order_by(Movimiento.fecha.desc(), Movimiento.id.desc()).limit(limit).offset(offset)
    ).all()
    return {"total": total, "items": [movimiento_out(m) for m in filas]}


def extracto(db: Session, user: User, cuenta_id: int, desde: date, hasta: date) -> ExtractoOut:
    if hasta < desde:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "La fecha final no puede ser anterior a la inicial")
    cuenta = db.get(Cuenta, cuenta_id)
    es_funcionario = user.rol == Rol.FUNCIONARIO.value
    if cuenta is None or (cuenta.usuario_id != user.id and not es_funcionario):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Cuenta no encontrada")
    if user.rol == Rol.ADMINISTRADOR.value:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No tiene permisos para esta operación")

    ini, fin = limites_dia(desde, hasta)
    previo = db.scalar(
        select(Movimiento.saldo_posterior).where(Movimiento.cuenta_id == cuenta.id, Movimiento.fecha < ini)
        .order_by(Movimiento.fecha.desc(), Movimiento.id.desc()).limit(1)
    )
    saldo_inicial = previo if previo is not None else Decimal("0")
    en_periodo = db.scalars(
        select(Movimiento).options(selectinload(Movimiento.cuenta), selectinload(Movimiento.responsable))
        .where(Movimiento.cuenta_id == cuenta.id, Movimiento.fecha >= ini, Movimiento.fecha < fin)
        .order_by(Movimiento.fecha, Movimiento.id)
    ).all()
    abonos = sum((m.monto for m in en_periodo if m.monto > 0), Decimal("0"))
    cargos = sum((-m.monto for m in en_periodo if m.monto < 0), Decimal("0"))
    titular = cuenta.titular
    return ExtractoOut(
        titular={"nombre": f"{titular.nombres} {titular.apellidos}", "documento": titular.documento},
        cuenta={"numero": cuenta.numero, "nombre": cuenta.nombre, "categoria": cuenta.tipo_producto.categoria},
        desde=desde, hasta=hasta, saldo_inicial=saldo_inicial, total_abonos=abonos, total_cargos=cargos,
        saldo_final=saldo_inicial + abonos - cargos, movimientos=[movimiento_out(m) for m in en_periodo],
    )
