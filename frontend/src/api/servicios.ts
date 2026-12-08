// Una función por endpoint de la API. Las pantallas importan desde aquí.
import { api } from './client'
import type {
  AsociadoResumen, Beneficiario, Cuenta, EstadoSolicitud, Extracto, Indicadores, Lista, Movimiento,
  Notificacion, Parametro, Perfil, RegistroAuditoria, RespuestaAsistente, Solicitud, TipoProducto,
  TipoSolicitud, Transferencia, ValidacionTransferencia,
} from './tipos'

/** Arma una query string ignorando valores vacíos. */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

// ---------- Perfil del asociado (RF-08) ----------
export const obtenerPerfil = () => api<Perfil>('/perfil')
export const actualizarContacto = (d: { telefono?: string; correo?: string; direccion?: string }) =>
  api<Perfil>('/perfil/contacto', { method: 'PATCH', body: d })

// ---------- Funcionario: asociados y afiliación (RF-07) ----------
export const listarAsociados = (f: { q?: string; afiliacion?: 'pendiente' | 'afiliado'; limit?: number; offset?: number } = {}) =>
  api<Lista<AsociadoResumen>>(`/asociados${qs(f)}`)
export const obtenerAsociado = (id: number) => api<Perfil & { cuentas: Cuenta[] }>(`/asociados/${id}`)
export interface DatosAsociadoIn {
  nombres: string
  apellidos: string
  documento: string
  fecha_nacimiento: string
  telefono: string
  direccion: string
  beneficiarios: Omit<Beneficiario, 'id'>[]
}
export const guardarDatosAsociado = (id: number, d: DatosAsociadoIn) =>
  api<Perfil>(`/asociados/${id}/datos`, { method: 'PUT', body: d })
export const afiliarAsociado = (id: number) => api<Perfil>(`/asociados/${id}/afiliar`, { method: 'POST' })
export const cuentasDeAsociado = (id: number) => api<Cuenta[]>(`/asociados/${id}/cuentas`)
export const movimientosDeAsociado = (id: number, f: MovFiltro = {}) =>
  api<Lista<Movimiento>>(`/asociados/${id}/movimientos${qs(f)}`)

// ---------- Cuentas y bolsillos (RF-09, RF-10) ----------
export const listarTiposProducto = (todos = false) => api<TipoProducto[]>(`/tipos-producto${qs({ todos })}`)
export const listarCuentas = () => api<Cuenta[]>('/cuentas')
export const crearCuenta = (d: { tipo_producto_id: number; nombre: string }) =>
  api<Cuenta>('/cuentas', { method: 'POST', body: d })

// ---------- Movimientos, historial y extracto (RF-11, RF-15, RF-16) ----------
export interface MovFiltro {
  cuenta_id?: number
  tipo?: string
  desde?: string // YYYY-MM-DD
  hasta?: string
  limit?: number
  offset?: number
}
export const listarMovimientos = (f: MovFiltro = {}) => api<Lista<Movimiento>>(`/movimientos${qs(f)}`)
export const registrarMovimiento = (d: {
  cuenta_id: number
  tipo: 'abono' | 'cargo' | 'ajuste'
  monto: number
  concepto: string
  categoria?: string
}) => api<Movimiento>('/movimientos', { method: 'POST', body: d })
export const obtenerExtracto = (cuentaId: number, desde: string, hasta: string) =>
  api<Extracto>(`/cuentas/${cuentaId}/extracto${qs({ desde, hasta })}`)

// ---------- Transferencias (RF-12, RF-13, RF-14) ----------
export interface TransferenciaIn {
  cuenta_origen_id: number
  numero_destino: string
  monto: number
  concepto?: string
}
export const validarTransferencia = (d: TransferenciaIn) =>
  api<ValidacionTransferencia>('/transferencias/validar', { method: 'POST', body: d })
export const ejecutarTransferencia = (d: TransferenciaIn) =>
  api<Transferencia>('/transferencias', { method: 'POST', body: { ...d, confirmar: true } })
export const listarTransferencias = () => api<Lista<Transferencia>>('/transferencias')

// ---------- Solicitudes (RF-17 a RF-21) ----------
export const listarEstadosSolicitud = (todos = false) =>
  api<EstadoSolicitud[]>(`/estados-solicitud${qs({ todos })}`)
export const radicarSolicitud = (d: {
  tipo: TipoSolicitud
  asunto: string
  descripcion: string
  cuenta_id?: number
  adjuntos?: { nombre: string; tamano_kb: number }[]
}) => api<Solicitud>('/solicitudes', { method: 'POST', body: d })
export const adjuntarSoporte = (id: number, d: { nombre: string; tamano_kb: number }) =>
  api<Solicitud>(`/solicitudes/${id}/adjuntos`, { method: 'POST', body: d })
export const misSolicitudes = (f: { estado_id?: number } = {}) => api<Lista<Solicitud>>(`/solicitudes/mias${qs(f)}`)
export const listarSolicitudes = (f: { estado_id?: number; tipo?: string; responsable_id?: number; q?: string; limit?: number; offset?: number } = {}) =>
  api<Lista<Solicitud>>(`/solicitudes${qs(f)}`)
export const obtenerSolicitud = (id: number) => api<Solicitud>(`/solicitudes/${id}`)
export const cambiarEstadoSolicitud = (id: number, d: { estado_id: number; comentario?: string }) =>
  api<Solicitud>(`/solicitudes/${id}/estado`, { method: 'PATCH', body: d })
export const reasignarSolicitud = (id: number, responsable_id: number) =>
  api<Solicitud>(`/solicitudes/${id}/responsable`, { method: 'PATCH', body: { responsable_id } })
export const listarFuncionarios = () => api<{ id: number; usuario: string; nombre: string }[]>('/funcionarios')

// ---------- Notificaciones (RF-22, RF-23) ----------
export const listarNotificaciones = (solo_no_leidas = false) =>
  api<Lista<Notificacion> & { no_leidas: number }>(`/notificaciones${qs({ solo_no_leidas })}`)
export const marcarLeida = (id: number) => api<Notificacion>(`/notificaciones/${id}/leida`, { method: 'PATCH' })
export const marcarTodasLeidas = () => api<void>('/notificaciones/leer-todas', { method: 'POST' })

// ---------- Indicadores (RF-26) ----------
export const obtenerIndicadores = () => api<Indicadores>('/indicadores')

// ---------- Parametrización (RF-03) ----------
export const crearTipoProducto = (d: { nombre: string; categoria: 'cuenta' | 'bolsillo'; descripcion?: string }) =>
  api<TipoProducto>('/tipos-producto', { method: 'POST', body: d })
export const editarTipoProducto = (id: number, d: { nombre?: string; descripcion?: string; activo?: boolean }) =>
  api<TipoProducto>(`/tipos-producto/${id}`, { method: 'PATCH', body: d })
export const listarParametros = () => api<Parametro[]>('/parametros')
export const guardarParametro = (clave: string, valor: number) =>
  api<Parametro>(`/parametros/${clave}`, { method: 'PUT', body: { valor } })
export const crearEstadoSolicitud = (d: { nombre: string; final: boolean; aprobatorio: boolean }) =>
  api<EstadoSolicitud>('/estados-solicitud', { method: 'POST', body: d })
export const editarEstadoSolicitud = (id: number, d: { nombre?: string; activo?: boolean; orden?: number }) =>
  api<EstadoSolicitud>(`/estados-solicitud/${id}`, { method: 'PATCH', body: d })

// ---------- Auditoría (RF-06) ----------
export const consultarAuditoria = (f: { usuario?: string; operacion?: string; desde?: string; hasta?: string; limit?: number; offset?: number } = {}) =>
  api<Lista<RegistroAuditoria>>(`/auditoria${qs(f)}`)

// ---------- Asistente IA (RF-24, RF-25) ----------
export const consultarAsistente = (mensaje: string, historial: { rol: 'usuario' | 'asistente'; texto: string }[]) =>
  api<RespuestaAsistente>('/asistente/consultar', { method: 'POST', body: { mensaje, historial } })
export const estadoAsistente = () => api<{ disponible: boolean }>('/asistente/estado')
