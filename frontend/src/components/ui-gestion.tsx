// Piezas visuales compartidas por las pantallas de funcionario y administrador.
import type { ReactNode } from 'react'

export const inputCls = 'w-full px-3 py-2.5 rounded-xl text-sm outline-none border-2 focus:border-cyan-400 min-h-[40px]'
export const inputStyle = { border: '2px solid #cffafe', color: '#0c4a6e', background: '#fff' }
export const labelCls = 'text-xs font-medium mb-1 block'
export const labelStyle = { color: '#6b8fa3' }
export const btnPrimary = { background: 'linear-gradient(90deg,#0891b2,#06b6d4)' }

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl ${className}`} style={{ background: '#fff', border: '1px solid #cffafe' }}>
      {children}
    </div>
  )
}

export function Cargando({ texto = 'Cargando...' }: { texto?: string }) {
  return (
    <p role="status" className="text-sm text-center py-8" style={{ color: '#6b8fa3' }}>
      {texto}
    </p>
  )
}

export function Vacio({ texto }: { texto: string }) {
  return (
    <p className="text-sm text-center py-8" style={{ color: '#6b8fa3' }}>
      {texto}
    </p>
  )
}

export function Alerta({ msg, onRetry }: { msg: string; onRetry?: () => void }) {
  return (
    <p
      role="alert"
      className="text-sm rounded-xl px-4 py-3"
      style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}
    >
      {msg}{' '}
      {onRetry && (
        <button type="button" onClick={onRetry} className="underline font-semibold min-h-[24px]">
          Reintentar
        </button>
      )}
    </p>
  )
}

export function Aviso({ msg }: { msg: string }) {
  return (
    <p role="status" className="text-sm rounded-xl px-4 py-3" style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
      {msg}
    </p>
  )
}

export function Badge({ texto, color }: { texto: string; color: string }) {
  return (
    <span className="text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap" style={{ background: `${color}15`, color }}>
      {texto}
    </span>
  )
}

export function Paginador({
  total, limit, offset, onChange,
}: { total: number; limit: number; offset: number; onChange: (offset: number) => void }) {
  if (total <= limit) return null
  const pagina = Math.floor(offset / limit) + 1
  const paginas = Math.ceil(total / limit)
  const b = 'px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-40 min-h-[32px]'
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t" style={{ borderColor: '#f0fdfe' }}>
      <span className="text-xs" style={{ color: '#6b8fa3' }}>
        Página {pagina} de {paginas} · {total} registros
      </span>
      <div className="flex gap-2">
        <button type="button" disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))} className={b} style={{ background: '#ecfeff', color: '#0891b2' }}>
          ← Anterior
        </button>
        <button type="button" disabled={offset + limit >= total} onClick={() => onChange(offset + limit)} className={b} style={{ background: '#ecfeff', color: '#0891b2' }}>
          Siguiente →
        </button>
      </div>
    </div>
  )
}

export const ETIQUETA_MOVIMIENTO: Record<string, string> = {
  abono: 'Abono',
  cargo: 'Cargo',
  ajuste: 'Ajuste',
  transferencia_enviada: 'Transferencia enviada',
  transferencia_recibida: 'Transferencia recibida',
}
