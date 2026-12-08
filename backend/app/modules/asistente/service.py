from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.enums import Canal, Operacion, Resultado
from app.modules.asistente import contexto, gemini
from app.modules.asistente.schemas import ConsultaIn, RespuestaOut
from app.modules.audit import service as audit
from app.modules.users.models import User

MAX_TURNOS = 10


def consultar(db: Session, user: User, d: ConsultaIn, canal: Canal) -> RespuestaOut:
    system = contexto.construir(db, user)
    historial = [{"rol": h.rol, "texto": h.texto} for h in d.historial][-MAX_TURNOS:]
    try:
        texto = gemini.generar(system, historial, d.mensaje.strip())
    except gemini.IAError as e:
        audit.registrar(db, Operacion.CONSULTA_IA, Resultado.FALLIDO, canal, user.id, user.usuario, e.mensaje[:200])
        raise HTTPException(e.status_http, e.mensaje)
    audit.registrar(db, Operacion.CONSULTA_IA, Resultado.EXITOSO, canal, user.id, user.usuario)
    # RF-25: el aviso de información orientativa lo agrega el servidor, no depende de lo que diga el modelo.
    return RespuestaOut(respuesta=texto, orientativo=True, aviso=contexto.AVISO)


def disponible() -> bool:
    return bool(get_settings().gemini_api_key)
