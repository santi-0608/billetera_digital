"""Crea el primer administrador:  python -m app.scripts.crear_admin"""
import argparse
import getpass
import sys

from app.core.database import SessionLocal
from app.core.enums import Afiliacion, Rol
from app.core.security import hash_password
from app.modules.users import repository as repo
from app.modules.users.models import User


def main() -> int:
    p = argparse.ArgumentParser(description="Crear administrador inicial")
    p.add_argument("--usuario", required=True)
    p.add_argument("--correo", required=True)
    p.add_argument("--nombres", required=True)
    p.add_argument("--apellidos", required=True)
    p.add_argument("--documento", required=True)
    a = p.parse_args()
    password = getpass.getpass("Contraseña (mín. 8 caracteres): ")
    if len(password) < 8:
        print("La contraseña es demasiado corta")
        return 1
    with SessionLocal() as db:
        usuario, correo = a.usuario.lower(), a.correo.lower()
        if repo.find_conflicts(db, usuario, correo, a.documento):
            print("Ya existe un usuario con ese usuario, correo o documento")
            return 1
        db.add(
            User(
                nombres=a.nombres, apellidos=a.apellidos, documento=a.documento, correo=correo,
                usuario=usuario, password_hash=hash_password(password),
                rol=Rol.ADMINISTRADOR.value, activo=True, afiliacion=Afiliacion.AFILIADO.value,
            )
        )
        db.commit()
    print(f"Administrador '{usuario}' creado")
    return 0


if __name__ == "__main__":
    sys.exit(main())
