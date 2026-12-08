import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { listarAsociados } from '../../api/servicios'
import type { AsociadoResumen } from '../../api/tipos'
import { mensajeError } from '../../api/format'
import { Alerta, Badge, Paginador, Tarjeta, inputCls, inputStyle } from '../../components/ui-gestion'

const LIMIT = 20
type Filtro = '' | 'pendiente' | 'afiliado'

export default function Asociados() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [qAplicada, setQAplicada] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('')
  const [offset, setOffset] = useState(0)
  const [items, setItems] = useState<AsociadoResumen[]>([])
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const t = setTimeout(() => {
      setQAplicada(q)
      setOffset(0)
    }, 300)
    return () => clearTimeout(t)
  }, [q])

  async function cargar() {
    setCargando(true)
    setError('')
    try {
      const r = await listarAsociados({ q: qAplicada || undefined, afiliacion: filtro || undefined, limit: LIMIT, offset })
      setItems(r.items)
      setTotal(r.total)
    } catch (e) {
      setError(mensajeError(e, 'No se pudo cargar el listado'))
    } finally {
      setCargando(false)
    }
  }
  useEffect(() => {
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qAplicada, filtro, offset])

  const filtros: { v: Filtro; t: string }[] = [
    { v: '', t: 'Todos' },
    { v: 'pendiente', t: 'Pendientes' },
    { v: 'afiliado', t: 'Afiliados' },
  ]

  return (
    <div className="space-y-4">
      <Tarjeta className="overflow-hidden">
        <div className="flex items-center gap-3 p-4 border-b flex-wrap" style={{ borderColor: '#f0fdfe' }}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre, documento, usuario o correo..."
            aria-label="Buscar asociado"
            className={`${inputCls} flex-1 min-w-[200px]`}
            style={inputStyle}
          />
          {filtros.map((f) => (
            <button
              key={f.t}
              type="button"
              onClick={() => { setFiltro(f.v); setOffset(0) }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[32px]"
              style={{ background: filtro === f.v ? '#0891b2' : '#ecfeff', color: filtro === f.v ? '#fff' : '#0891b2' }}
            >
              {f.t}
            </button>
          ))}
        </div>

        {error && <div className="p-4"><Alerta msg={error} onRetry={cargar} /></div>}

        <div className="overflow-x-auto">
          <table className="w-full text-sm" style={{ minWidth: '640px' }}>
            <thead>
              <tr style={{ background: '#f0fdfe', borderBottom: '1px solid #cffafe' }}>
                {['Asociado', 'Documento', 'Usuario', 'Afiliación', 'Teléfono', 'Productos'].map((h) => (
                  <th key={h} scope="col" className="text-left px-4 py-3 text-xs font-semibold" style={{ color: '#6b8fa3' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cargando && <tr><td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>Cargando...</td></tr>}
              {!cargando && !error && items.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>No hay asociados para mostrar</td></tr>
              )}
              {!cargando && items.map((a, i) => (
                <tr
                  key={a.id}
                  tabIndex={0}
                  onClick={() => navigate(`/funcionario/asociados/${a.id}`)}
                  onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/funcionario/asociados/${a.id}`) }}
                  className="cursor-pointer hover:bg-cyan-50"
                  style={{ borderBottom: i < items.length - 1 ? '1px solid #f0fdfe' : undefined }}
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-xs" style={{ color: '#0c4a6e' }}>{a.nombres} {a.apellidos}</p>
                    <p className="text-xs" style={{ color: '#6b8fa3' }}>{a.correo}</p>
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: '#0c4a6e' }}>{a.documento}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: '#0c4a6e' }}>{a.usuario}</td>
                  <td className="px-4 py-3">
                    <Badge texto={a.afiliacion === 'afiliado' ? 'Afiliado' : 'Pendiente'} color={a.afiliacion === 'afiliado' ? '#10b981' : '#f59e0b'} />
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: '#6b8fa3' }}>{a.telefono ?? '—'}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: '#0c4a6e' }}>{a.num_productos}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginador total={total} limit={LIMIT} offset={offset} onChange={setOffset} />
      </Tarjeta>
    </div>
  )
}
