import { useEffect, useState } from 'react'
import { obtenerIndicadores } from '../../api/servicios'
import type { Indicadores as Ind } from '../../api/tipos'
import { fecha, mensajeError, moneda, parseFecha } from '../../api/format'
import { Alerta, Cargando, Tarjeta } from '../../components/ui-gestion'

export default function Indicadores() {
  const [d, setD] = useState<Ind | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)

  async function cargar() {
    setCargando(true)
    setError('')
    try {
      setD(await obtenerIndicadores())
    } catch (e) {
      setError(mensajeError(e, 'No se pudieron cargar los indicadores'))
    } finally {
      setCargando(false)
    }
  }
  useEffect(() => {
    cargar()
  }, [])

  if (cargando) return <Cargando />
  if (error || !d) return <Alerta msg={error || 'Sin datos'} onRetry={cargar} />

  const tarjetas = [
    { label: 'Solicitudes pendientes', valor: d.solicitudes_pendientes, icon: '📋', color: '#f59e0b' },
    { label: 'Asociados activos', valor: d.asociados_activos, icon: '👥', color: '#10b981' },
    { label: 'Pendientes de afiliación', valor: d.asociados_pendientes_afiliacion, icon: '⏳', color: '#0891b2' },
    { label: 'Movimientos del período', valor: d.movimientos_periodo.cantidad, icon: '💸', color: '#7c3aed' },
  ]
  const max = Math.max(1, ...d.movimientos_por_dia.flatMap((x) => [x.abonos, Math.abs(x.cargos)]))
  const totalSol = Math.max(1, ...d.solicitudes_por_estado.map((s) => s.cantidad))

  return (
    <div className="space-y-5">
      <p className="text-xs" style={{ color: '#6b8fa3' }}>
        Período: {fecha(d.desde)} a {fecha(d.hasta)}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {tarjetas.map((t) => (
          <Tarjeta key={t.label} className="px-5 py-4 flex items-center gap-4">
            <span className="text-2xl" aria-hidden="true">{t.icon}</span>
            <div>
              <p className="font-display text-3xl" style={{ color: t.color }}>{t.valor}</p>
              <p className="text-xs" style={{ color: '#6b8fa3' }}>{t.label}</p>
            </div>
          </Tarjeta>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Tarjeta className="px-5 py-4">
          <p className="text-xs" style={{ color: '#6b8fa3' }}>Total abonos del período</p>
          <p className="font-display text-2xl" style={{ color: '#0891b2' }}>{moneda(d.movimientos_periodo.total_abonos)}</p>
        </Tarjeta>
        <Tarjeta className="px-5 py-4">
          <p className="text-xs" style={{ color: '#6b8fa3' }}>Total cargos del período</p>
          <p className="font-display text-2xl text-red-400">{moneda(Math.abs(d.movimientos_periodo.total_cargos))}</p>
        </Tarjeta>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Tarjeta className="lg:col-span-2 p-5">
          <h2 className="font-semibold text-sm mb-1" style={{ color: '#0c4a6e' }}>Movimientos por día</h2>
          <div className="flex gap-4 text-xs mb-3" style={{ color: '#6b8fa3' }}>
            <span><span className="inline-block w-3 h-3 rounded-sm mr-1 align-middle" style={{ background: '#06b6d4' }} />Abonos</span>
            <span><span className="inline-block w-3 h-3 rounded-sm mr-1 align-middle" style={{ background: '#f87171' }} />Cargos</span>
          </div>
          {d.movimientos_por_dia.length === 0 ? (
            <p className="text-sm py-8 text-center" style={{ color: '#6b8fa3' }}>Sin movimientos en el período</p>
          ) : (
            <div className="flex items-end gap-2 h-44 overflow-x-auto pb-1" role="img" aria-label="Gráfico de abonos y cargos por día">
              {d.movimientos_por_dia.map((x) => (
                <div key={x.fecha} className="flex flex-col items-center gap-1 min-w-[28px] flex-1">
                  <div className="flex items-end gap-0.5 h-36 w-full justify-center">
                    <div title={`Abonos ${moneda(x.abonos)}`} className="w-2.5 rounded-t" style={{ height: `${(x.abonos / max) * 100}%`, background: '#06b6d4', minHeight: x.abonos ? 2 : 0 }} />
                    <div title={`Cargos ${moneda(Math.abs(x.cargos))}`} className="w-2.5 rounded-t" style={{ height: `${(Math.abs(x.cargos) / max) * 100}%`, background: '#f87171', minHeight: x.cargos ? 2 : 0 }} />
                  </div>
                  <span className="text-[10px]" style={{ color: '#6b8fa3' }}>
                    {parseFecha(x.fecha).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Tarjeta>

        <Tarjeta className="p-5">
          <h2 className="font-semibold text-sm mb-3" style={{ color: '#0c4a6e' }}>Solicitudes por estado</h2>
          {d.solicitudes_por_estado.length === 0 ? (
            <p className="text-sm" style={{ color: '#6b8fa3' }}>Sin solicitudes</p>
          ) : (
            <ul className="space-y-3">
              {d.solicitudes_por_estado.map((s) => (
                <li key={s.estado}>
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: '#0c4a6e' }}>{s.estado}</span>
                    <span className="font-semibold" style={{ color: '#0891b2' }}>{s.cantidad}</span>
                  </div>
                  <div className="h-2 rounded-full" style={{ background: '#ecfeff' }}>
                    <div className="h-2 rounded-full" style={{ width: `${(s.cantidad / totalSol) * 100}%`, background: 'linear-gradient(90deg,#0891b2,#06b6d4)' }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </div>
  )
}
