import { useCallback, useEffect, useState } from 'react'
import {
  cambiarEstadoSolicitud, listarEstadosSolicitud, listarFuncionarios, listarSolicitudes,
  obtenerSolicitud, reasignarSolicitud,
} from '../../api/servicios'
import type { EstadoSolicitud, Solicitud } from '../../api/tipos'
import { fecha, fechaHora, mensajeError } from '../../api/format'
import {
  Alerta, Aviso, Badge, Paginador, Tarjeta, btnPrimary, inputCls, inputStyle, labelCls, labelStyle,
} from '../../components/ui-gestion'

const LIMIT = 20
const TIPOS: Record<string, string> = { bloqueo: 'Bloqueo', desbloqueo: 'Desbloqueo', actualizacion_datos: 'Actualización de datos', soporte: 'Soporte general' }
const colorEstado = (e: { final: boolean; nombre: string }) => (e.final ? (/rechaz/i.test(e.nombre) ? '#ef4444' : '#10b981') : '#f59e0b')

export default function GestionSolicitudes() {
  const [estados, setEstados] = useState<EstadoSolicitud[]>([])
  const [funcionarios, setFuncionarios] = useState<{ id: number; usuario: string; nombre: string }[]>([])
  const [estadoF, setEstadoF] = useState('')
  const [tipoF, setTipoF] = useState('')
  const [respF, setRespF] = useState('')
  const [q, setQ] = useState('')
  const [qAplicada, setQAplicada] = useState('')
  const [offset, setOffset] = useState(0)
  const [items, setItems] = useState<Solicitud[]>([])
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [sel, setSel] = useState<Solicitud | null>(null)

  useEffect(() => {
    Promise.all([listarEstadosSolicitud(), listarFuncionarios()])
      .then(([e, f]) => { setEstados(e); setFuncionarios(f) })
      .catch((e) => setError(mensajeError(e, 'No se pudieron cargar los catálogos')))
  }, [])

  useEffect(() => {
    const t = setTimeout(() => { setQAplicada(q); setOffset(0) }, 300)
    return () => clearTimeout(t)
  }, [q])

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const r = await listarSolicitudes({
        estado_id: estadoF ? Number(estadoF) : undefined, tipo: tipoF || undefined,
        responsable_id: respF ? Number(respF) : undefined, q: qAplicada || undefined, limit: LIMIT, offset,
      })
      setItems(r.items)
      setTotal(r.total)
    } catch (e) {
      setError(mensajeError(e, 'No se pudieron cargar las solicitudes'))
    } finally {
      setCargando(false)
    }
  }, [estadoF, tipoF, respF, qAplicada, offset])
  useEffect(() => {
    cargar()
  }, [cargar])

  async function abrir(id: number) {
    try {
      setSel(await obtenerSolicitud(id))
    } catch (e) {
      setError(mensajeError(e, 'No se pudo abrir la solicitud'))
    }
  }

  function actualizada(s: Solicitud) {
    setSel(s)
    setItems((l) => l.map((x) => (x.id === s.id ? s : x)))
    cargar()
  }

  const cambia = (fn: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { fn(e.target.value); setOffset(0) }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
      <Tarjeta className="xl:col-span-3 overflow-hidden self-start">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 border-b" style={{ borderColor: '#f0fdfe' }}>
          <div className="sm:col-span-2">
            <label htmlFor="s-q" className={labelCls} style={labelStyle}>Buscar</label>
            <input id="s-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Asunto, asociado o documento..." className={inputCls} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="s-estado" className={labelCls} style={labelStyle}>Estado</label>
            <select id="s-estado" value={estadoF} onChange={cambia(setEstadoF)} className={inputCls} style={inputStyle}>
              <option value="">Todos</option>
              {estados.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="s-tipo" className={labelCls} style={labelStyle}>Tipo</label>
            <select id="s-tipo" value={tipoF} onChange={cambia(setTipoF)} className={inputCls} style={inputStyle}>
              <option value="">Todos</option>
              {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="s-resp" className={labelCls} style={labelStyle}>Responsable</label>
            <select id="s-resp" value={respF} onChange={cambia(setRespF)} className={inputCls} style={inputStyle}>
              <option value="">Todos</option>
              {funcionarios.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </select>
          </div>
        </div>

        {error && <div className="p-4"><Alerta msg={error} onRetry={cargar} /></div>}

        <ul>
          {cargando && <li className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>Cargando...</li>}
          {!cargando && !error && items.length === 0 && <li className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>No hay solicitudes para mostrar</li>}
          {!cargando && items.map((s) => (
            <li key={s.id} style={{ borderBottom: '1px solid #f0fdfe' }}>
              <button
                type="button"
                onClick={() => abrir(s.id)}
                aria-pressed={sel?.id === s.id}
                className="w-full text-left px-4 py-3 hover:bg-cyan-50 min-h-[48px]"
                style={{ background: sel?.id === s.id ? '#ecfeff' : undefined }}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium truncate" style={{ color: '#0c4a6e' }}>#{s.id} · {s.asunto}</p>
                  <Badge texto={s.estado.nombre} color={colorEstado(s.estado)} />
                </div>
                <p className="text-xs truncate" style={{ color: '#6b8fa3' }}>
                  {TIPOS[s.tipo] ?? s.tipo} · {s.solicitante.nombre} · {fecha(s.creado_en)} · Responsable: {s.responsable?.nombre ?? 'sin asignar'}
                </p>
              </button>
            </li>
          ))}
        </ul>
        <Paginador total={total} limit={LIMIT} offset={offset} onChange={setOffset} />
      </Tarjeta>

      <div className="xl:col-span-2">
        {!sel ? (
          <Tarjeta className="p-8 text-center">
            <p className="text-3xl mb-2" aria-hidden="true">📋</p>
            <p className="text-sm" style={{ color: '#6b8fa3' }}>Selecciona una solicitud para revisarla</p>
          </Tarjeta>
        ) : (
          <Detalle key={sel.id} s={sel} estados={estados} funcionarios={funcionarios} onActualizada={actualizada} />
        )}
      </div>
    </div>
  )
}

function Detalle({
  s, estados, funcionarios, onActualizada,
}: {
  s: Solicitud
  estados: EstadoSolicitud[]
  funcionarios: { id: number; usuario: string; nombre: string }[]
  onActualizada: (s: Solicitud) => void
}) {
  const [estadoId, setEstadoId] = useState('')
  const [comentario, setComentario] = useState('')
  const [respId, setRespId] = useState(s.responsable ? String(s.responsable.id) : '')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [trabajando, setTrabajando] = useState(false)

  const elegido = estados.find((e) => String(e.id) === estadoId)
  const accionCuenta = s.tipo === 'bloqueo' ? 'bloqueada' : s.tipo === 'desbloqueo' ? 'activa' : null
  const cambiaraCuenta = accionCuenta !== null && elegido?.aprobatorio && s.cuenta_id !== null

  async function cambiarEstado(e: React.FormEvent) {
    e.preventDefault()
    if (!elegido) return
    setTrabajando(true); setError(''); setAviso('')
    try {
      const r = await cambiarEstadoSolicitud(s.id, { estado_id: elegido.id, comentario: comentario.trim() || undefined })
      setAviso('Estado actualizado y asociado notificado')
      onActualizada(r)
    } catch (err) {
      setError(mensajeError(err, 'No se pudo cambiar el estado'))
    } finally {
      setTrabajando(false)
    }
  }

  async function reasignar() {
    if (!respId) return
    setTrabajando(true); setError(''); setAviso('')
    try {
      onActualizada(await reasignarSolicitud(s.id, Number(respId)))
      setAviso('Responsable reasignado')
    } catch (err) {
      setError(mensajeError(err, 'No se pudo reasignar'))
    } finally {
      setTrabajando(false)
    }
  }

  return (
    <Tarjeta className="p-5 space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-sm" style={{ color: '#0c4a6e' }}>#{s.id} · {s.asunto}</h2>
          <Badge texto={s.estado.nombre} color={colorEstado(s.estado)} />
        </div>
        <p className="text-xs mt-1" style={{ color: '#6b8fa3' }}>{TIPOS[s.tipo] ?? s.tipo} · radicada {fechaHora(s.creado_en)}</p>
      </div>

      <dl className="text-xs space-y-1">
        <div><dt className="inline" style={{ color: '#6b8fa3' }}>Solicitante: </dt><dd className="inline" style={{ color: '#0c4a6e' }}>{s.solicitante.nombre}{s.solicitante.documento ? ` · Doc. ${s.solicitante.documento}` : ''}</dd></div>
        <div><dt className="inline" style={{ color: '#6b8fa3' }}>Responsable: </dt><dd className="inline" style={{ color: '#0c4a6e' }}>{s.responsable?.nombre ?? 'Sin asignar'}</dd></div>
        {s.cuenta_numero && <div><dt className="inline" style={{ color: '#6b8fa3' }}>Cuenta: </dt><dd className="inline" style={{ color: '#0c4a6e' }}>{s.cuenta_numero}</dd></div>}
      </dl>

      <p className="text-sm rounded-xl p-3 whitespace-pre-wrap" style={{ background: '#f0fdfe', color: '#0c4a6e' }}>{s.descripcion}</p>

      <div>
        <h3 className="text-xs font-semibold mb-1" style={{ color: '#6b8fa3' }}>Soportes adjuntos (simulados)</h3>
        {s.adjuntos.length === 0 ? <p className="text-xs" style={{ color: '#6b8fa3' }}>Sin adjuntos</p> : (
          <ul className="text-xs space-y-1">
            {s.adjuntos.map((a) => <li key={a.id} style={{ color: '#0c4a6e' }}>📎 {a.nombre} ({a.tamano_kb} KB)</li>)}
          </ul>
        )}
      </div>

      <div>
        <h3 className="text-xs font-semibold mb-2" style={{ color: '#6b8fa3' }}>Trazabilidad</h3>
        <ol className="space-y-2 border-l-2 pl-3" style={{ borderColor: '#cffafe' }}>
          {s.historial.map((h, i) => (
            <li key={i} className="text-xs">
              <p style={{ color: '#0c4a6e' }}><strong>{h.estado}</strong> · {h.usuario ?? 'Sistema'}</p>
              <p style={{ color: '#6b8fa3' }}>{fechaHora(h.fecha)}{h.comentario ? ` — ${h.comentario}` : ''}</p>
            </li>
          ))}
        </ol>
      </div>

      <form onSubmit={cambiarEstado} className="space-y-3 border-t pt-4" style={{ borderColor: '#cffafe' }}>
        <h3 className="text-sm font-semibold" style={{ color: '#0c4a6e' }}>Atender solicitud</h3>
        <div>
          <label htmlFor="n-estado" className={labelCls} style={labelStyle}>Nuevo estado</label>
          <select id="n-estado" required value={estadoId} onChange={(e) => setEstadoId(e.target.value)} className={inputCls} style={inputStyle}>
            <option value="">Seleccionar...</option>
            {estados.filter((e) => e.id !== s.estado.id).map((e) => (
              <option key={e.id} value={e.id}>{e.nombre}{e.aprobatorio ? ' (aprueba)' : ''}{e.final ? ' (cierra)' : ''}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="n-com" className={labelCls} style={labelStyle}>Comentario (opcional)</label>
          <textarea id="n-com" rows={2} value={comentario} onChange={(e) => setComentario(e.target.value)} className={inputCls} style={inputStyle} />
        </div>
        {cambiaraCuenta && (
          <p role="note" className="text-xs rounded-xl px-3 py-2" style={{ background: '#fffbeb', color: '#92400e', border: '1px solid #fde68a' }}>
            Al aprobar esta solicitud, la cuenta {s.cuenta_numero} quedará {accionCuenta}.
          </p>
        )}
        <button type="submit" disabled={trabajando || !estadoId} className="w-full py-2.5 rounded-xl font-semibold text-white disabled:opacity-50 min-h-[40px]" style={btnPrimary}>
          Guardar estado
        </button>
      </form>

      <div className="space-y-2 border-t pt-4" style={{ borderColor: '#cffafe' }}>
        <label htmlFor="n-resp" className="text-sm font-semibold block" style={{ color: '#0c4a6e' }}>Reasignar responsable</label>
        <div className="flex gap-2">
          <select id="n-resp" value={respId} onChange={(e) => setRespId(e.target.value)} className={inputCls} style={inputStyle}>
            <option value="">Seleccionar...</option>
            {funcionarios.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
          <button type="button" onClick={reasignar} disabled={trabajando || !respId || respId === String(s.responsable?.id ?? '')} className="px-4 rounded-xl text-xs font-semibold disabled:opacity-50 min-h-[40px]" style={{ background: '#ecfeff', color: '#0891b2' }}>
            Reasignar
          </button>
        </div>
      </div>

      {error && <Alerta msg={error} />}
      {aviso && <Aviso msg={aviso} />}
    </Tarjeta>
  )
}
