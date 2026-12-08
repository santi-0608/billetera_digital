// Piezas compartidas por las pantallas del asociado.
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { mensajeError } from '../../api/format'
import type { TipoMovimiento } from '../../api/tipos'

export const inputStyle: CSSProperties = { border: '2px solid #cffafe', background: '#fff', color: '#0c4a6e' }
export const inputClass =
  'w-full px-3 py-2.5 rounded-xl text-sm outline-none focus:border-cyan-400 disabled:opacity-60 min-h-[40px]'
export const btnStyle: CSSProperties = { background: 'linear-gradient(90deg,#0891b2,#06b6d4)' }
export const btnClass =
  'px-5 py-2.5 rounded-xl font-semibold text-white transition-all hover:opacity-90 disabled:opacity-50 min-h-[40px]'
export const labelClass = 'text-xs font-medium mb-1 block'
export const labelStyle: CSSProperties = { color: '#6b8fa3' }

export const ETIQUETA_TIPO: Record<TipoMovimiento, string> = {
  abono: 'Abono',
  cargo: 'Cargo',
  ajuste: 'Ajuste',
  transferencia_enviada: 'Transferencia enviada',
  transferencia_recibida: 'Transferencia recibida',
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      setData(await fn())
    } catch (e) {
      setError(mensajeError(e, 'No se pudo cargar la información'))
    } finally {
      setCargando(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    cargar()
  }, [cargar])

  return { data, setData, cargando, error, recargar: cargar }
}

export function Tarjeta({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`rounded-2xl p-5 ${className}`} style={{ background: '#fff', border: '1px solid #cffafe', ...style }}>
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

export function ErrorCaja({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  if (!mensaje) return null
  return (
    <p
      role="alert"
      className="text-sm rounded-xl px-4 py-3"
      style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}
    >
      {mensaje}{' '}
      {onReintentar && (
        <button onClick={onReintentar} className="underline font-semibold min-h-[24px]">
          Reintentar
        </button>
      )}
    </p>
  )
}

export function AvisoAmarillo({ children }: { children: ReactNode }) {
  return (
    <p
      role="status"
      className="text-sm rounded-xl px-4 py-3"
      style={{ background: '#fffbeb', color: '#92400e', border: '1px solid #fde68a' }}
    >
      {children}
    </p>
  )
}

export function Exito({ mensaje }: { mensaje: string }) {
  if (!mensaje) return null
  return (
    <p
      role="status"
      className="text-sm rounded-xl px-4 py-3"
      style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}
    >
      {mensaje}
    </p>
  )
}

const COLOR_CUENTA: Record<string, string> = { activa: '#10b981', bloqueada: '#ef4444', cerrada: '#6b8fa3' }
export function BadgeCuenta({ estado }: { estado: string }) {
  const c = COLOR_CUENTA[estado] ?? '#6b8fa3'
  return (
    <span className="text-xs px-2 py-0.5 rounded-full font-medium capitalize" style={{ background: `${c}15`, color: c }}>
      {estado}
    </span>
  )
}

export function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function inicioMes(): string {
  const d = new Date()
  return ymd(new Date(d.getFullYear(), d.getMonth(), 1))
}
