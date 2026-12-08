import { useCallback, useEffect, useState } from 'react'
import {
  crearEstadoSolicitud, editarEstadoSolicitud, guardarParametro, listarEstadosSolicitud, listarParametros,
} from '../../api/servicios'
import type { EstadoSolicitud, Parametro } from '../../api/tipos'
import { mensajeError } from '../../api/format'
import { Alerta, Aviso, Badge, Cargando, Tarjeta, Vacio, btnPrimary, inputCls, inputStyle, labelCls, labelStyle } from '../../components/ui-gestion'

export default function Parametrizacion() {
  const [params, setParams] = useState<Parametro[]>([])
  const [valores, setValores] = useState<Record<string, string>>({})
  const [estados, setEstados] = useState<EstadoSolicitud[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const [nuevo, setNuevo] = useState('')
  const [final, setFinal] = useState(false)
  const [aprobatorio, setAprobatorio] = useState(false)

  const [editId, setEditId] = useState<number | null>(null)
  const [eNombre, setENombre] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const [p, e] = await Promise.all([listarParametros(), listarEstadosSolicitud(true)])
      setParams(p)
      setValores(Object.fromEntries(p.map((x) => [x.clave, String(x.valor)])))
      setEstados(e)
    } catch (err) {
      setError(mensajeError(err, 'No se pudo cargar la parametrización'))
    } finally {
      setCargando(false)
    }
  }, [])
  useEffect(() => {
    cargar()
  }, [cargar])

  async function accion(fn: () => Promise<unknown>, ok: string, fallo: string) {
    setError(''); setAviso('')
    try {
      await fn()
      setAviso(ok)
      await cargar()
    } catch (err) {
      setError(mensajeError(err, fallo))
    }
  }

  function guardarParam(p: Parametro) {
    const v = Number(valores[p.clave].replace(',', '.'))
    if (!Number.isFinite(v) || v < 0) { setError(`El valor de «${p.descripcion}» debe ser un número positivo`); return }
    accion(() => guardarParametro(p.clave, v), 'Límite actualizado', 'No se pudo guardar el límite')
  }

  function crearEstado(e: React.FormEvent) {
    e.preventDefault()
    accion(async () => {
      await crearEstadoSolicitud({ nombre: nuevo.trim(), final, aprobatorio })
      setNuevo(''); setFinal(false); setAprobatorio(false)
    }, 'Estado creado', 'No se pudo crear el estado')
  }

  if (cargando && params.length === 0 && estados.length === 0) return <Cargando />

  return (
    <div className="space-y-4">
      {error && <Alerta msg={error} onRetry={cargar} />}
      {aviso && <Aviso msg={aviso} />}

      <Tarjeta className="p-5">
        <h2 className="font-semibold text-sm mb-1" style={{ color: '#0c4a6e' }}>Límites simulados</h2>
        <p className="text-xs mb-4" style={{ color: '#6b8fa3' }}>Se aplican de inmediato a las transferencias de los asociados.</p>
        {params.length === 0 ? <Vacio texto="No hay parámetros definidos." /> : (
          <div className="space-y-3">
            {params.map((p) => (
              <div key={p.clave} className="flex items-end gap-3 flex-wrap">
                <div className="flex-1 min-w-[220px]">
                  <label htmlFor={`p-${p.clave}`} className={labelCls} style={labelStyle}>{p.descripcion} ({p.unidad})</label>
                  <input id={`p-${p.clave}`} inputMode="decimal" value={valores[p.clave] ?? ''} onChange={(e) => setValores({ ...valores, [p.clave]: e.target.value })} className={inputCls} style={inputStyle} />
                </div>
                <button type="button" onClick={() => guardarParam(p)} disabled={valores[p.clave] === String(p.valor)} className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white disabled:opacity-40 min-h-[40px]" style={btnPrimary}>
                  Guardar
                </button>
              </div>
            ))}
          </div>
        )}
      </Tarjeta>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Tarjeta className="lg:col-span-2 overflow-hidden self-start">
          <div className="px-5 py-4 border-b" style={{ borderColor: '#f0fdfe' }}>
            <h2 className="font-semibold text-sm" style={{ color: '#0c4a6e' }}>Estados de solicitud</h2>
            <p className="text-xs" style={{ color: '#6b8fa3' }}>«Aprueba» indica que pasar a ese estado equivale a aprobar la solicitud; «Cierra» que ya no admite más cambios.</p>
          </div>
          {estados.length === 0 ? <Vacio texto="No hay estados definidos." /> : (
            <ul>
              {estados.map((s) => (
                <li key={s.id} className="px-5 py-3" style={{ borderBottom: '1px solid #f0fdfe' }}>
                  {editId === s.id ? (
                    <div className="flex items-end gap-2 flex-wrap">
                      <div className="flex-1 min-w-[160px]">
                        <label htmlFor={`es-${s.id}`} className={labelCls} style={labelStyle}>Nombre</label>
                        <input id={`es-${s.id}`} value={eNombre} onChange={(e) => setENombre(e.target.value)} className={inputCls} style={inputStyle} />
                      </div>
                      <button type="button" disabled={!eNombre.trim()} onClick={() => accion(async () => { await editarEstadoSolicitud(s.id, { nombre: eNombre.trim() }); setEditId(null) }, 'Estado renombrado', 'No se pudo renombrar')} className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white disabled:opacity-50 min-h-[40px]" style={btnPrimary}>Guardar</button>
                      <button type="button" onClick={() => setEditId(null)} className="px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[40px]" style={{ background: '#ecfeff', color: '#0891b2' }}>Cancelar</button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="flex-1 min-w-[140px] text-sm font-medium" style={{ color: '#0c4a6e' }}>{s.nombre}</span>
                      {s.aprobatorio && <Badge texto="Aprueba" color="#10b981" />}
                      {s.final && <Badge texto="Cierra" color="#7c3aed" />}
                      <Badge texto={s.activo ? 'Activo' : 'Inactivo'} color={s.activo ? '#0891b2' : '#6b8fa3'} />
                      <button type="button" onClick={() => { setEditId(s.id); setENombre(s.nombre) }} className="px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[32px]" style={{ background: '#ecfeff', color: '#0891b2' }}>Renombrar</button>
                      <button type="button" onClick={() => accion(() => editarEstadoSolicitud(s.id, { activo: !s.activo }), s.activo ? 'Estado desactivado' : 'Estado activado', 'No se pudo cambiar el estado')} className="px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[32px]" style={{ background: s.activo ? '#fef2f2' : '#ecfdf5', color: s.activo ? '#b91c1c' : '#047857' }}>
                        {s.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta className="p-5 self-start">
          <form onSubmit={crearEstado} className="space-y-4">
            <h2 className="font-semibold text-sm" style={{ color: '#0c4a6e' }}>Nuevo estado</h2>
            <div>
              <label htmlFor="ne-nombre" className={labelCls} style={labelStyle}>Nombre</label>
              <input id="ne-nombre" required maxLength={40} value={nuevo} onChange={(e) => setNuevo(e.target.value)} className={inputCls} style={inputStyle} />
            </div>
            <label className="flex items-center gap-2 text-sm min-h-[32px]" style={{ color: '#0c4a6e' }}>
              <input type="checkbox" checked={final} onChange={(e) => setFinal(e.target.checked)} className="w-4 h-4" /> Cierra la solicitud
            </label>
            <label className="flex items-center gap-2 text-sm min-h-[32px]" style={{ color: '#0c4a6e' }}>
              <input type="checkbox" checked={aprobatorio} onChange={(e) => setAprobatorio(e.target.checked)} className="w-4 h-4" /> Equivale a aprobar
            </label>
            <button type="submit" disabled={!nuevo.trim()} className="w-full py-2.5 rounded-xl font-semibold text-white disabled:opacity-50 min-h-[40px]" style={btnPrimary}>
              Crear estado
            </button>
          </form>
        </Tarjeta>
      </div>
    </div>
  )
}
