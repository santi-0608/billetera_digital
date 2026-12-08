// Formatos compartidos. Dinero en pesos colombianos (COP); fechas del backend vienen en UTC sin zona.

export function moneda(n: number): string {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n)
}

export function parseFecha(iso: string): Date {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : iso + 'Z')
}

export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  return parseFecha(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
}

export function fecha(iso: string | null | undefined): string {
  if (!iso) return '—'
  return parseFecha(iso).toLocaleDateString('es-CO', { dateStyle: 'medium' })
}

/** Mensaje legible a partir de cualquier error capturado. */
export function mensajeError(e: unknown, porDefecto = 'Ocurrió un error inesperado'): string {
  return e instanceof Error && e.message ? e.message : porDefecto
}
