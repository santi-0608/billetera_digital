"""Pruebas de la integración con Gemini que no necesitan red ni FastAPI."""
import os

os.environ.setdefault("JWT_SECRET", "clave-de-pruebas-clave-de-pruebas-123456")
import pytest

from app.modules.asistente import gemini


def test_payload_tiene_instruccion_de_sistema_y_turnos():
    p = gemini.armar_payload("REGLAS", [{"rol": "asistente", "texto": "hola"}, {"rol": "usuario", "texto": "q1"},
                                       {"rol": "asistente", "texto": "r1"}], "q2")
    assert p["systemInstruction"]["parts"][0]["text"] == "REGLAS"
    roles = [c["role"] for c in p["contents"]]
    assert roles == ["user", "model", "user"]  # se descarta el primer turno del asistente
    assert p["contents"][-1]["parts"][0]["text"] == "q2"


def test_extraer_texto_normal():
    r = {"candidates": [{"content": {"parts": [{"text": "Hola "}, {"text": "mundo"}]}}]}
    assert gemini.extraer_texto(r) == "Hola mundo"


def test_extraer_texto_bloqueado():
    assert "No puedo" in gemini.extraer_texto({"promptFeedback": {"blockReason": "SAFETY"}})


def test_extraer_texto_vacio_es_error():
    with pytest.raises(gemini.IAError):
        gemini.extraer_texto({"candidates": []})


def test_sin_clave_responde_503(monkeypatch):
    from app.core import config
    s = config.get_settings()
    monkeypatch.setattr(gemini, "get_settings", lambda: type(s)(**{**s.__dict__, "gemini_api_key": ""}))
    with pytest.raises(gemini.IAError) as e:
        gemini.generar("x", [], "hola")
    assert e.value.status_http == 503
