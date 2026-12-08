import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  afiliarAsociado, guardarDatosAsociado, movimientosDeAsociado, obtenerAsociado, obtenerExtracto,
  type DatosAsociadoIn,
} from '../../api/servicios'
import type { Beneficiario, Cuenta, Extracto, Movimiento, Perfil } from '../../api/tipos'
import { fecha, fechaHora, mensajeError, moneda } from '../../api/format'
import {
  Alerta, Aviso, Badge, Cargando, ETIQUETA_MOVIMIENTO, Paginador, Tarjeta, Vacio,
  btnPrimary, inputCls, inputStyle, labelCls, labelStyle,
} from '../../components/ui-gestion'

type Ficha = Perfil & { cuentas: Cuenta[] }
type Pestana = 'datos' | 'productos' | 'historial' | 'extracto'

export default function DetalleAsociado() {
  const { id } = useParams()
  const uid = Number(id)
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [tab, setTab] = useState<Pestana>('datos')

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      setFicha(await obtenerAsociado(uid))
    } catch (e) {
      setError(mensajeError(e, 'No se pudo cargar el asociado'))
    } finally {
      setCargando(false)
    }
  }, [uid])
  useEffect(() => {
    cargar()
  }, [cargar])

  if (cargando && !ficha) return <Cargando />
  if (error || !ficha) return <Alerta msg={error || 'Asociado no encontrado'} onRetry={cargar} />

  const u = ficha.usuario
  const tabs: { v: Pestana; t: string }[] = [
    { v: 'datos', t: 'Datos y afiliación' },
    { v: 'productos', t: 'Productos' },
    { v: 'historial', t: 'Historial' },
    { v: 'extracto', t: 'Extracto' },
  ]

  return (
    <div className="space-y-4">
      <Link to="/funcionario/asociados" className="text-xs font-semibold inline-block min-h-[24px]" style={{ color: '#0891b2' }}>
        ← Volver al listado
      </Link>

      <Tarjeta className="p-5 flex items-center gap-4 flex-wrap">
        <div className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold text-white" style={{ background: '#0891b2' }}>
          {`${u.nombres[0] ?? ''}${u.apellidos[0] ?? ''}`.toUpperCase()}
        </div>
        <div className="flex-1 min-w-[200px]">
          <h2 className="font-semibold" style={{ color: '#0c4a6e' }}>{u.nombres} {u.apellidos}</h2>
          <p className="text-xs" style={{ color: '#6b8fa3' }}>{u.usuario} · {u.correo} · Doc. {u.documento}</p>
        </div>
        <Badge texto={u.afiliacion === 'afiliado' ? 'Afiliado' : 'Afiliación pendiente'} color={u.afiliacion === 'afiliado' ? '#10b981' : '#f59e0b'} />
        {!u.activo && <Badge texto="Usuario inactivo" color="#ef4444" />}
      </Tarjeta>

      <div role="tablist" className="flex gap-2 flex-wrap">
        {tabs.map((x) => (
          <button
            key={x.v}
            role="tab"
            aria-selected={tab === x.v}
            type="button"
            onClick={() => setTab(x.v)}
            className="px-4 py-2 rounded-xl text-xs font-semibold min-h-[36px]"
            style={{ background: tab === x.v ? '#0891b2' : '#ecfeff', color: tab === x.v ? '#fff' : '#0891b2' }}
          >
            {x.t}
          </button>
        ))}
      </div>

      {tab === 'datos' && <PestanaDatos ficha={ficha} onCambio={cargar} />}
      {tab === 'productos' && <PestanaProductos cuentas={ficha.cuentas} />}
      {tab === 'historial' && <PestanaHistorial uid={uid} cuentas={ficha.cuentas} />}
      {tab === 'extracto' && <PestanaExtracto uid={uid} cuentas={ficha.cuentas} />}
    </div>
  )
}

/* ------------------------- Datos y afiliación (RF-07) ------------------------- */
function PestanaDatos({ ficha, onCambio }: { ficha: Ficha; onCambio: () => void }) {
  const u = ficha.usuario
  const [f, setF] = useState({
    nombres: u.nombres,
    apellidos: u.apellidos,
    documento: u.documento,
    fecha_nacimiento: ficha.datos.fecha_nacimiento ?? '',
    telefono: ficha.datos.telefono ?? '',
    direccion: ficha.datos.direccion ?? '',
  })
  const [ben, setBen] = useState<Omit<Beneficiario, 'id'>[]>(
    ficha.beneficiarios.map((b) => ({ nombre: b.nombre, parentesco: b.parentesco, porcentaje: b.porcentaje })),
  )
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [trabajando, setTrabajando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  const setB = (i: number, k: keyof Omit<Beneficiario, 'id'>, v: string) =>
    setBen(ben.map((b, j) => (j === i ? { ...b, [k]: k === 'porcentaje' ? Number(v) : v } : b)))

  function validar(): string | null {
    if (!f.nombres.trim() || !f.apellidos.trim() || !f.documento.trim()) return 'Nombres, apellidos y documento son obligatorios'
    if (!f.fecha_nacimiento || !f.telefono.trim() || !f.direccion.trim()) return 'Complete fecha de nacimiento, teléfono y dirección'
    if (ben.some((b) => !b.nombre.trim() || !b.parentesco.trim())) return 'Cada beneficiario necesita nombre y parentesco'
    if (ben.length > 0) {
      const suma = ben.reduce((s, b) => s + (Number.isFinite(b.porcentaje) ? b.porcentaje : 0), 0)
      if (Math.abs(suma - 100) > 0.001) return `Los porcentajes de los beneficiarios deben sumar 100 (suman ${suma})`
    }
    return null
  }

  async function guardar(): Promise<boolean> {
    const v = validar()
    if (v) { setError(v); return false }
    setError(''); setAviso('')
    const datos: DatosAsociadoIn = {
      nombres: f.nombres.trim(), apellidos: f.apellidos.trim(), documento: f.documento.trim(),
      fecha_nacimiento: f.fecha_nacimiento, telefono: f.telefono.trim(), direccion: f.direccion.trim(),
      beneficiarios: ben.map((b) => ({ nombre: b.nombre.trim(), parentesco: b.parentesco.trim(), porcentaje: b.porcentaje })),
    }
    try {
      await guardarDatosAsociado(u.id, datos)
      return true
    } catch (e) {
      setError(mensajeError(e, 'No se pudieron guardar los datos'))
      return false
    }
  }

  async function onGuardar(e: React.FormEvent) {
    e.preventDefault()
    setTrabajando(true)
    if (await guardar()) { setAviso('Datos guardados'); onCambio() }
    setTrabajando(false)
  }

  async function onAfiliar() {
    setTrabajando(true)
    setConfirmar(false)
    if (await guardar()) {
      try {
        await afiliarAsociado(u.id)
        setAviso('Asociado afiliado correctamente')
        onCambio()
      } catch (e) {
        setError(mensajeError(e, 'No se pudo afiliar'))
      }
    }
    setTrabajando(false)
  }

  const campo = (k: keyof typeof f, label: string, type = 'text') => (
    <div>
      <label htmlFor={`d-${k}`} className={labelCls} style={labelStyle}>{label}</label>
      <input id={`d-${k}`} type={type} value={f[k]} onChange={set(k)} className={inputCls} style={inputStyle} />
    </div>
  )

  return (
    <Tarjeta className="p-5">
      <form onSubmit={onGuardar} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {campo('nombres', 'Nombres')}
          {campo('apellidos', 'Apellidos')}
          {campo('documento', 'Documento de identidad')}
          {campo('fecha_nacimiento', 'Fecha de nacimiento', 'date')}
          {campo('telefono', 'Teléfono', 'tel')}
          {campo('direccion', 'Dirección')}
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold mb-2" style={{ color: '#0c4a6e' }}>Beneficiarios (ficticios)</legend>
          {ben.length === 0 && <p className="text-xs" style={{ color: '#6b8fa3' }}>Sin beneficiarios registrados.</p>}
          {ben.map((b, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_110px_auto] gap-2 items-end">
              <div>
                <label htmlFor={`b-n-${i}`} className={labelCls} style={labelStyle}>Nombre</label>
                <input id={`b-n-${i}`} value={b.nombre} onChange={(e) => setB(i, 'nombre', e.target.value)} className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label htmlFor={`b-p-${i}`} className={labelCls} style={labelStyle}>Parentesco</label>
                <input id={`b-p-${i}`} value={b.parentesco} onChange={(e) => setB(i, 'parentesco', e.target.value)} className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label htmlFor={`b-x-${i}`} className={labelCls} style={labelStyle}>Porcentaje</label>
                <input id={`b-x-${i}`} type="number" min={1} max={100} value={b.porcentaje} onChange={(e) => setB(i, 'porcentaje', e.target.value)} className={inputCls} style={inputStyle} />
              </div>
              <button type="button" onClick={() => setBen(ben.filter((_, j) => j !== i))} className="px-3 py-2 rounded-xl text-xs font-semibold min-h-[40px]" style={{ background: '#fef2f2', color: '#b91c1c' }} aria-label={`Quitar beneficiario ${i + 1}`}>
                Quitar
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setBen([...ben, { nombre: '', parentesco: '', porcentaje: ben.length === 0 ? 100 : 0 }])} className="px-3 py-2 rounded-xl text-xs font-semibold min-h-[36px]" style={{ background: '#ecfeff', color: '#0891b2' }}>
            + Agregar beneficiario
          </button>
        </fieldset>

        {error && <Alerta msg={error} />}
        {aviso && <Aviso msg={aviso} />}

        <div className="flex gap-3 flex-wrap">
          <button type="submit" disabled={trabajando} className="px-5 py-2.5 rounded-xl font-semibold text-white disabled:opacity-60 min-h-[40px]" style={btnPrimary}>
            {trabajando ? 'Guardando...' : 'Guardar datos'}
          </button>
          {u.afiliacion === 'pendiente' && !confirmar && (
            <button type="button" disabled={trabajando} onClick={() => setConfirmar(true)} className="px-5 py-2.5 rounded-xl font-semibold min-h-[40px]" style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
              Afiliar asociado
            </button>
          )}
        </div>

        {confirmar && (
          <div role="alertdialog" aria-label="Confirmar afiliación" className="rounded-xl p-4 space-y-3" style={{ background: '#ecfeff', border: '1px solid #a5f3fc' }}>
            <p className="text-sm" style={{ color: '#0c4a6e' }}>
              Se guardarán los datos y se afiliará a <strong>{f.nombres} {f.apellidos}</strong>. Después podrá crear cuentas y bolsillos. ¿Confirmar?
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={onAfiliar} className="px-4 py-2 rounded-xl text-sm font-semibold text-white min-h-[36px]" style={btnPrimary}>Sí, afiliar</button>
              <button type="button" onClick={() => setConfirmar(false)} className="px-4 py-2 rounded-xl text-sm font-semibold min-h-[36px]" style={{ background: '#fff', color: '#0891b2', border: '1px solid #cffafe' }}>Cancelar</button>
            </div>
          </div>
        )}
      </form>
    </Tarjeta>
  )
}

/* ------------------------- Productos (RF-10) ------------------------- */
const colorEstado: Record<string, string> = { activa: '#10b981', bloqueada: '#ef4444', cerrada: '#6b8fa3' }

function PestanaProductos({ cuentas }: { cuentas: Cuenta[] }) {
  if (cuentas.length === 0) return <Tarjeta><Vacio texto="El asociado aún no tiene cuentas ni bolsillos." /></Tarjeta>
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {cuentas.map((c) => (
        <Tarjeta key={c.id} className="p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-sm" style={{ color: '#0c4a6e' }}>{c.nombre}</h3>
            <Badge texto={c.estado} color={colorEstado[c.estado] ?? '#6b8fa3'} />
          </div>
          <p className="text-xs" style={{ color: '#6b8fa3' }}>
            {c.categoria === 'bolsillo' ? 'Bolsillo' : 'Cuenta'} · {c.tipo_producto} · N.º {c.numero}
          </p>
          <p className="font-display text-2xl" style={{ color: '#0891b2' }}>{moneda(c.saldo)}</p>
          <p className="text-xs" style={{ color: '#6b8fa3' }}>Creada el {fecha(c.creado_en)}</p>
        </Tarjeta>
      ))}
    </div>
  )
}

/* ------------------------- Historial (RF-15) ------------------------- */
const LIMIT = 20

function PestanaHistorial({ uid, cuentas }: { uid: number; cuentas: Cuenta[] }) {
  const [cuentaId, setCuentaId] = useState('')
  const [tipo, setTipo] = useState('')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [offset, setOffset] = useState(0)
  const [items, setItems] = useState<Movimiento[]>([])
  const [total, setTotal] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const r = await movimientosDeAsociado(uid, {
        cuenta_id: cuentaId ? Number(cuentaId) : undefined, tipo: tipo || undefined,
        desde: desde || undefined, hasta: hasta || undefined, limit: LIMIT, offset,
      })
      setItems(r.items)
      setTotal(r.total)
    } catch (e) {
      setError(mensajeError(e, 'No se pudo cargar el historial'))
    } finally {
      setCargando(false)
    }
  }, [uid, cuentaId, tipo, desde, hasta, offset])
  useEffect(() => {
    cargar()
  }, [cargar])

  const cambia = (fn: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    fn(e.target.value)
    setOffset(0)
  }

  return (
    <Tarjeta className="overflow-hidden">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 border-b" style={{ borderColor: '#f0fdfe' }}>
        <div>
          <label htmlFor="h-cuenta" className={labelCls} style={labelStyle}>Cuenta</label>
          <select id="h-cuenta" value={cuentaId} onChange={cambia(setCuentaId)} className={inputCls} style={inputStyle}>
            <option value="">Todas</option>
            {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.numero})</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="h-tipo" className={labelCls} style={labelStyle}>Tipo</label>
          <select id="h-tipo" value={tipo} onChange={cambia(setTipo)} className={inputCls} style={inputStyle}>
            <option value="">Todos</option>
            {Object.entries(ETIQUETA_MOVIMIENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="h-desde" className={labelCls} style={labelStyle}>Desde</label>
          <input id="h-desde" type="date" value={desde} onChange={cambia(setDesde)} className={inputCls} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="h-hasta" className={labelCls} style={labelStyle}>Hasta</label>
          <input id="h-hasta" type="date" value={hasta} onChange={cambia(setHasta)} className={inputCls} style={inputStyle} />
        </div>
      </div>
      {error && <div className="p-4"><Alerta msg={error} onRetry={cargar} /></div>}
      <TablaMovimientos items={items} cargando={cargando} />
      <Paginador total={total} limit={LIMIT} offset={offset} onChange={setOffset} />
    </Tarjeta>
  )
}

function TablaMovimientos({ items, cargando }: { items: Movimiento[]; cargando: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" style={{ minWidth: '640px' }}>
        <thead>
          <tr style={{ background: '#f0fdfe', borderBottom: '1px solid #cffafe' }}>
            {['Fecha', 'Cuenta', 'Tipo', 'Concepto', 'Monto', 'Saldo'].map((h) => (
              <th key={h} scope="col" className="text-left px-4 py-3 text-xs font-semibold" style={{ color: '#6b8fa3' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cargando && <tr><td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>Cargando...</td></tr>}
          {!cargando && items.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: '#6b8fa3' }}>Sin movimientos</td></tr>}
          {!cargando && items.map((m, i) => (
            <tr key={m.id} style={{ borderBottom: i < items.length - 1 ? '1px solid #f0fdfe' : undefined }}>
              <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: '#6b8fa3' }}>{fechaHora(m.fecha)}</td>
              <td className="px-4 py-3 text-xs" style={{ color: '#0c4a6e' }}>{m.cuenta_nombre}<br /><span style={{ color: '#6b8fa3' }}>{m.cuenta_numero}</span></td>
              <td className="px-4 py-3 text-xs" style={{ color: '#0c4a6e' }}>{ETIQUETA_MOVIMIENTO[m.tipo] ?? m.tipo}</td>
              <td className="px-4 py-3 text-xs" style={{ color: '#0c4a6e' }}>
                {m.concepto}
                {m.contraparte && <span style={{ color: '#6b8fa3' }}> · {m.contraparte}</span>}
                {m.responsable && <span style={{ color: '#6b8fa3' }}> · por {m.responsable}</span>}
              </td>
              <td className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${m.monto >= 0 ? 'text-cyan-600' : 'text-red-400'}`}>
                {m.monto >= 0 ? '+' : '−'}{moneda(Math.abs(m.monto))}
              </td>
              <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: '#0c4a6e' }}>{moneda(m.saldo_posterior)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------- Extracto (RF-16) ------------------------- */
function PestanaExtracto({ uid, cuentas }: { uid: number; cuentas: Cuenta[] }) {
  const hoy = new Date()
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const [cuentaId, setCuentaId] = useState(cuentas[0] ? String(cuentas[0].id) : '')
  const [desde, setDesde] = useState(iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1)))
  const [hasta, setHasta] = useState(iso(hoy))
  const [ext, setExt] = useState<Extracto | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  async function generar(e: React.FormEvent) {
    e.preventDefault()
    if (!cuentaId) return
    if (desde > hasta) { setError('La fecha inicial no puede ser posterior a la final'); return }
    setCargando(true)
    setError('')
    try {
      setExt(await obtenerExtracto(Number(cuentaId), desde, hasta))
    } catch (err) {
      setExt(null)
      setError(mensajeError(err, 'No se pudo generar el extracto'))
    } finally {
      setCargando(false)
    }
  }

  if (cuentas.length === 0) return <Tarjeta><Vacio texto="El asociado no tiene cuentas para generar extractos." /></Tarjeta>
  void uid

  return (
    <div className="space-y-4">
      <Tarjeta className="p-4">
        <form onSubmit={generar} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="x-cuenta" className={labelCls} style={labelStyle}>Cuenta o bolsillo</label>
            <select id="x-cuenta" value={cuentaId} onChange={(e) => setCuentaId(e.target.value)} className={inputCls} style={inputStyle}>
              {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.numero})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="x-desde" className={labelCls} style={labelStyle}>Desde</label>
            <input id="x-desde" type="date" required value={desde} onChange={(e) => setDesde(e.target.value)} className={inputCls} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="x-hasta" className={labelCls} style={labelStyle}>Hasta</label>
            <input id="x-hasta" type="date" required value={hasta} onChange={(e) => setHasta(e.target.value)} className={inputCls} style={inputStyle} />
          </div>
          <button type="submit" disabled={cargando} className="px-5 py-2.5 rounded-xl font-semibold text-white disabled:opacity-60 min-h-[40px]" style={btnPrimary}>
            {cargando ? 'Generando...' : 'Generar extracto'}
          </button>
        </form>
      </Tarjeta>

      {error && <Alerta msg={error} />}

      {ext && (
        <Tarjeta className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h2 className="font-display text-2xl" style={{ color: '#0c4a6e' }}>Extracto de cuenta</h2>
              <p className="text-xs" style={{ color: '#6b8fa3' }}>Período: {fecha(ext.desde)} a {fecha(ext.hasta)}</p>
            </div>
            <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl text-xs font-semibold min-h-[36px]" style={{ background: '#ecfeff', color: '#0891b2' }}>
              Imprimir
            </button>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs" style={{ color: '#6b8fa3' }}>Titular</dt><dd style={{ color: '#0c4a6e' }}>{ext.titular.nombre}</dd></div>
            <div><dt className="text-xs" style={{ color: '#6b8fa3' }}>Documento</dt><dd style={{ color: '#0c4a6e' }}>{ext.titular.documento}</dd></div>
            <div><dt className="text-xs" style={{ color: '#6b8fa3' }}>Producto</dt><dd style={{ color: '#0c4a6e' }}>{ext.cuenta.nombre} ({ext.cuenta.categoria})</dd></div>
            <div><dt className="text-xs" style={{ color: '#6b8fa3' }}>Número</dt><dd style={{ color: '#0c4a6e' }}>{ext.cuenta.numero}</dd></div>
          </dl>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { t: 'Saldo inicial', v: ext.saldo_inicial, c: '#0c4a6e' },
              { t: 'Total abonos', v: ext.total_abonos, c: '#0891b2' },
              { t: 'Total cargos', v: Math.abs(ext.total_cargos), c: '#f87171' },
              { t: 'Saldo final', v: ext.saldo_final, c: '#0c4a6e' },
            ].map((x) => (
              <div key={x.t} className="rounded-xl p-3" style={{ background: '#f0fdfe', border: '1px solid #cffafe' }}>
                <p className="text-xs" style={{ color: '#6b8fa3' }}>{x.t}</p>
                <p className="font-display text-xl" style={{ color: x.c }}>{moneda(x.v)}</p>
              </div>
            ))}
          </div>
          <TablaMovimientos items={ext.movimientos} cargando={false} />
        </Tarjeta>
      )}
    </div>
  )
}
