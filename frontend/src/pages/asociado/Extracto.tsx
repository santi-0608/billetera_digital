import { useState } from 'react'
import { moneda, fecha, fechaHora, mensajeError } from '../../api/format'
import { listarCuentas, obtenerExtracto } from '../../api/servicios'
import type { Extracto as ExtractoT } from '../../api/tipos'
import {
  Cargando, ErrorCaja, ETIQUETA_TIPO, Tarjeta, btnClass, btnStyle, inicioMes, inputClass, inputStyle,
  labelClass, labelStyle, useAsync, ymd,
} from './_ui'

export default function Extracto() {
  const { data: cuentas, cargando, error, recargar } = useAsync(listarCuentas)
  const [cuentaId, setCuentaId] = useState('')
  const [desde, setDesde] = useState(inicioMes())
  const [hasta, setHasta] = useState(ymd(new Date()))
  const [extracto, setExtracto] = useState<ExtractoT | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [err, setErr] = useState('')

  if (cargando) return <Cargando />
  if (error || !cuentas) return <ErrorCaja mensaje={error || 'Sin datos'} onReintentar={recargar} />

  async function generar(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    if (desde > hasta) {
      setErr('La fecha inicial no puede ser posterior a la final')
      return
    }
    setTrabajando(true)
    try {
      setExtracto(await obtenerExtracto(Number(cuentaId), desde, hasta))
    } catch (e2) {
      setExtracto(null)
      setErr(mensajeError(e2, 'No se pudo generar el extracto'))
    } finally {
      setTrabajando(false)
    }
  }

  return (
    <div className="space-y-5">
      <style>{`@media print { body * { visibility: hidden } #extracto-doc, #extracto-doc * { visibility: visible } #extracto-doc { position: absolute; left: 0; top: 0; width: 100%; border: none !important } }`}</style>

      <Tarjeta>
        <form onSubmit={generar} className="space-y-4">
          <h2 className="font-semibold text-lg" style={{ color: '#0c4a6e' }}>Extracto de cuenta o bolsillo</h2>
          <div>
            <label htmlFor="e-cuenta" className={labelClass} style={labelStyle}>Cuenta o bolsillo</label>
            <select id="e-cuenta" required value={cuentaId} onChange={(e) => setCuentaId(e.target.value)} className={inputClass} style={inputStyle}>
              <option value="">Seleccionar...</option>
              {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.numero}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="e-desde" className={labelClass} style={labelStyle}>Desde</label>
              <input id="e-desde" type="date" required value={desde} onChange={(e) => setDesde(e.target.value)} className={inputClass} style={inputStyle} />
            </div>
            <div>
              <label htmlFor="e-hasta" className={labelClass} style={labelStyle}>Hasta</label>
              <input id="e-hasta" type="date" required value={hasta} onChange={(e) => setHasta(e.target.value)} className={inputClass} style={inputStyle} />
            </div>
          </div>
          <ErrorCaja mensaje={err} />
          <button type="submit" disabled={trabajando || !cuentaId} className={btnClass} style={btnStyle}>
            {trabajando ? 'Generando...' : 'Generar extracto'}
          </button>
        </form>
      </Tarjeta>

      {extracto && (
        <>
          <div id="extracto-doc" className="rounded-2xl p-6 space-y-5" style={{ background: '#fff', border: '1px solid #cffafe' }}>
            <div>
              <h2 className="font-display text-2xl" style={{ color: '#0c4a6e' }}>Extracto de cuenta</h2>
              <p className="text-xs" style={{ color: '#6b8fa3' }}>Documento informativo · datos ficticios</p>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm" style={{ color: '#0c4a6e' }}>
              <div><dt className="text-xs" style={{ color: '#6b8fa3' }}>Titular</dt><dd className="font-medium">{extracto.titular.nombre}</dd></div>
              <div><dt className="text-xs" style={{ color: '#6b8fa3' }}>Documento</dt><dd className="font-medium">{extracto.titular.documento}</dd></div>
              <div><dt className="text-xs" style={{ color: '#6b8fa3' }}>Cuenta</dt><dd className="font-medium">{extracto.cuenta.nombre} · {extracto.cuenta.numero}</dd></div>
              <div><dt className="text-xs" style={{ color: '#6b8fa3' }}>Período</dt><dd className="font-medium">{fecha(extracto.desde + 'T12:00:00')} a {fecha(extracto.hasta + 'T12:00:00')}</dd></div>
            </dl>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['Saldo inicial', extracto.saldo_inicial],
                ['Total abonos', extracto.total_abonos],
                ['Total cargos', extracto.total_cargos],
                ['Saldo final', extracto.saldo_final],
              ].map(([t, v]) => (
                <div key={t as string} className="rounded-xl p-3" style={{ background: '#f0fdfe', border: '1px solid #cffafe' }}>
                  <p className="text-xs" style={{ color: '#6b8fa3' }}>{t}</p>
                  <p className="text-base font-semibold" style={{ color: '#0c4a6e' }}>{moneda(v as number)}</p>
                </div>
              ))}
            </div>
            {extracto.movimientos.length === 0 ? (
              <p className="text-sm text-center py-4" style={{ color: '#6b8fa3' }}>Sin movimientos en el período.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" style={{ minWidth: 480 }}>
                  <thead>
                    <tr style={{ background: '#f0fdfe', borderBottom: '1px solid #cffafe' }}>
                      {['Fecha', 'Tipo', 'Concepto', 'Monto', 'Saldo'].map((h) => (
                        <th key={h} className="text-left px-3 py-2 text-xs font-semibold" style={{ color: '#6b8fa3' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {extracto.movimientos.map((m) => (
                      <tr key={m.id} style={{ borderBottom: '1px solid #f0fdfe', color: '#0c4a6e' }}>
                        <td className="px-3 py-2 text-xs">{fechaHora(m.fecha)}</td>
                        <td className="px-3 py-2 text-xs">{ETIQUETA_TIPO[m.tipo]}</td>
                        <td className="px-3 py-2 text-xs">{m.concepto}</td>
                        <td className={`px-3 py-2 text-xs font-semibold ${m.monto >= 0 ? 'text-cyan-600' : 'text-red-400'}`}>{m.monto >= 0 ? '+' : '-'}{moneda(Math.abs(m.monto))}</td>
                        <td className="px-3 py-2 text-xs">{moneda(m.saldo_posterior)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <button onClick={() => window.print()} className={btnClass} style={btnStyle}>Imprimir / guardar PDF</button>
        </>
      )}
    </div>
  )
}
