from enum import Enum


class Rol(str, Enum):
    ADMINISTRADOR = "administrador"
    FUNCIONARIO = "funcionario"
    ASOCIADO = "asociado"


class Afiliacion(str, Enum):
    PENDIENTE = "pendiente"
    AFILIADO = "afiliado"


class Canal(str, Enum):
    WEB = "web"
    MOVIL = "movil"


class Resultado(str, Enum):
    EXITOSO = "exitoso"
    FALLIDO = "fallido"


class Operacion(str, Enum):
    LOGIN = "login"
    LOGOUT = "logout"
    REGISTRO_USUARIO = "registro_usuario"
    CAMBIO_ROL = "cambio_rol"
    CAMBIO_ESTADO = "cambio_estado"
    CREACION_CUENTA = "creacion_cuenta"
    MOVIMIENTO = "movimiento"
    TRANSFERENCIA = "transferencia"
    SOLICITUD = "solicitud"
    CAMBIO_ESTADO_SOLICITUD = "cambio_estado_solicitud"
    RECUPERACION_PASSWORD = "recuperacion_password"
    AFILIACION = "afiliacion"
    ACTUALIZACION_DATOS = "actualizacion_datos"
    PARAMETRIZACION = "parametrizacion"
    CONSULTA_IA = "consulta_ia"


class EstadoCuenta(str, Enum):
    ACTIVA = "activa"
    BLOQUEADA = "bloqueada"
    CERRADA = "cerrada"


class Categoria(str, Enum):
    CUENTA = "cuenta"
    BOLSILLO = "bolsillo"


class TipoMovimiento(str, Enum):
    ABONO = "abono"
    CARGO = "cargo"
    AJUSTE = "ajuste"
    TRANSFERENCIA_ENVIADA = "transferencia_enviada"
    TRANSFERENCIA_RECIBIDA = "transferencia_recibida"


class TipoSolicitud(str, Enum):
    BLOQUEO = "bloqueo"
    DESBLOQUEO = "desbloqueo"
    ACTUALIZACION_DATOS = "actualizacion_datos"
    SOPORTE = "soporte"
