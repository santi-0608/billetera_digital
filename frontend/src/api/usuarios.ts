import { api, type Rol, type Usuario } from './client'

export async function listarUsuarios(): Promise<{ total: number; items: Usuario[] }> {
  return api('/usuarios?limit=100')
}

export function cambiarRol(id: number, rol: Rol): Promise<Usuario> {
  return api(`/usuarios/${id}/rol`, { method: 'PATCH', body: { rol } })
}

export function cambiarEstado(id: number, activo: boolean): Promise<Usuario> {
  return api(`/usuarios/${id}/estado`, { method: 'PATCH', body: { activo } })
}
