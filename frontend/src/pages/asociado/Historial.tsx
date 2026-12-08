import { useEffect, useState } from 'react'
import { moneda, fechaHora, mensajeError } from '../../api/format'
import { listarCuentas, listarMovimientos } from '../../api/servicios'
import type { Lista, Movimiento } from '../../api/tipos'
import {
  Cargando, ErrorCaja, ETIQUETA_TIPO, Tarjeta, Vacio, inputClass, inputStyle, labelClass, labelStyle, useAsync,
} from './_ui'

const LIMITE = 20

export default function Historial() {
  const { data: cuentas } = useAsync(listarCuentas)
  const [cuentaId, setCuentaId] = useState('')
  const [tipo, setTipo] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [offset, setOffset] = useState(0)
  const [lista, setLista] = useState<Lista<Movimiento> | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    setError('')
    listarMovimientos({
      cuenta_id: cuentaId ? Number(cuentaId) : undefined,
      tipo: tipo || undefined,
      desde: desde || undefined,
      hasta: hasta || undefined,
      limit: LIMITE,
      offset,
    })
      .then((r) => vigente && setLista(r))
      .catch((e) => vigente && setError(mensajeError(e, 'No se pudo cargar el historial')))
      .finally(() => vigente && setCargando(false))
    return () => {
      vigente = false
    }
  }, [cuentaId, tipo, desde, hasta, offset, intento])

  const filtrar = (fn: () => void) => () => {
    fn()
    setOffset(0)
  }

  const total = lista?.total ?? 0
  const pagina = Math.floor(offset / LIMITE) + 1
  const paginas = Math.max(1, Math.ceil(total / LIMITE))

  return (
    <div className="space-y-4">
      <Tarjeta>
        <h2 className="font-semibold text-lg mb-3" style={{ color: '#0c4a6e' }}>Historial de operaciones</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="f-cuenta" className={labelClass} style={labelStyle}>Cuenta</label>
            <select id="f-cuenta" value={cuentaId} onChange={(e) => { const v = e.target.value; filtrar(() => setCuentaId(v))() }} className={inputClass} style={inputStyle}>
              <option value="">Todas</option>
              {(cuentas ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.numero}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-tipo" className={labelClass} style={labelStyle}>Tipo</label>
            <select id="f-tipo" value={tipo} onChange={(e) => { const v = e.target.value; filtrar(() => setTipo(v))() }} className={inputClass} style={inputStyle}>
              <option value="">Todos</option>
              {Object.entries(ETIQUETA_TIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-desde" className={labelClass} style={labelStyle}>Desde</label>
            <input id="f-desde" type="date" value={desde} onChange={(e) => { const v = e.target.value; filtrar(() => setDesde(v))() }} className={inputClass} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="f-hasta" className={labelClass} style={labelStyle}>Hasta</label>
            <input id="f-hasta" type="date" value={hasta} onChange={(e) => { const v = e.target.value; filtrar(() => setHasta(v))() }} className={inputClass} style={inputStyle} />
          </div>
        </div>
      </Tarjeta>

      <ErrorCaja mensaje={error} onReintentar={() => setIntento((i) => i + 1)} />

      <Tarjeta className="!p-0 overflow-hidden">
        {cargando ? (
          <Cargando />
        ) : !lista || lista.items.length === 0 ? (
          <Vacio texto="No hay movimientos para los filtros elegidos." />
        ) : (
          <ul>
            {lista.items.map((m, i) => (
              <li key={m.id} className="flex items-start gap-3 px-4 py-3" style={{ borderTop: i ? '1px solid #f0fdfe' : undefined }}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: '#0c4a6e' }}>{m.concepto}</p>
                  <p className="text-xs" style={{ color: '#6b8fa3' }}>
                    {ETIQUETA_TIPO[m.tipo]} · {m.cuenta_nombre} ({m.cuenta_numero}) · {fechaHora(m.fecha)}
                  </p>
                  <p className="text-xs" style={{ color: '#6b8fa3' }}>
                    {m.categoria ? `Categoría: ${m.categoria}` : 'Sin categoría'}
                    {m.contraparte ? ` · Contraparte: ${m.contraparte}` : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-sm font-semibold ${m.monto >= 0 ? 'text-cyan-600' : 'text-red-400'}`}>
                    {m.monto >= 0 ? '+' : '-'}{moneda(Math.abs(m.monto))}
                  </p>
                  <p className="text-xs" style={{ color: '#6b8fa3' }}>Saldo {moneda(m.saldo_posterior)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <div className="flex items-center justify-between text-sm" style={{ color: '#6b8fa3' }}>
        <button disabled={offset === 0 || cargando} onClick={() => setOffset(Math.max(0, offset - LIMITE))} className="px-4 py-2 rounded-xl font-semibold disabled:opacity-40 min-h-[36px]" style={{ background: '#ecfeff', color: '#0891b2' }}>
          Anterior
        </button>
        <span>Página {pagina} de {paginas} · {total} movimientos</span>
        <button disabled={offset + LIMITE >= total || cargando} onClick={() => setOffset(offset + LIMITE)} className="px-4 py-2 rounded-xl font-semibold disabled:opacity-40 min-h-[36px]" style={{ background: '#ecfeff', color: '#0891b2' }}>
          Siguiente
        </button>
      </div>
    </div>
  )
}
