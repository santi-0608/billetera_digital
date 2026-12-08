import { useCallback, useEffect, useState } from 'react'
import { consultarAuditoria } from '../../api/servicios'
import type { RegistroAuditoria } from '../../api/tipos'
import { fechaHora, mensajeError } from '../../api/format'
import { Alerta, Badge, Paginador, Tarjeta, inputCls, inputStyle, labelCls, labelStyle } from '../../components/ui-gestion'

const LIMIT = 20
const OPERACIONES = [
  'login', 'logout', 'registro_usuario', 'cambio_rol', 'cambio_estado', 'creacion_cuenta', 'movimiento',
  'transferencia', 'solicitud', 'cambio_estado_solicitud', 'afiliacion', 'actualizacion_datos',
  'parametrizacion', 'consulta_ia',
]

export default function Auditoria() {
  const [usuario, setUsuario] = useState('')
  const [usuarioAplicado, setUsuarioAplicado] = useState('')
  const [operacion, setOperacion] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [offset, setOffset] = useState(0)
  const [items, setItems] = useState<RegistroAuditoria[]>([])
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => { setUsuarioAplicado(usuario.trim()); setOffset(0) }, 300)
    return () => clearTimeout(t)
  }, [usuario])

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const r = await consultarAuditoria({
        usuario: usuarioAplicado || undefined, operacion: operacion || undefined,
        desde: desde || undefined, hasta: hasta || undefined, limit: LIMIT, offset,
      })
      setItems(r.items)
      setTotal(r.total)
    } catch (e) {
      setError(mensajeError(e, 'No se pudo consultar la auditoría'))
    } finally {
      setCargando(false)
    }
  }, [usuarioAplicado, operacion, desde, hasta, offset])
  useEffect(() => {
    cargar()
  }, [cargar])

  const cambia = (fn: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { fn(e.target.value); setOffset(0) }

  return (
    <Tarjeta className="overflow-hidden">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 border-b" style={{ borderColor: '#f0fdfe' }}>
        <div>
          <label htmlFor="a-usuario" className={labelCls} style={labelStyle}>Usuario</label>
          <input id="a-usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} placeholder="nombre de usuario" className={inputCls} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="a-op" className={labelCls} style={labelStyle}>Tipo de operación</label>
          <select id="a-op" value={operacion} onChange={cambia(setOperacion)} className={inputCls} style={inputStyle}>
            <option value="">Todas</option>
            {OPERACIONES.map((o) => <option key={o} value={o}>{o.replace(/_/g, ' ')}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="a-desde" className={labelCls} style={labelStyle}>Desde</label>
          <input id="a-desde" type="date" value={desde} onChange={cambia(setDesde)} className={inputCls} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="a-hasta" className={labelCls} style={labelStyle}>Hasta</label>
          <input id="a-hasta" type="date" value={hasta} onChange={cambia(setHasta)} className={inputCls} style={inputStyle} />
        </div>
      </div>

      {error && <div className="p-4"><Alerta msg={error} onRetry={cargar} /></div>}

      <div className="overflow-x-auto">
        <table className="w-full text-sm" style={{ minWidth: '680px' }}>
          <thead>
            <tr style={{ background: '#f0fdfe', borderBottom: '1px solid #cffafe' }}>
              {['Fecha', 'Usuario', 'Operación', 'Resultado', 'Canal', 'Detalle'].map((h) => (
                <th key={h} scope="col" className="text-left px-4 py-3 text-xs font-semibold" style={{ color: '#6b8fa3' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cargando && <tr><td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>Cargando...</td></tr>}
            {!cargando && !error && items.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>No hay registros con esos filtros</td></tr>}
            {!cargando && items.map((r, i) => (
              <tr key={r.id} style={{ borderBottom: i < items.length - 1 ? '1px solid #f0fdfe' : undefined }}>
                <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: '#6b8fa3' }}>{fechaHora(r.fecha)}</td>
                <td className="px-4 py-3 text-xs" style={{ color: '#0c4a6e' }}>{r.usuario ?? '—'}</td>
                <td className="px-4 py-3 text-xs" style={{ color: '#0c4a6e' }}>{r.operacion.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3"><Badge texto={r.resultado === 'exitoso' ? 'Exitoso' : 'Fallido'} color={r.resultado === 'exitoso' ? '#10b981' : '#ef4444'} /></td>
                <td className="px-4 py-3 text-xs" style={{ color: '#6b8fa3' }}>{r.canal === 'movil' ? 'Móvil' : 'Web'}</td>
                <td className="px-4 py-3 text-xs" style={{ color: '#6b8fa3' }}>{r.detalle ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginador total={total} limit={LIMIT} offset={offset} onChange={setOffset} />
    </Tarjeta>
  )
}
