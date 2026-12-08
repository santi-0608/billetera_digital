"""Configuración leída de variables de entorno (RS-05: nunca claves en el repositorio)."""
import os
from dataclasses import dataclass
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()

_DEFAULT_SECRET = "cambie-esta-clave-en-desarrollo"


@dataclass(frozen=True)
class Settings:
    app_env: str
    database_url: str
    jwt_secret: str
    jwt_algorithm: str
    token_minutes: int
    cors_origins: list[str]
    tz_offset_hours: int
    gemini_api_key: str
    gemini_model: str
    gemini_timeout: float
    smtp_host: str
    smtp_port: int
    smtp_username: str
    smtp_password: str
    smtp_from_email: str
    smtp_use_tls: bool


@lru_cache
def get_settings() -> Settings:
    s = Settings(
        app_env=os.getenv("APP_ENV", "development"),
        database_url=os.getenv("DATABASE_URL", "sqlite:///./dev.db"),
        jwt_secret=os.getenv("JWT_SECRET", _DEFAULT_SECRET),
        jwt_algorithm="HS256",
        token_minutes=int(os.getenv("TOKEN_MINUTES", "30")),
        tz_offset_hours=int(os.getenv("TZ_OFFSET_HORAS", "-5")),  # Colombia (UTC-5)
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-flash-latest").strip(),
        gemini_timeout=float(os.getenv("GEMINI_TIMEOUT", "10")),
        smtp_host=os.getenv("SMTP_HOST", "").strip(),
        smtp_port=int(os.getenv("SMTP_PORT", "587")),
        smtp_username=os.getenv("SMTP_USERNAME", "").strip(),
        smtp_password=os.getenv("SMTP_PASSWORD", ""),
        smtp_from_email=os.getenv("SMTP_FROM_EMAIL", "").strip(),
        smtp_use_tls=os.getenv("SMTP_USE_TLS", "true").strip().lower() in {"1", "true", "yes"},
        cors_origins=[
            o.strip()
            for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:8081").split(",")
            if o.strip()
        ],
    )
    if s.app_env == "production" and (s.jwt_secret == _DEFAULT_SECRET or len(s.jwt_secret) < 32):
        raise RuntimeError("En producción JWT_SECRET debe ser propio y de al menos 32 caracteres.")
    return s
