import { useState } from 'react'
import { fechaHora, mensajeError } from '../../api/format'
import { adjuntarSoporte, listarCuentas, misSolicitudes, radicarSolicitud } from '../../api/servicios'
import type { Solicitud, TipoSolicitud } from '../../api/tipos'
import {
  Cargando, ErrorCaja, Exito, Tarjeta, Vacio, btnClass, btnStyle, inputClass, inputStyle, labelClass, labelStyle, useAsync,
} from './_ui'

const TIPOS: { v: TipoSolicitud; t: string }[] = [
  { v: 'bloqueo', t: 'Bloqueo' },
  { v: 'desbloqueo', t: 'Desbloqueo' },
  { v: 'actualizacion_datos', t: 'Actualización de datos' },
  { v: 'soporte', t: 'Soporte general' },
]
const etiquetaTipo = (t: TipoSolicitud) => TIPOS.find((x) => x.v === t)?.t ?? t

type ArchivoSim = { nombre: string; tamano_kb: number }
const aSimulado = (files: FileList | null): ArchivoSim[] =>
  Array.from(files ?? []).map((f) => ({ nombre: f.name, tamano_kb: Math.max(1, Math.round(f.size / 1024)) }))

function colorEstado(s: Solicitud['estado']) {
  const n = s.nombre.toLowerCase()
  if (n.includes('rechaz')) return '#ef4444'
  if (s.final) return '#10b981'
  if (n.includes('proceso')) return '#0891b2'
  return '#f59e0b'
}

export default function Solicitudes() {
  const { data, cargando, error, recargar } = useAsync(async () => {
    const [sol, cuentas] = await Promise.all([misSolicitudes(), listarCuentas()])
    return { sol: sol.items, cuentas }
  })
  const [tipo, setTipo] = useState<TipoSolicitud>('soporte')
  const [asunto, setAsunto] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [cuentaId, setCuentaId] = useState('')
  const [adjuntos, setAdjuntos] = useState<ArchivoSim[]>([])
  const [enviando, setEnviando] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [abierta, setAbierta] = useState<number | null>(null)
  const [errAdj, setErrAdj] = useState('')
  const requiereCuenta = tipo === 'bloqueo' || tipo === 'desbloqueo'

  if (cargando) return <Cargando />
  if (error || !data) return <ErrorCaja mensaje={error || 'Sin datos'} onReintentar={recargar} />

  async function radicar(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    setOk('')
    setEnviando(true)
    try {
      const s = await radicarSolicitud({
        tipo,
        asunto: asunto.trim(),
        descripcion: descripcion.trim(),
        cuenta_id: requiereCuenta ? Number(cuentaId) : undefined,
        adjuntos: adjuntos.length ? adjuntos : undefined,
      })
      setOk(`Solicitud N.º ${s.id} radicada.`)
      setAsunto('')
      setDescripcion('')
      setCuentaId('')
      setAdjuntos([])
      await recargar()
    } catch (e2) {
      setErr(mensajeError(e2, 'No se pudo radicar la solicitud'))
    } finally {
      setEnviando(false)
    }
  }

  async function adjuntarA(id: number, files: FileList | null) {
    setErrAdj('')
    try {
      for (const a of aSimulado(files)) await adjuntarSoporte(id, a)
      await recargar()
    } catch (e) {
      setErrAdj(mensajeError(e, 'No se pudo adjuntar el soporte'))
    }
  }

  return (
    <div className="space-y-5">
      <Tarjeta>
        <form onSubmit={radicar} className="space-y-4">
          <h2 className="font-semibold text-lg" style={{ color: '#0c4a6e' }}>Radicar una solicitud</h2>
          <div>
            <label htmlFor="s-tipo" className={labelClass} style={labelStyle}>Tipo</label>
            <select id="s-tipo" value={tipo} onChange={(e) => { setTipo(e.target.value as TipoSolicitud); setCuentaId('') }} className={inputClass} style={inputStyle}>
              {TIPOS.map((t) => <option key={t.v} value={t.v}>{t.t}</option>)}
            </select>
          </div>
          {requiereCuenta && (
            <div>
              <label htmlFor="s-cuenta" className={labelClass} style={labelStyle}>
                Cuenta o bolsillo a {tipo === 'bloqueo' ? 'bloquear' : 'desbloquear'}
              </label>
              <select id="s-cuenta" required value={cuentaId} onChange={(e) => setCuentaId(e.target.value)} className={inputClass} style={inputStyle}>
                <option value="">
                  {tipo === 'desbloqueo' && !data.cuentas.some((c) => c.estado === 'bloqueada')
                    ? 'No hay cuentas bloqueadas'
                    : 'Seleccionar...'}
                </option>
                {data.cuentas
                  .filter((c) => tipo !== 'desbloqueo' || c.estado === 'bloqueada')
                  .map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.numero}</option>)}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="s-asunto" className={labelClass} style={labelStyle}>Asunto</label>
            <input id="s-asunto" required maxLength={120} value={asunto} onChange={(e) => setAsunto(e.target.value)} className={inputClass} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="s-desc" className={labelClass} style={labelStyle}>Descripción</label>
            <textarea id="s-desc" required rows={4} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className={inputClass} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="s-adj" className={labelClass} style={labelStyle}>Soportes (simulados, opcional)</label>
            <input id="s-adj" type="file" multiple onChange={(e) => setAdjuntos(aSimulado(e.target.files))} className="text-sm" />
            {adjuntos.length > 0 && (
              <ul className="mt-2 space-y-1">
                {adjuntos.map((a, i) => (
                  <li key={i} className="text-xs" style={{ color: '#0c4a6e' }}>
                    📎 {a.nombre} ({a.tamano_kb} KB) <span style={{ color: '#6b8fa3' }}>· soporte simulado, no se sube el contenido</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <ErrorCaja mensaje={err} />
          <Exito mensaje={ok} />
          <button type="submit" disabled={enviando} className={btnClass} style={btnStyle}>
            {enviando ? 'Radicando...' : 'Radicar solicitud'}
          </button>
        </form>
      </Tarjeta>

      <div>
        <h2 className="font-semibold text-lg mb-3" style={{ color: '#0c4a6e' }}>Mis solicitudes</h2>
        <ErrorCaja mensaje={errAdj} />
        {data.sol.length === 0 ? (
          <Tarjeta><Vacio texto="Aún no ha radicado solicitudes." /></Tarjeta>
        ) : (
          <ul className="space-y-2 mt-2">
            {data.sol.map((s) => {
              const c = colorEstado(s.estado)
              const abiertaAhora = abierta === s.id
              return (
                <li key={s.id} className="rounded-xl overflow-hidden" style={{ background: '#fff', border: '1px solid #cffafe' }}>
                  <button onClick={() => setAbierta(abiertaAhora ? null : s.id)} aria-expanded={abiertaAhora} className="w-full text-left flex items-center gap-3 px-4 py-3 min-h-[48px]">
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium truncate" style={{ color: '#0c4a6e' }}>N.º {s.id} · {s.asunto}</span>
                      <span className="block text-xs" style={{ color: '#6b8fa3' }}>
                        {etiquetaTipo(s.tipo)} · {fechaHora(s.creado_en)} · Responsable: {s.responsable?.nombre ?? 'sin asignar'}
                      </span>
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium shrink-0" style={{ background: `${c}15`, color: c }}>{s.estado.nombre}</span>
                  </button>
                  {abiertaAhora && (
                    <div className="px-4 pb-4 space-y-3 border-t" style={{ borderColor: '#f0fdfe' }}>
                      <p className="text-sm pt-3" style={{ color: '#0c4a6e' }}>{s.descripcion}</p>
                      {s.cuenta_numero && <p className="text-xs" style={{ color: '#6b8fa3' }}>Cuenta: {s.cuenta_numero}</p>}
                      <div>
                        <p className="text-xs font-semibold mb-1" style={{ color: '#6b8fa3' }}>Soportes</p>
                        {s.adjuntos.length === 0 ? (
                          <p className="text-xs" style={{ color: '#6b8fa3' }}>Sin soportes.</p>
                        ) : (
                          <ul className="text-xs space-y-1" style={{ color: '#0c4a6e' }}>
                            {s.adjuntos.map((a) => <li key={a.id}>📎 {a.nombre} ({a.tamano_kb} KB) · soporte simulado</li>)}
                          </ul>
                        )}
                        {!s.estado.final && (
                          <div className="mt-2">
                            <label htmlFor={`adj-${s.id}`} className={labelClass} style={labelStyle}>Adjuntar otro soporte (simulado)</label>
                            <input id={`adj-${s.id}`} type="file" multiple className="text-xs" onChange={(e) => { adjuntarA(s.id, e.target.files); e.target.value = '' }} />
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold mb-1" style={{ color: '#6b8fa3' }}>Historial de estados</p>
                        <ul className="space-y-1">
                          {s.historial.map((h, i) => (
                            <li key={i} className="text-xs" style={{ color: '#0c4a6e' }}>
                              {fechaHora(h.fecha)} · <strong>{h.estado}</strong>{h.usuario ? ` · ${h.usuario}` : ''}{h.comentario ? ` — ${h.comentario}` : ''}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
