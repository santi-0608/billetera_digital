"""RF-26: indicadores generales para el funcionario."""
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.enums import Afiliacion, Rol, TipoMovimiento
from app.core.time import a_local, hoy_local, inicio_dia_utc
from app.modules.movimientos.models import Movimiento
from app.modules.parametrizacion.models import EstadoSolicitud
from app.modules.solicitudes.models import Solicitud
from app.modules.users.models import User

# "Movimientos" = los registrados por el personal; las transferencias mueven dinero entre asociados y no se cuentan.
TIPOS_REGISTRADOS = (TipoMovimiento.ABONO.value, TipoMovimiento.CARGO.value, TipoMovimiento.AJUSTE.value)


def calcular(db: Session) -> dict:
    hoy = hoy_local()
    desde = hoy.replace(day=1)
    ini = inicio_dia_utc(desde)
    fin = inicio_dia_utc(hoy + timedelta(days=1))

    pendientes = db.scalar(
        select(func.count(Solicitud.id)).join(EstadoSolicitud, EstadoSolicitud.id == Solicitud.estado_id).where(EstadoSolicitud.final.is_(False))
    ) or 0
    por_estado = db.execute(
        select(EstadoSolicitud.nombre, func.count(Solicitud.id))
        .outerjoin(Solicitud, Solicitud.estado_id == EstadoSolicitud.id)
        .where(EstadoSolicitud.activo.is_(True)).group_by(EstadoSolicitud.id, EstadoSolicitud.nombre, EstadoSolicitud.orden)
        .order_by(EstadoSolicitud.orden)
    ).all()

    periodo = db.scalars(
        select(Movimiento).where(Movimiento.tipo.in_(TIPOS_REGISTRADOS), Movimiento.fecha >= ini, Movimiento.fecha < fin)
    ).all()
    abonos = sum((m.monto for m in periodo if m.monto > 0), Decimal("0"))
    cargos = sum((-m.monto for m in periodo if m.monto < 0), Decimal("0"))

    activos = db.scalar(select(func.count(User.id)).where(
        User.rol == Rol.ASOCIADO.value, User.activo.is_(True), User.afiliacion == Afiliacion.AFILIADO.value)) or 0
    por_afiliar = db.scalar(select(func.count(User.id)).where(
        User.rol == Rol.ASOCIADO.value, User.activo.is_(True), User.afiliacion == Afiliacion.PENDIENTE.value)) or 0

    # Últimos 14 días (hora local)
    dias = [hoy - timedelta(days=i) for i in range(13, -1, -1)]
    ini14 = inicio_dia_utc(dias[0])
    recientes = db.scalars(
        select(Movimiento).where(Movimiento.tipo.in_(TIPOS_REGISTRADOS), Movimiento.fecha >= ini14, Movimiento.fecha < fin)
    ).all()
    suma: dict[date, list[Decimal]] = defaultdict(lambda: [Decimal("0"), Decimal("0")])
    for m in recientes:
        d = a_local(m.fecha).date()
        if m.monto > 0:
            suma[d][0] += m.monto
        else:
            suma[d][1] += -m.monto

    return {
        "desde": desde, "hasta": hoy,
        "solicitudes_pendientes": pendientes,
        "solicitudes_por_estado": [{"estado": n, "cantidad": c} for n, c in por_estado],
        "movimientos_periodo": {"cantidad": len(periodo), "total_abonos": abonos, "total_cargos": cargos},
        "asociados_activos": activos,
        "asociados_pendientes_afiliacion": por_afiliar,
        "movimientos_por_dia": [{"fecha": d, "abonos": suma[d][0], "cargos": suma[d][1]} for d in dias],
    }
