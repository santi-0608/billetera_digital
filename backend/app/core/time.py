from datetime import date, datetime, time, timedelta, timezone

from app.core.config import get_settings


def utcnow() -> datetime:
    """Fecha/hora actual en UTC, sin zona (MySQL no guarda zona horaria)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _offset() -> timedelta:
    return timedelta(hours=get_settings().tz_offset_hours)


def a_local(dt: datetime) -> datetime:
    return dt + _offset()


def hoy_local() -> date:
    return a_local(utcnow()).date()


def inicio_dia_utc(d: date) -> datetime:
    """Medianoche local del día `d`, expresada en UTC."""
    return datetime.combine(d, time.min) - _offset()


def limites_dia(desde: date | None, hasta: date | None) -> tuple[datetime | None, datetime | None]:
    """Rango [inicio, fin) en UTC para filtrar por días locales (ambos extremos incluidos)."""
    ini = inicio_dia_utc(desde) if desde else None
    fin = inicio_dia_utc(hasta + timedelta(days=1)) if hasta else None
    return ini, fin
