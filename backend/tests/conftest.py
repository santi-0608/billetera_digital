import os

os.environ.setdefault("JWT_SECRET", "clave-de-pruebas-clave-de-pruebas-123456")
os.environ.setdefault("DATABASE_URL", "sqlite://")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.enums import Afiliacion, Rol
from app.core.security import hash_password
from app.core.seed import sembrar
from app.main import app
from app.models import User  # noqa: F401

PASSWORD = "Clave1234"


@pytest.fixture()
def Session():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    maker = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with maker() as db:
        sembrar(db)
    return maker


@pytest.fixture()
def client(Session):
    def _db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _db
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture()
def crear_usuario(Session):
    def _crear(usuario: str, rol: Rol = Rol.ASOCIADO, activo: bool = True, afiliado: bool = True) -> int:
        with Session() as db:
            u = User(
                nombres="Test", apellidos="Usuario", documento=f"D{usuario}".ljust(8, "0")[:20].replace("_", "0"),
                correo=f"{usuario}@test.co", usuario=usuario, password_hash=hash_password(PASSWORD),
                rol=rol.value, activo=activo,
                afiliacion=(Afiliacion.AFILIADO if afiliado else Afiliacion.PENDIENTE).value,
            )
            db.add(u)
            db.commit()
            return u.id

    return _crear


@pytest.fixture()
def login(client):
    def _login(usuario: str, password: str = PASSWORD):
        r = client.post("/api/auth/login", json={"usuario": usuario, "password": password})
        return r

    return _login


def auth(r):
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def sesion(client, login):
    """Devuelve cabeceras de autenticación para un usuario ya creado."""
    def _s(usuario: str):
        return auth(login(usuario))
    return _s


@pytest.fixture()
def cuenta_de(Session):
    """Crea una cuenta con saldo para un usuario (directo en BD, para preparar escenarios)."""
    from decimal import Decimal
    from sqlalchemy import select
    from app.models import Cuenta, TipoProducto, User as U

    def _c(usuario: str, nombre: str = "Principal", saldo: int = 0) -> tuple[int, str]:
        with Session() as db:
            uid = db.scalar(select(U.id).where(U.usuario == usuario))
            tipo = db.scalar(select(TipoProducto.id).where(TipoProducto.categoria == "cuenta"))
            n = f"{uid:04d}{abs(hash(nombre)) % 10**6:06d}"
            c = Cuenta(usuario_id=uid, tipo_producto_id=tipo, numero=n, nombre=nombre, saldo=Decimal(saldo))
            db.add(c)
            db.commit()
            return c.id, c.numero

    return _c
