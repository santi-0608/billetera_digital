"""Importa todos los modelos para que Alembic y los tests vean el esquema completo."""
from app.core.database import Base  # noqa: F401
from app.modules.asociados.models import Asociado, Beneficiario  # noqa: F401
from app.modules.audit.models import AuditLog  # noqa: F401
from app.modules.auth.models import PasswordResetCode  # noqa: F401
from app.modules.cuentas.models import Cuenta  # noqa: F401
from app.modules.movimientos.models import Movimiento, Transferencia  # noqa: F401
from app.modules.notificaciones.models import Notificacion  # noqa: F401
from app.modules.parametrizacion.models import EstadoSolicitud, Parametro, TipoProducto  # noqa: F401
from app.modules.solicitudes.models import Solicitud, SolicitudAdjunto, SolicitudHistorial  # noqa: F401
from app.modules.users.models import User  # noqa: F401
