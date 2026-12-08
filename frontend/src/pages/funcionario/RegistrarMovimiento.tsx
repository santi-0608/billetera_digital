import { useEffect, useState } from 'react'
import { cuentasDeAsociado, listarAsociados, registrarMovimiento } from '../../api/servicios'
import type { AsociadoResumen, Cuenta, Movimiento } from '../../api/tipos'
import { fechaHora, mensajeError, moneda } from '../../api/format'
import { Alerta, Tarjeta, btnPrimary, inputCls, inputStyle, labelCls, labelStyle } from '../../components/ui-gestion'

const CATEGORIAS = ['Alimentación', 'Transporte', 'Servicios', 'Salud', 'Educación', 'Ocio', 'Otros']
type Tipo = 'abono' | 'cargo' | 'ajuste'
const TIPOS: { v: Tipo; t: string; ayuda: string }[] = [
  { v: 'abono', t: 'Abono', ayuda: 'Suma saldo a la cuenta (monto positivo).' },
  { v: 'cargo', t: 'Cargo', ayuda: 'Resta saldo de la cuenta (monto positivo).' },
  { v: 'ajuste', t: 'Ajuste', ayuda: 'Corrección: use monto positivo para sumar o negativo para restar.' },
]

export default function RegistrarMovimiento() {
  const [q, setQ] = useState('')
  const [resultados, setResultados] = useState<AsociadoResumen[]>([])
  const [buscando, setBuscando] = useState(false)
  const [asociado, setAsociado] = useState<AsociadoResumen | null>(null)
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [cuentaId, setCuentaId] = useState('')
  const [tipo, setTipo] = useState<Tipo>('abono')
  const [monto, setMonto] = useState('')
  const [concepto, setConcepto] = useState('')
  const [categoria, setCategoria] = useState('')
  const [paso, setPaso] = useState<'form' | 'confirmar' | 'listo'>('form')
  const [resultado, setResultado] = useState<Movimiento | null>(null)
  const [error, setError] = useState('')
  const [trabajando, setTrabajando] = useState(false)

  useEffect(() => {
    if (asociado || q.trim().length < 2) { setResultados([]); return }
    const t = setTimeout(async () => {
      setBuscando(true)
      try {
        setResultados((await listarAsociados({ q: q.trim(), afiliacion: 'afiliado', limit: 8 })).items)
      } catch (e) {
        setError(mensajeError(e, 'No se pudo buscar'))
      } finally {
        setBuscando(false)
      }
    }, 300)
    return () => clearTimeout(t)
  }, [q, asociado])

  async function elegir(a: AsociadoResumen) {
    setAsociado(a); setResultados([]); setError(''); setCuentaId('')
    try {
      const c = await cuentasDeAsociado(a.id)
      setCuentas(c)
      const activa = c.find((x) => x.estado === 'activa')
      if (activa) setCuentaId(String(activa.id))
    } catch (e) {
      setError(mensajeError(e, 'No se pudieron cargar las cuentas'))
    }
  }

  const valor = Number(monto.replace(',', '.'))
  const cuenta = cuentas.find((c) => String(c.id) === cuentaId)

  function validar(): string | null {
    if (!asociado || !cuenta) return 'Seleccione un asociado y una cuenta'
    if (cuenta.estado !== 'activa') return `La cuenta está ${cuenta.estado}; no admite movimientos`
    if (!Number.isFinite(valor) || valor === 0) return 'Ingrese un monto válido'
    if (tipo !== 'ajuste' && valor < 0) return 'El monto de un abono o cargo debe ser positivo'
    if (!concepto.trim()) return 'El concepto es obligatorio'
    return null
  }

  function continuar(e: React.FormEvent) {
    e.preventDefault()
    const v = validar()
    if (v) { setError(v); return }
    setError('')
    setPaso('confirmar')
  }

  async function registrar() {
    setTrabajando(true); setError('')
    try {
      setResultado(await registrarMovimiento({
        cuenta_id: Number(cuentaId), tipo, monto: valor, concepto: concepto.trim(), categoria: categoria || undefined,
      }))
      setPaso('listo')
    } catch (e) {
      setError(mensajeError(e, 'No se pudo registrar el movimiento'))
      setPaso('form')
    } finally {
      setTrabajando(false)
    }
  }

  function nuevo() {
    setPaso('form'); setResultado(null); setMonto(''); setConcepto(''); setCategoria(''); setError('')
    if (asociado) elegir(asociado)
  }

  if (paso === 'listo' && resultado) {
    return (
      <div className="max-w-xl mx-auto">
        <Tarjeta className="p-8 text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-full flex items-center justify-center text-2xl" style={{ background: '#ecfeff' }} aria-hidden="true">✓</div>
          <h2 className="font-display text-2xl" style={{ color: '#0891b2' }}>Movimiento registrado</h2>
          <p className="text-sm" style={{ color: '#0c4a6e' }}>
            {resultado.concepto}: <strong>{resultado.monto >= 0 ? '+' : '−'}{moneda(Math.abs(resultado.monto))}</strong>
          </p>
          <p className="text-sm" style={{ color: '#6b8fa3' }}>
            Cuenta {resultado.cuenta_numero} · saldo posterior <strong style={{ color: '#0c4a6e' }}>{moneda(resultado.saldo_posterior)}</strong>
          </p>
          <p className="text-xs" style={{ color: '#6b8fa3' }}>
            Fecha: {fechaHora(resultado.fecha)} · Responsable: {resultado.responsable ?? 'usted'}. El asociado fue notificado.
          </p>
          <button type="button" onClick={nuevo} className="px-6 py-2.5 rounded-xl font-semibold text-white min-h-[40px]" style={btnPrimary}>
            Nuevo movimiento
          </button>
        </Tarjeta>
      </div>
    )
  }

  return (
    <div className="max-w-2xl space-y-4">
      <Tarjeta className="p-6 space-y-5">
        <h2 className="font-semibold text-lg" style={{ color: '#0c4a6e' }}>Registrar movimiento simulado</h2>

        <div>
          <label htmlFor="m-buscar" className={labelCls} style={labelStyle}>Asociado afiliado</label>
          {asociado ? (
            <div className="flex items-center justify-between gap-3 rounded-xl px-4 py-3" style={{ background: '#ecfeff', border: '1px solid #a5f3fc' }}>
              <div>
                <p className="text-sm font-medium" style={{ color: '#0c4a6e' }}>{asociado.nombres} {asociado.apellidos}</p>
                <p className="text-xs" style={{ color: '#6b8fa3' }}>Doc. {asociado.documento} · {asociado.usuario}</p>
              </div>
              <button type="button" onClick={() => { setAsociado(null); setCuentas([]); setCuentaId(''); setQ('') }} className="text-xs font-semibold min-h-[32px] px-2" style={{ color: '#0891b2' }}>
                Cambiar
              </button>
            </div>
          ) : (
            <>
              <input id="m-buscar" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, documento o usuario (mín. 2 letras)" className={inputCls} style={inputStyle} autoComplete="off" />
              {buscando && <p role="status" className="text-xs mt-1" style={{ color: '#6b8fa3' }}>Buscando...</p>}
              {resultados.length > 0 && (
                <ul className="mt-2 rounded-xl overflow-hidden" style={{ border: '1px solid #cffafe' }}>
                  {resultados.map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => elegir(a)} className="w-full text-left px-4 py-2.5 hover:bg-cyan-50 min-h-[44px]" style={{ borderBottom: '1px solid #f0fdfe' }}>
                        <span className="text-sm" style={{ color: '#0c4a6e' }}>{a.nombres} {a.apellidos}</span>
                        <span className="text-xs ml-2" style={{ color: '#6b8fa3' }}>Doc. {a.documento}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {!buscando && q.trim().length >= 2 && resultados.length === 0 && (
                <p className="text-xs mt-1" style={{ color: '#6b8fa3' }}>No hay asociados afiliados con ese criterio.</p>
              )}
            </>
          )}
        </div>

        {asociado && (
          <form onSubmit={continuar} className="space-y-4">
            {cuentas.length === 0 ? (
              <p className="text-sm" style={{ color: '#6b8fa3' }}>Este asociado todavía no tiene cuentas ni bolsillos.</p>
            ) : (
              <>
                <div>
                  <label htmlFor="m-cuenta" className={labelCls} style={labelStyle}>Cuenta o bolsillo</label>
                  <select id="m-cuenta" value={cuentaId} onChange={(e) => setCuentaId(e.target.value)} className={inputCls} style={inputStyle}>
                    {cuentas.map((c) => (
                      <option key={c.id} value={c.id}>{c.nombre} · {c.numero} · {moneda(c.saldo)} ({c.estado})</option>
                    ))}
                  </select>
                </div>

                <fieldset>
                  <legend className={labelCls} style={labelStyle}>Tipo de movimiento</legend>
                  <div className="flex gap-2 flex-wrap">
                    {TIPOS.map((t) => (
                      <label key={t.v} className="cursor-pointer">
                        <input type="radio" name="tipo" value={t.v} checked={tipo === t.v} onChange={() => setTipo(t.v)} className="sr-only peer" />
                        <span className="inline-block px-4 py-2 rounded-xl text-xs font-semibold min-h-[36px] peer-focus-visible:ring-2" style={{ background: tipo === t.v ? '#0891b2' : '#ecfeff', color: tipo === t.v ? '#fff' : '#0891b2' }}>
                          {t.t}
                        </span>
                      </label>
                    ))}
                  </div>
                  <p className="text-xs mt-1" style={{ color: '#6b8fa3' }}>{TIPOS.find((t) => t.v === tipo)?.ayuda}</p>
                </fieldset>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="m-monto" className={labelCls} style={labelStyle}>Monto (COP)</label>
                    <input id="m-monto" inputMode="decimal" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder={tipo === 'ajuste' ? 'Ej. -5000 o 5000' : 'Ej. 50000'} className={inputCls} style={inputStyle} />
                  </div>
                  <div>
                    <label htmlFor="m-cat" className={labelCls} style={labelStyle}>Categoría (opcional)</label>
                    <select id="m-cat" value={categoria} onChange={(e) => setCategoria(e.target.value)} className={inputCls} style={inputStyle}>
                      <option value="">Sin categoría</option>
                      {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="m-concepto" className={labelCls} style={labelStyle}>Concepto</label>
                  <input id="m-concepto" maxLength={120} value={concepto} onChange={(e) => setConcepto(e.target.value)} className={inputCls} style={inputStyle} />
                </div>

                <p className="text-xs" style={{ color: '#6b8fa3' }}>La fecha y el responsable (usted) se registran automáticamente.</p>

                {error && <Alerta msg={error} />}

                <button type="submit" className="w-full py-3 rounded-xl font-semibold text-white min-h-[44px]" style={btnPrimary}>
                  Continuar
                </button>
              </>
            )}
          </form>
        )}

        {(!asociado || cuentas.length === 0) && error && <Alerta msg={error} />}
      </Tarjeta>

      {paso === 'confirmar' && cuenta && asociado && (
        <Tarjeta className="p-6 space-y-3">
          <div role="alertdialog" aria-label="Confirmar movimiento" className="space-y-3">
            <h3 className="font-semibold" style={{ color: '#0c4a6e' }}>Confirmar movimiento</h3>
            <p className="text-sm" style={{ color: '#0c4a6e' }}>
              {TIPOS.find((t) => t.v === tipo)?.t} de <strong>{moneda(Math.abs(valor))}</strong>{valor < 0 ? ' (resta)' : ''} en la cuenta <strong>{cuenta.nombre} ({cuenta.numero})</strong> de {asociado.nombres} {asociado.apellidos}. Concepto: {concepto}.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={registrar} disabled={trabajando} className="px-5 py-2.5 rounded-xl font-semibold text-white disabled:opacity-60 min-h-[40px]" style={btnPrimary}>
                {trabajando ? 'Registrando...' : 'Confirmar y registrar'}
              </button>
              <button type="button" onClick={() => setPaso('form')} disabled={trabajando} className="px-5 py-2.5 rounded-xl font-semibold min-h-[40px]" style={{ background: '#fff', color: '#0891b2', border: '1px solid #cffafe' }}>
                Volver
              </button>
            </div>
          </div>
        </Tarjeta>
      )}
    </div>
  )
}
