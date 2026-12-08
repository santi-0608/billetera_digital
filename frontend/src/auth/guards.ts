import { redirect } from 'react-router'
import { getSesion, type Rol } from '../api/client'
import { rutaPorRol } from '../api/auth'

/** Loader de rutas: exige sesión y el rol indicado (la API vuelve a validar, RS-02). */
export function requireRol(rol: Rol) {
  return () => {
    const s = getSesion()
    if (!s) throw redirect('/')
    if (s.usuario.rol !== rol) throw redirect(rutaPorRol(s.usuario.rol))
    return null
  }
}
