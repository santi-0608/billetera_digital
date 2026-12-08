import { api, clearSesion, getSesion, setSesion, type Rol, type Usuario } from './client'

interface TokenOut {
  access_token: string
  expires_in: number
  usuario: Usuario
}

export interface RegistroDatos {
  nombres: string
  apellidos: string
  documento: string
  correo: string
  usuario: string
  password: string
}

export function solicitarRecuperacion(correo: string): Promise<{ mensaje: string }> {
  return api<{ mensaje: string }>('/auth/password-reset/request', {
    method: 'POST', body: { correo }, auth: false,
  })
}

export function confirmarRecuperacion(datos: {
  correo: string
  codigo: string
  nueva_contrasena: string
}): Promise<{ mensaje: string }> {
  return api<{ mensaje: string }>('/auth/password-reset/confirm', {
    method: 'POST', body: datos, auth: false,
  })
}

export function rutaPorRol(rol: Rol): string {
  return rol === 'administrador' ? '/admin' : rol === 'funcionario' ? '/funcionario' : '/asociado'
}

export async function login(usuario: string, password: string): Promise<Usuario> {
  const r = await api<TokenOut>('/auth/login', { method: 'POST', body: { usuario, password }, auth: false })
  setSesion({ token: r.access_token, usuario: r.usuario })
  return r.usuario
}

export function registrar(datos: RegistroDatos): Promise<Usuario> {
  return api<Usuario>('/auth/register', { method: 'POST', body: datos, auth: false })
}

export async function logout(): Promise<void> {
  try {
    await api<void>('/auth/logout', { method: 'POST' })
  } catch {
    /* aunque falle, se cierra la sesión local */
  }
  clearSesion()
}

/** RF-05: mientras haya actividad se renueva el token; sin actividad, vence solo. */
export function iniciarKeepAlive(cadaMs = 5 * 60 * 1000): () => void {
  let hayActividad = false
  const marcar = () => {
    hayActividad = true
  }
  const eventos = ['click', 'keydown', 'mousemove', 'touchstart']
  eventos.forEach((e) => window.addEventListener(e, marcar, { passive: true }))

  const timer = window.setInterval(async () => {
    if (!hayActividad) return
    hayActividad = false
    try {
      const r = await api<TokenOut>('/auth/refresh', { method: 'POST' })
      const s = getSesion()
      if (s) setSesion({ token: r.access_token, usuario: r.usuario })
    } catch {
      /* si falla por 401, el cliente ya redirige al login */
    }
  }, cadaMs)

  return () => {
    window.clearInterval(timer)
    eventos.forEach((e) => window.removeEventListener(e, marcar))
  }
}
