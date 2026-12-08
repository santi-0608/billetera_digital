"""Cliente de la API real de Gemini (RS-04). La clave solo vive en variables de entorno (RS-05)."""
from app.core.config import get_settings

URL = "https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent"


class IAError(Exception):
    def __init__(self, status_http: int, mensaje: str):
        super().__init__(mensaje)
        self.status_http = status_http
        self.mensaje = mensaje


def armar_payload(system: str, historial: list[dict], mensaje: str) -> dict:
    """historial: [{'rol': 'usuario'|'asistente', 'texto': str}] (ya recortado)."""
    contenidos = []
    for h in historial:
        rol = "user" if h["rol"] == "usuario" else "model"
        # La conversación debe empezar con un turno del usuario
        if not contenidos and rol == "model":
            continue
        contenidos.append({"role": rol, "parts": [{"text": h["texto"]}]})
    contenidos.append({"role": "user", "parts": [{"text": mensaje}]})
    return {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": contenidos,
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 900},
    }


def extraer_texto(respuesta: dict) -> str:
    bloqueo = (respuesta.get("promptFeedback") or {}).get("blockReason")
    if bloqueo:
        return "No puedo responder esa consulta. Intente reformularla."
    candidatos = respuesta.get("candidates") or []
    if not candidatos:
        raise IAError(502, "El asistente no devolvió respuesta")
    partes = (candidatos[0].get("content") or {}).get("parts") or []
    texto = "".join(p.get("text", "") for p in partes).strip()
    if not texto:
        if candidatos[0].get("finishReason") == "SAFETY":
            return "No puedo responder esa consulta. Intente reformularla."
        raise IAError(502, "El asistente devolvió una respuesta vacía")
    return texto


def generar(system: str, historial: list[dict], mensaje: str) -> str:
    s = get_settings()
    if not s.gemini_api_key:
        raise IAError(503, "El asistente no está configurado en el servidor (falta GEMINI_API_KEY)")
    import httpx  # import tardío: solo se necesita al llamar a la IA

    try:
        r = httpx.post(
            URL.format(modelo=s.gemini_model),
            headers={"x-goog-api-key": s.gemini_api_key, "Content-Type": "application/json"},
            json=armar_payload(system, historial, mensaje),
            timeout=s.gemini_timeout,  # RNF-005(c): 10 s
        )
    except httpx.TimeoutException:
        raise IAError(504, "El asistente tardó demasiado en responder. Intente de nuevo")
    except httpx.HTTPError:
        raise IAError(502, "No se pudo contactar al proveedor de IA")

    if r.status_code == 429:
        raise IAError(429, "Se alcanzó el límite de uso de la IA. Espere un momento e intente de nuevo")
    if r.status_code in (400, 401, 403, 404):
        # No se devuelve el detalle del proveedor: podría revelar datos de la configuración
        raise IAError(502, "El proveedor de IA rechazó la solicitud (revise GEMINI_API_KEY y GEMINI_MODEL)")
    if r.status_code != 200:
        raise IAError(502, "El proveedor de IA no está disponible en este momento")
    return extraer_texto(r.json())
