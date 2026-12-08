// Tipos de la API (contrato con el backend). El dinero es un número en COP; las fechas son ISO en UTC.
import type { Usuario } from './client'

export type Lista<T> = { total: number; items: T[] }

export type TipoMovimiento = 'abono' | 'cargo' | 'ajuste' | 'transferencia_enviada' | 'transferencia_recibida'
export type EstadoCuenta = 'activa' | 'bloqueada' | 'cerrada'
export type TipoSolicitud = 'bloqueo' | 'desbloqueo' | 'actualizacion_datos' | 'soporte'

export interface Beneficiario {
  id?: number
  nombre: string
  parentesco: string
  porcentaje: number
}

export interface DatosAsociado {
  telefono: string | null
  direccion: string | null
  fecha_nacimiento: string | null // YYYY-MM-DD
  fecha_afiliacion: string | null
}

export interface Perfil {
  usuario: Usuario
  datos: DatosAsociado
  beneficiarios: Beneficiario[]
}

export interface AsociadoResumen extends Usuario {
  telefono: string | null
  fecha_afiliacion: string | null
  num_productos: number
}

export interface TipoProducto {
  id: number
  nombre: string
  categoria: 'cuenta' | 'bolsillo'
  descripcion: string | null
  activo: boolean
}

export interface Cuenta {
  id: number
  numero: string
  nombre: string
  categoria: 'cuenta' | 'bolsillo'
  tipo_producto_id: number
  tipo_producto: string
  saldo: number
  estado: EstadoCuenta
  creado_en: string
}

export interface Movimiento {
  id: number
  cuenta_id: number
  cuenta_numero: string
  cuenta_nombre: string
  tipo: TipoMovimiento
  monto: number // con signo: positivo abona, negativo carga
  saldo_posterior: number
  concepto: string
  categoria: string | null
  fecha: string
  responsable: string | null
  contraparte: string | null
}

export interface Extracto {
  titular: { nombre: string; documento: string }
  cuenta: { numero: string; nombre: string; categoria: string }
  desde: string
  hasta: string
  saldo_inicial: number
  total_abonos: number
  total_cargos: number
  saldo_final: number
  movimientos: Movimiento[]
}

export interface ValidacionTransferencia {
  valida: boolean
  motivo: string | null
  monto: number
  origen: { id: number; numero: string; nombre: string; saldo: number } | null
  destino: { numero: string; titular: string; estado: EstadoCuenta } | null
  limite_por_operacion: number
}

export interface Transferencia {
  id: number
  estado: 'exitosa' | 'rechazada'
  motivo: string | null
  monto: number
  concepto: string | null
  origen_numero: string
  destino_numero: string
  destino_titular: string
  fecha: string
}

export interface EstadoSolicitud {
  id: number
  nombre: string
  final: boolean
  aprobatorio: boolean
  orden: number
  activo: boolean
}

export interface PersonaRef {
  id: number
  usuario: string
  nombre: string
  documento?: string
}

export interface Solicitud {
  id: number
  tipo: TipoSolicitud
  asunto: string
  descripcion: string
  estado: { id: number; nombre: string; final: boolean }
  cuenta_id: number | null
  cuenta_numero: string | null
  responsable: PersonaRef | null
  solicitante: PersonaRef
  creado_en: string
  actualizado_en: string
  adjuntos: { id: number; nombre: string; tamano_kb: number }[]
  historial: { fecha: string; usuario: string | null; estado: string; comentario: string | null }[]
}

export interface Notificacion {
  id: number
  titulo: string
  mensaje: string
  tipo: string
  leida: boolean
  fecha: string
}

export interface Indicadores {
  desde: string
  hasta: string
  solicitudes_pendientes: number
  solicitudes_por_estado: { estado: string; cantidad: number }[]
  movimientos_periodo: { cantidad: number; total_abonos: number; total_cargos: number }
  asociados_activos: number
  asociados_pendientes_afiliacion: number
  movimientos_por_dia: { fecha: string; abonos: number; cargos: number }[]
}

export interface Parametro {
  clave: string
  valor: number
  descripcion: string
  unidad: string
}

export interface RegistroAuditoria {
  id: number
  fecha: string
  usuario_id: number | null
  usuario: string | null
  operacion: string
  resultado: string
  canal: string
  detalle: string | null
}

export interface RespuestaAsistente {
  respuesta: string
  orientativo: boolean
  aviso: string
}
