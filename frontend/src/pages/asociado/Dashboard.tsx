import { useNavigate } from 'react-router'
import { moneda, fechaHora } from '../../api/format'
import { listarCuentas, listarMovimientos, obtenerPerfil } from '../../api/servicios'
import { AvisoAmarillo, BadgeCuenta, Cargando, ErrorCaja, ETIQUETA_TIPO, Tarjeta, inicioMes, useAsync, ymd } from './_ui'

export default function Dashboard() {
  const navigate = useNavigate()
  const { data, cargando, error, recargar } = useAsync(async () => {
    const [perfil, cuentas, ultimos, mes] = await Promise.all([
      obtenerPerfil(),
      listarCuentas(),
      listarMovimientos({ limit: 5 }),
      listarMovimientos({ desde: inicioMes(), hasta: ymd(new Date()), limit: 100 }),
    ])
    return { perfil, cuentas, ultimos: ultimos.items, mes: mes.items }
  })

  if (cargando) return <Cargando />
  if (error || !data) return <ErrorCaja mensaje={error || 'Sin datos'} onReintentar={recargar} />

  const { perfil, cuentas, ultimos, mes } = data
  const total = cuentas.filter((c) => c.estado === 'activa').reduce((s, c) => s + c.saldo, 0)
  const ingresos = mes.filter((m) => m.monto > 0).reduce((s, m) => s + m.monto, 0)
  const gastos = mes.filter((m) => m.monto < 0).reduce((s, m) => s - m.monto, 0)
  const pendiente = perfil.usuario.afiliacion === 'pendiente'

  return (
    <div className="px-1 md:px-5 py-4 space-y-5">
      {pendiente && (
        <AvisoAmarillo>
          Su afiliación está pendiente: un funcionario de la cooperativa debe aprobarla para que pueda crear cuentas y
          transferir.
        </AvisoAmarillo>
      )}

      <div className="rounded-2xl p-5 relative overflow-hidden" style={{ background: 'linear-gradient(135deg,#0891b2 0%,#06b6d4 70%,#67e8f9 100%)' }}>
        <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full opacity-20 bg-white" />
        <p className="text-white/80 text-xs font-medium mb-1">Saldo total disponible</p>
        <p className="font-display text-4xl text-white mb-1">{moneda(total)}</p>
        <p className="text-white/70 text-xs">
          {perfil.usuario.nombres} {perfil.usuario.apellidos} · {cuentas.length} {cuentas.length === 1 ? 'producto' : 'productos'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Transferir', icon: '↑', to: '/asociado/transferencia' },
          { label: 'Solicitar', icon: '📋', to: '/asociado/solicitudes' },
          { label: 'Asistente', icon: '🤖', to: '/asociado/asistente' },
        ].map((a) => (
          <button key={a.label} onClick={() => navigate(a.to)} className="flex flex-col items-center gap-2 py-4 rounded-xl transition-all active:scale-95" style={{ background: '#f0fdfe', border: '1px solid #cffafe' }}>
            <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm" style={{ background: '#0891b2', color: '#fff' }}>{a.icon}</div>
            <span className="text-xs font-medium" style={{ color: '#0c4a6e' }}>{a.label}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Tarjeta className="!p-4">
          <p className="text-xs mb-1" style={{ color: '#6b8fa3' }}>Ingresos del mes</p>
          <p className="font-display text-2xl" style={{ color: '#0891b2' }}>{moneda(ingresos)}</p>
        </Tarjeta>
        <Tarjeta className="!p-4">
          <p className="text-xs mb-1" style={{ color: '#6b8fa3' }}>Gastos del mes</p>
          <p className="font-display text-2xl text-red-400">{moneda(gastos)}</p>
        </Tarjeta>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#6b8fa3' }}>Mis cuentas y bolsillos</p>
          <button onClick={() => navigate('/asociado/cuentas')} className="text-xs font-semibold min-h-[24px]" style={{ color: '#0891b2' }}>Ver todas</button>
        </div>
        {cuentas.length === 0 ? (
          <p className="text-sm" style={{ color: '#6b8fa3' }}>Aún no tiene cuentas ni bolsillos.</p>
        ) : (
          <div className="space-y-2">
            {cuentas.map((c) => (
              <div key={c.id} className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: '#fff', border: '1px solid #cffafe' }}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: '#0c4a6e' }}>{c.nombre}</p>
                  <p className="text-xs truncate" style={{ color: '#6b8fa3' }}>{c.tipo_producto} · {c.numero}</p>
                </div>
                <BadgeCuenta estado={c.estado} />
                <p className="text-sm font-semibold shrink-0" style={{ color: '#0c4a6e' }}>{moneda(c.saldo)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: '#6b8fa3' }}>Últimos movimientos</p>
        {ultimos.length === 0 ? (
          <p className="text-sm" style={{ color: '#6b8fa3' }}>Todavía no hay movimientos.</p>
        ) : (
          <div className="space-y-2">
            {ultimos.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: '#fff', border: '1px solid #cffafe' }}>
                <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-sm" style={{ background: m.monto >= 0 ? '#ecfeff' : '#fef2f2' }}>
                  {m.monto >= 0 ? '↓' : '↑'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: '#0c4a6e' }}>{m.concepto}</p>
                  <p className="text-xs truncate" style={{ color: '#6b8fa3' }}>{ETIQUETA_TIPO[m.tipo]} · {fechaHora(m.fecha)}</p>
                </div>
                <p className={`text-sm font-semibold shrink-0 ${m.monto >= 0 ? 'text-cyan-600' : 'text-red-400'}`}>
                  {m.monto >= 0 ? '+' : '-'}{moneda(Math.abs(m.monto))}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
