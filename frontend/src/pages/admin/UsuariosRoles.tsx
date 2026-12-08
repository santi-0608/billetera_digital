import { useEffect, useState } from 'react'
import { ApiError, getSesion, type Rol, type Usuario } from '../../api/client'
import { cambiarEstado, cambiarRol, listarUsuarios } from '../../api/usuarios'

const ROLES: { valor: Rol; etiqueta: string }[] = [
  { valor: 'asociado', etiqueta: 'Asociado' },
  { valor: 'funcionario', etiqueta: 'Funcionario' },
  { valor: 'administrador', etiqueta: 'Administrador' },
]
const etiquetaRol = (r: Rol) => ROLES.find((x) => x.valor === r)?.etiqueta ?? r

const rolColor: Record<Rol, string> = { administrador: '#7c3aed', funcionario: '#0891b2', asociado: '#0e7490' }
const colorEstado = (activo: boolean) => (activo ? '#10b981' : '#6b8fa3')

function formatoFecha(iso: string | null) {
  if (!iso) return 'Nunca'
  // El backend entrega UTC sin zona: se interpreta como UTC y se muestra en hora local
  return new Date(iso + 'Z').toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function UsuariosRoles() {
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [guardando, setGuardando] = useState(false)

  const [search, setSearch] = useState('')
  const [rolFiltro, setRolFiltro] = useState<'Todos' | Rol>('Todos')
  const [selected, setSelected] = useState<Usuario | null>(null)
  const [editRol, setEditRol] = useState<Rol>('asociado')
  const [editActivo, setEditActivo] = useState(true)

  const yo = getSesion()?.usuario.id

  async function cargar() {
    setCargando(true)
    setError('')
    try {
      const r = await listarUsuarios()
      setUsuarios(r.items)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los usuarios')
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar()
  }, [])

  const filtrados = usuarios.filter((u) => {
    const t = search.toLowerCase()
    const okSearch =
      `${u.nombres} ${u.apellidos}`.toLowerCase().includes(t) ||
      u.correo.toLowerCase().includes(t) ||
      u.usuario.toLowerCase().includes(t)
    return okSearch && (rolFiltro === 'Todos' || u.rol === rolFiltro)
  })

  function seleccionar(u: Usuario) {
    setSelected(u)
    setEditRol(u.rol)
    setEditActivo(u.activo)
    setAviso('')
    setError('')
  }

  async function guardar() {
    if (!selected) return
    setGuardando(true)
    setError('')
    setAviso('')
    try {
      let actual = selected
      if (editRol !== selected.rol) actual = await cambiarRol(selected.id, editRol)
      if (editActivo !== selected.activo) actual = await cambiarEstado(selected.id, editActivo)
      setSelected(actual)
      setUsuarios((lista) => lista.map((u) => (u.id === actual.id ? actual : u)))
      setAviso('Cambios guardados')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron guardar los cambios')
    } finally {
      setGuardando(false)
    }
  }

  const esYo = selected?.id === yo
  const sinCambios = !selected || (editRol === selected.rol && editActivo === selected.activo)

  return (
    <div className="space-y-4">
      {/* Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Total usuarios', value: usuarios.length, icon: '👥' },
          { label: 'Activos', value: usuarios.filter((u) => u.activo).length, icon: '✓', color: '#10b981' },
          { label: 'Inactivos', value: usuarios.filter((u) => !u.activo).length, icon: '⚠', color: '#6b8fa3' },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl px-5 py-4 flex items-center gap-4" style={{ background: '#fff', border: '1px solid #cffafe' }}>
            <span className="text-2xl">{s.icon}</span>
            <div>
              <p className="font-display text-3xl" style={{ color: s.color ?? '#0c4a6e' }}>{s.value}</p>
              <p className="text-xs" style={{ color: '#6b8fa3' }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {error && !selected && (
        <p role="alert" className="text-sm rounded-xl px-4 py-3" style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}>
          {error}{' '}
          <button onClick={cargar} className="underline font-semibold">Reintentar</button>
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl overflow-hidden" style={{ background: '#fff', border: '1px solid #cffafe' }}>
          <div className="flex items-center gap-3 p-4 border-b flex-wrap" style={{ borderColor: '#f0fdfe' }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar usuario..."
              aria-label="Buscar usuario"
              className="flex-1 min-w-[160px] px-4 py-2 rounded-xl text-sm outline-none border-2 focus:border-cyan-400"
              style={{ border: '2px solid #cffafe', color: '#0c4a6e' }}
            />
            {(['Todos', ...ROLES.map((r) => r.valor)] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRolFiltro(r)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap"
                style={{ background: rolFiltro === r ? '#0891b2' : '#ecfeff', color: rolFiltro === r ? '#fff' : '#0891b2' }}
              >
                {r === 'Todos' ? 'Todos' : etiquetaRol(r)}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm" style={{ minWidth: '520px' }}>
              <thead>
                <tr style={{ background: '#f0fdfe', borderBottom: '1px solid #cffafe' }}>
                  {['Usuario', 'Rol', 'Estado', 'Último acceso'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold" style={{ color: '#6b8fa3' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cargando && (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>Cargando...</td></tr>
                )}
                {!cargando && filtrados.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>No hay usuarios para mostrar</td></tr>
                )}
                {filtrados.map((u, i) => (
                  <tr
                    key={u.id}
                    onClick={() => seleccionar(u)}
                    className="cursor-pointer transition-all hover:bg-cyan-50"
                    style={{ borderBottom: i < filtrados.length - 1 ? '1px solid #f0fdfe' : undefined, background: selected?.id === u.id ? '#ecfeff' : undefined }}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0" style={{ background: rolColor[u.rol] }}>
                          {`${u.nombres[0] ?? ''}${u.apellidos[0] ?? ''}`.toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-xs" style={{ color: '#0c4a6e' }}>{u.nombres} {u.apellidos}</p>
                          <p className="text-xs" style={{ color: '#6b8fa3' }}>{u.usuario} · {u.correo}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: `${rolColor[u.rol]}15`, color: rolColor[u.rol] }}>{etiquetaRol(u.rol)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: `${colorEstado(u.activo)}15`, color: colorEstado(u.activo) }}>{u.activo ? 'Activo' : 'Inactivo'}</span>
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: '#6b8fa3' }}>{formatoFecha(u.ultimo_acceso)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detalle */}
        <div className="rounded-2xl p-5" style={{ background: '#fff', border: '1px solid #cffafe' }}>
          {!selected ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center py-12">
              <span className="text-4xl">👤</span>
              <p className="text-sm" style={{ color: '#6b8fa3' }}>Selecciona un usuario para editar</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-2 pb-3 border-b" style={{ borderColor: '#cffafe' }}>
                <div className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold text-white" style={{ background: rolColor[selected.rol] }}>
                  {`${selected.nombres[0] ?? ''}${selected.apellidos[0] ?? ''}`.toUpperCase()}
                </div>
                <h3 className="font-semibold text-sm" style={{ color: '#0c4a6e' }}>{selected.nombres} {selected.apellidos}</h3>
                <p className="text-xs" style={{ color: '#6b8fa3' }}>{selected.correo}</p>
                <p className="text-xs" style={{ color: '#6b8fa3' }}>
                  Afiliación: <strong>{selected.afiliacion === 'afiliado' ? 'Afiliado' : 'Pendiente'}</strong>
                </p>
              </div>

              <div>
                <label htmlFor="rol" className="text-xs font-medium mb-1 block" style={{ color: '#6b8fa3' }}>Rol</label>
                <select
                  id="rol"
                  value={editRol}
                  disabled={esYo}
                  onChange={(e) => setEditRol(e.target.value as Rol)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border-2 disabled:opacity-60"
                  style={{ border: '2px solid #cffafe', color: '#0c4a6e' }}
                >
                  {ROLES.map((r) => <option key={r.valor} value={r.valor}>{r.etiqueta}</option>)}
                </select>
              </div>

              <div>
                <span className="text-xs font-medium mb-1 block" style={{ color: '#6b8fa3' }}>Estado</span>
                <div className="flex gap-2">
                  {[true, false].map((v) => (
                    <button
                      key={String(v)}
                      disabled={esYo}
                      onClick={() => setEditActivo(v)}
                      className="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all border disabled:opacity-60"
                      style={{ borderColor: editActivo === v ? colorEstado(v) : '#cffafe', background: editActivo === v ? `${colorEstado(v)}15` : '#fff', color: colorEstado(v) }}
                    >
                      {v ? 'Activo' : 'Inactivo'}
                    </button>
                  ))}
                </div>
              </div>

              {esYo && (
                <p className="text-xs" style={{ color: '#6b8fa3' }}>No puede cambiar su propio rol ni desactivarse.</p>
              )}
              {error && <p role="alert" className="text-xs" style={{ color: '#b91c1c' }}>{error}</p>}
              {aviso && <p role="status" className="text-xs" style={{ color: '#047857' }}>{aviso}</p>}

              <button
                onClick={guardar}
                disabled={esYo || sinCambios || guardando}
                className="w-full py-2.5 rounded-xl font-semibold text-white disabled:opacity-50"
                style={{ background: 'linear-gradient(90deg,#0891b2,#06b6d4)' }}
              >
                {guardando ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
