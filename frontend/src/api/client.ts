// Cliente HTTP único hacia la API (RNF-002: el frontend nunca toca la base de datos).

const BASE: string = import.meta.env?.VITE_API_URL ?? 'http://localhost:8000/api'

export type Rol = 'administrador' | 'funcionario' | 'asociado'

export interface Usuario {
  id: number
  nombres: string
  apellidos: string
  documento: string
  correo: string
  usuario: string
  rol: Rol
  activo: boolean
  afiliacion: 'pendiente' | 'afiliado'
  creado_en: string
  ultimo_acceso: string | null
}

export interface Sesion {
  token: string
  usuario: Usuario
}

const KEY = 'billetera.sesion'

export function getSesion(): Sesion | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Sesion) : null
  } catch {
    return null
  }
}

export function setSesion(s: Sesion): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* sin almacenamiento disponible */
  }
}

export function clearSesion(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* nada */
  }
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function mensajeDe(detail: unknown): string {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    // Errores de validación (422) de FastAPI
    return detail
      .map((d: { loc?: unknown[]; msg?: string }) => {
        const campo = Array.isArray(d.loc) ? String(d.loc[d.loc.length - 1]) : ''
        const msg = (d.msg ?? '').replace(/^Value error, /, '')
        return campo ? `${campo}: ${msg}` : msg
      })
      .join('. ')
  }
  return 'Ocurrió un error inesperado'
}

interface Opciones {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT'
  body?: unknown
  auth?: boolean
}

export async function api<T>(path: string, { method = 'GET', body, auth = true }: Opciones = {}): Promise<T> {
  const headers: Record<string, string> = { 'X-Canal': 'web' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const s = getSesion()
    if (s) headers.Authorization = `Bearer ${s.token}`
  }

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor. Verifique que el backend esté en ejecución.')
  }

  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)

  if (!res.ok) {
    if (res.status === 401 && auth) {
      // Sesión vencida o usuario desactivado: volver al login
      clearSesion()
      window.location.assign('/')
    }
    throw new ApiError(res.status, mensajeDe(data?.detail))
  }
  return data as T
}
