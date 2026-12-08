"""RF-04 (login con usuario y contraseña) y RF-05 (token con expiración por inactividad)."""
import hashlib
import hmac
import logging
import secrets
import smtplib
import ssl
from datetime import timedelta
from email.message import EmailMessage

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from email.utils import formataddr
from app.core.config import get_settings
from app.core.enums import Canal, Operacion, Resultado
from app.core.security import create_access_token, hash_password, verify_dummy, verify_password
from app.core.time import utcnow
from app.modules.audit import service as audit
from app.modules.auth.models import PasswordResetCode
from app.modules.auth.schemas import LoginIn, PasswordResetConfirm, PasswordResetRequest, TokenOut
from app.modules.users import repository as users
from app.modules.users.models import User

logger = logging.getLogger("billetera.auth")

_CREDENCIALES = "Usuario o contraseña incorrectos"
_CUENTA_BLOQUEADA = "Cuenta bloqueada por intentos fallidos. Recupera la contraseña para volver a iniciar sesión."
_MENSAJE_RECUPERACION = "Si el correo está registrado, enviaremos un código de recuperación."
_CODIGO_INVALIDO = "El código es inválido, expiró o ya fue utilizado."
_MAX_INTENTOS_LOGIN = 5
_MAX_INTENTOS_CODIGO = 5
_DURACION_CODIGO_MINUTOS = 10
_ESPERA_REENVIO_SEGUNDOS = 60


def _token_out(user: User) -> TokenOut:
    token, expires_in = create_access_token(user.id, user.rol)
    return TokenOut(access_token=token, expires_in=expires_in, usuario=user)


def login(db: Session, data: LoginIn, canal: Canal) -> TokenOut:
    nombre = data.usuario.strip().lower()
    user = users.get_by_usuario(db, nombre)

    if user is None:
        verify_dummy(data.password)
        audit.registrar(db, Operacion.LOGIN, Resultado.FALLIDO, canal, None, nombre[:30], "usuario inexistente")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, _CREDENCIALES)

    if user.login_bloqueado:
        verify_password(data.password, user.password_hash)
        audit.registrar(db, Operacion.LOGIN, Resultado.FALLIDO, canal, user.id, user.usuario, "usuario bloqueado")
        raise HTTPException(status.HTTP_423_LOCKED, _CUENTA_BLOQUEADA)

    if not verify_password(data.password, user.password_hash):
        user.intentos_login_fallidos += 1
        bloqueado = user.intentos_login_fallidos >= _MAX_INTENTOS_LOGIN
        if bloqueado:
            user.login_bloqueado = True
        db.commit()
        detalle = "usuario bloqueado tras intentos fallidos" if bloqueado else "contraseña incorrecta"
        audit.registrar(db, Operacion.LOGIN, Resultado.FALLIDO, canal, user.id, user.usuario, detalle)
        if bloqueado:
            raise HTTPException(status.HTTP_423_LOCKED, _CUENTA_BLOQUEADA)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, _CREDENCIALES)

    if not user.activo:  # RF-02: un usuario desactivado no inicia sesión
        audit.registrar(db, Operacion.LOGIN, Resultado.FALLIDO, canal, user.id, user.usuario, "usuario desactivado")
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Su usuario está desactivado. Comuníquese con la cooperativa")

    user.ultimo_acceso = utcnow()
    user.intentos_login_fallidos = 0
    db.commit()
    audit.registrar(db, Operacion.LOGIN, Resultado.EXITOSO, canal, user.id, user.usuario)
    return _token_out(user)


def _smtp_configurado() -> bool:
    settings = get_settings()
    credenciales_completas = bool(settings.smtp_username) == bool(settings.smtp_password)
    return bool(settings.smtp_host and settings.smtp_from_email and credenciales_completas)


def _enviar_codigo(destinatario: str, codigo: str) -> None:
    settings = get_settings()
    mensaje = EmailMessage()
    mensaje["Subject"] = "Recuperar contraseña — Código de verificación"
    mensaje.set_content(
    f"Hola,\n\n"
    f"Recibimos una solicitud para restablecer la contraseña de tu cuenta ({destinatario}).\n\n"
    f"Tu código de recuperación es: {codigo}\n"
    f"Vigencia: {_DURACION_CODIGO_MINUTOS} minutos (de un solo uso).\n\n"
    "Pasos para completar el cambio:\n"
    "1. Regresa a la pantalla de recuperación de contraseña.\n"
    "2. Escribe este código y asigna tu nueva contraseña.\n\n"
    "Si no solicitaste recuperar tu contraseña, ignora este correo; tu cuenta no sufrirá cambios.")
    mensaje["From"] = formataddr(("Recuperar contraseña", settings.smtp_from_email))
    mensaje["To"] = destinatario
    mensaje.set_content(
        f"Tu código de recuperación es: {codigo}\n\n"
        f"El código vence en {_DURACION_CODIGO_MINUTOS} minutos y solo puede utilizarse una vez. "
        "Si no solicitaste este cambio, ignora este correo."
    )

    contexto = ssl.create_default_context()
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as servidor:
        if settings.smtp_use_tls:
            servidor.starttls(context=contexto)
        if settings.smtp_username:
            servidor.login(settings.smtp_username, settings.smtp_password)
        servidor.send_message(mensaje)


def _hash_codigo(usuario_id: int, codigo: str) -> str:
    secreto = get_settings().jwt_secret.encode("utf-8")
    contenido = f"password-reset:{usuario_id}:{codigo}".encode("utf-8")
    return hmac.new(secreto, contenido, hashlib.sha256).hexdigest()


def solicitar_recuperacion(db: Session, data: PasswordResetRequest) -> dict[str, str]:
    if not _smtp_configurado():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "La recuperación por correo no está configurada. Contacta al administrador.",
        )

    correo = str(data.correo).strip().lower()
    user = db.scalar(select(User).where(User.correo == correo))
    if user is None:
        return {"mensaje": _MENSAJE_RECUPERACION}

    ahora = utcnow()
    reset = db.scalar(select(PasswordResetCode).where(PasswordResetCode.usuario_id == user.id))
    if reset and not reset.consumido and (ahora - reset.creado_en).total_seconds() < _ESPERA_REENVIO_SEGUNDOS:
        return {"mensaje": _MENSAJE_RECUPERACION}

    codigo = f"{secrets.randbelow(1_000_000):06d}"
    if reset is None:
        reset = PasswordResetCode(
            usuario_id=user.id,
            codigo_hash=_hash_codigo(user.id, codigo),
            creado_en=ahora,
            expira_en=ahora + timedelta(minutes=_DURACION_CODIGO_MINUTOS),
        )
        db.add(reset)
    else:
        reset.codigo_hash = _hash_codigo(user.id, codigo)
        reset.creado_en = ahora
        reset.expira_en = ahora + timedelta(minutes=_DURACION_CODIGO_MINUTOS)
        reset.intentos = 0
        reset.consumido = False

    try:
        db.flush()
        _enviar_codigo(user.correo, codigo)
        db.commit()
    except (OSError, smtplib.SMTPException):
        db.rollback()
        logger.exception("No se pudo enviar el código de recuperación", extra={"user_id": user.id})

    return {"mensaje": _MENSAJE_RECUPERACION}


def confirmar_recuperacion(
    db: Session, data: PasswordResetConfirm, canal: Canal
) -> dict[str, str]:
    correo = str(data.correo).strip().lower()
    user = db.scalar(select(User).where(User.correo == correo))
    if user is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, _CODIGO_INVALIDO)

    reset = db.scalar(select(PasswordResetCode).where(PasswordResetCode.usuario_id == user.id))
    if reset is None or reset.consumido:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, _CODIGO_INVALIDO)

    ahora = utcnow()
    if reset.expira_en <= ahora:
        reset.consumido = True
        db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, _CODIGO_INVALIDO)

    codigo_valido = hmac.compare_digest(reset.codigo_hash, _hash_codigo(user.id, data.codigo))
    if not codigo_valido:
        reset.intentos += 1
        if reset.intentos >= _MAX_INTENTOS_CODIGO:
            reset.consumido = True
        db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, _CODIGO_INVALIDO)

    user.password_hash = hash_password(data.nueva_contrasena)
    user.intentos_login_fallidos = 0
    user.login_bloqueado = False
    reset.consumido = True
    db.commit()
    audit.registrar(
        db, Operacion.RECUPERACION_PASSWORD, Resultado.EXITOSO, canal, user.id, user.usuario,
    )
    return {"mensaje": "Contraseña actualizada. Ya puedes iniciar sesión."}


def refrescar(user: User) -> TokenOut:
    """Renueva el token mientras el usuario siga activo: así el token solo vence por inactividad."""
    return _token_out(user)


def logout(db: Session, user: User, canal: Canal) -> None:
    audit.registrar(db, Operacion.LOGOUT, Resultado.EXITOSO, canal, user.id, user.usuario)
