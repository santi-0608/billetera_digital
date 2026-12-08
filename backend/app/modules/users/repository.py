"""Acceso a datos de usuarios (capa de persistencia)."""
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.modules.users.models import User


def get_by_id(db: Session, user_id: int) -> User | None:
    return db.get(User, user_id)


def get_by_usuario(db: Session, usuario: str) -> User | None:
    return db.scalar(select(User).where(User.usuario == usuario))


def find_conflicts(db: Session, usuario: str, correo: str, documento: str) -> list[str]:
    """Devuelve los campos únicos que ya existen."""
    rows = db.execute(
        select(User.usuario, User.correo, User.documento).where(
            or_(User.usuario == usuario, User.correo == correo, User.documento == documento)
        )
    ).all()
    campos: set[str] = set()
    for u, c, d in rows:
        if u == usuario:
            campos.add("usuario")
        if c == correo:
            campos.add("correo")
        if d == documento:
            campos.add("documento")
    return sorted(campos)


def search(db: Session, q: str | None, rol: str | None, activo: bool | None, limit: int, offset: int):
    stmt = select(User)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.nombres.like(like),
                User.apellidos.like(like),
                User.usuario.like(like),
                User.correo.like(like),
                User.documento.like(like),
            )
        )
    if rol:
        stmt = stmt.where(User.rol == rol)
    if activo is not None:
        stmt = stmt.where(User.activo == activo)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = db.scalars(stmt.order_by(User.id).limit(limit).offset(offset)).all()
    return total, items
