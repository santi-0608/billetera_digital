import { useState } from 'react'
import { fechaHora, mensajeError } from '../../api/format'
import { listarNotificaciones, marcarLeida, marcarTodasLeidas } from '../../api/servicios'
import { Cargando, ErrorCaja, Tarjeta, Vacio, useAsync } from './_ui'

export default function Notificaciones() {
  const { data, cargando, error, recargar } = useAsync(() => listarNotificaciones())
  const [err, setErr] = useState('')

  if (cargando) return <Cargando />
  if (error || !data) return <ErrorCaja mensaje={error || 'Sin datos'} onReintentar={recargar} />

  async function leer(id: number) {
    setErr('')
    try {
      await marcarLeida(id)
      await recargar()
    } catch (e) {
      setErr(mensajeError(e, 'No se pudo marcar como leída'))
    }
  }

  async function leerTodas() {
    setErr('')
    try {
      await marcarTodasLeidas()
      await recargar()
    } catch (e) {
      setErr(mensajeError(e, 'No se pudieron marcar como leídas'))
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="font-semibold text-lg" style={{ color: '#0c4a6e' }}>
          Notificaciones{' '}
          {data.no_leidas > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full text-white align-middle" style={{ background: '#0891b2' }}>
              {data.no_leidas} sin leer
            </span>
          )}
        </h2>
        <button disabled={data.no_leidas === 0} onClick={leerTodas} className="text-sm font-semibold disabled:opacity-40 min-h-[32px]" style={{ color: '#0891b2' }}>
          Marcar todas como leídas
        </button>
      </div>

      <ErrorCaja mensaje={err} />

      {data.items.length === 0 ? (
        <Tarjeta><Vacio texto="No tiene notificaciones." /></Tarjeta>
      ) : (
        <ul className="space-y-2">
          {data.items.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => !n.leida && leer(n.id)}
                className="w-full text-left flex items-start gap-3 px-4 py-3 rounded-xl min-h-[44px]"
                style={{ background: n.leida ? '#fff' : '#ecfeff', border: `1px solid ${n.leida ? '#cffafe' : '#a5f3fc'}` }}
                aria-label={n.leida ? n.titulo : `${n.titulo} (sin leer, clic para marcar como leída)`}
              >
                <span className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ background: n.leida ? 'transparent' : '#0891b2' }} aria-hidden />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm" style={{ color: '#0c4a6e', fontWeight: n.leida ? 500 : 700 }}>{n.titulo}</span>
                  <span className="block text-xs" style={{ color: '#6b8fa3' }}>{n.mensaje}</span>
                  <span className="block text-xs mt-1" style={{ color: '#94a3b8' }}>{fechaHora(n.fecha)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
