import { useState } from 'react'
import { moneda, fechaHora, mensajeError } from '../../api/format'
import { ejecutarTransferencia, listarCuentas, validarTransferencia, type TransferenciaIn } from '../../api/servicios'
import type { Transferencia as TransferenciaT, ValidacionTransferencia } from '../../api/tipos'
import {
  Cargando, ErrorCaja, Tarjeta, btnClass, btnStyle, inputClass, inputStyle, labelClass, labelStyle, useAsync,
} from './_ui'

type Paso = 'form' | 'confirmar' | 'resultado'

export default function Transferencia() {
  const { data: cuentas, cargando, error, recargar } = useAsync(listarCuentas)
  const [paso, setPaso] = useState<Paso>('form')
  const [origenId, setOrigenId] = useState('')
  const [destino, setDestino] = useState('')
  const [monto, setMonto] = useState('')
  const [concepto, setConcepto] = useState('')
  const [validacion, setValidacion] = useState<ValidacionTransferencia | null>(null)
  const [resultado, setResultado] = useState<TransferenciaT | null>(null)
  const [trabajando, setTrabajando] = useState(false)
  const [err, setErr] = useState('')

  if (cargando) return <Cargando />
  if (error || !cuentas) return <ErrorCaja mensaje={error || 'Sin datos'} onReintentar={recargar} />

  const activas = cuentas.filter((c) => c.estado === 'activa')

  function datos(): TransferenciaIn {
    return {
      cuenta_origen_id: Number(origenId),
      numero_destino: destino.trim(),
      monto: Number(monto),
      concepto: concepto.trim() || undefined,
    }
  }

  async function validar(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    setTrabajando(true)
    try {
      setValidacion(await validarTransferencia(datos()))
      setPaso('confirmar')
    } catch (e2) {
      setErr(mensajeError(e2, 'No se pudo validar la transferencia'))
    } finally {
      setTrabajando(false)
    }
  }

  async function confirmar() {
    setErr('')
    setTrabajando(true)
    try {
      setResultado(await ejecutarTransferencia(datos()))
      setPaso('resultado')
    } catch (e2) {
      setErr(mensajeError(e2, 'No se pudo ejecutar la transferencia'))
    } finally {
      setTrabajando(false)
    }
  }

  function nueva() {
    setPaso('form')
    setOrigenId('')
    setDestino('')
    setMonto('')
    setConcepto('')
    setValidacion(null)
    setResultado(null)
    setErr('')
    recargar()
  }

  if (paso === 'resultado' && resultado) {
    const ok = resultado.estado === 'exitosa'
    return (
      <Tarjeta className="text-center space-y-4 !p-8">
        <div className="w-16 h-16 rounded-full flex items-center justify-center text-2xl mx-auto" style={{ background: ok ? '#ecfeff' : '#fef2f2', color: ok ? '#0891b2' : '#b91c1c' }}>
          {ok ? '✓' : '✕'}
        </div>
        <h2 className="font-display text-2xl" style={{ color: ok ? '#0891b2' : '#b91c1c' }}>
          {ok ? 'Transferencia exitosa' : 'Transferencia rechazada'}
        </h2>
        {!ok && (
          <p role="alert" className="text-sm" style={{ color: '#b91c1c' }}>{resultado.motivo ?? 'La transferencia no pudo realizarse.'}</p>
        )}
        <dl className="text-sm text-left rounded-xl p-4 space-y-2 max-w-sm mx-auto" style={{ background: '#f0fdfe', border: '1px solid #cffafe', color: '#0c4a6e' }}>
          <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Comprobante</dt><dd className="font-semibold">N.º {resultado.id}</dd></div>
          <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Monto</dt><dd className="font-semibold">{moneda(resultado.monto)}</dd></div>
          <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Desde</dt><dd>{resultado.origen_numero}</dd></div>
          <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Hacia</dt><dd>{resultado.destino_titular} · {resultado.destino_numero}</dd></div>
          {resultado.concepto && <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Concepto</dt><dd>{resultado.concepto}</dd></div>}
          <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Fecha</dt><dd>{fechaHora(resultado.fecha)}</dd></div>
        </dl>
        <button onClick={nueva} className={btnClass} style={btnStyle}>Nueva transferencia</button>
      </Tarjeta>
    )
  }

  if (paso === 'confirmar' && validacion) {
    return (
      <Tarjeta className="space-y-5">
        <h2 className="font-semibold text-lg" style={{ color: '#0c4a6e' }}>Confirme la transferencia</h2>
        <dl className="text-sm rounded-xl p-4 space-y-2" style={{ background: '#f0fdfe', border: '1px solid #cffafe', color: '#0c4a6e' }}>
          <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Cuenta origen</dt><dd>{validacion.origen ? `${validacion.origen.nombre} · ${validacion.origen.numero}` : '—'}</dd></div>
          {validacion.origen && <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Saldo disponible</dt><dd>{moneda(validacion.origen.saldo)}</dd></div>}
          <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Destino</dt><dd>{validacion.destino ? `${validacion.destino.titular} · ${destino.trim()}` : destino.trim()}</dd></div>
          <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Monto</dt><dd className="font-semibold text-base">{moneda(validacion.monto)}</dd></div>
          {concepto.trim() && <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Concepto</dt><dd>{concepto.trim()}</dd></div>}
          <div className="flex justify-between gap-3"><dt style={{ color: '#6b8fa3' }}>Límite por operación</dt><dd>{moneda(validacion.limite_por_operacion)}</dd></div>
        </dl>

        {!validacion.valida && (
          <p role="alert" className="text-sm rounded-xl px-4 py-3" style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}>
            No se puede realizar: {validacion.motivo ?? 'la transferencia no es válida.'}
          </p>
        )}
        <ErrorCaja mensaje={err} />

        <div className="flex gap-3 flex-wrap">
          <button onClick={() => { setPaso('form'); setErr('') }} className="px-5 py-2.5 rounded-xl font-semibold min-h-[40px]" style={{ background: '#ecfeff', color: '#0891b2' }}>
            Volver y corregir
          </button>
          {validacion.valida && (
            <button onClick={confirmar} disabled={trabajando} className={btnClass} style={btnStyle}>
              {trabajando ? 'Procesando...' : 'Confirmar transferencia'}
            </button>
          )}
        </div>
      </Tarjeta>
    )
  }

  return (
    <Tarjeta>
      <form onSubmit={validar} className="space-y-4">
        <h2 className="font-semibold text-lg" style={{ color: '#0c4a6e' }}>Transferir a otro asociado</h2>
        {activas.length === 0 && (
          <p role="status" className="text-sm" style={{ color: '#92400e' }}>
            No tiene cuentas activas desde las cuales transferir. Cree una en «Mis cuentas» o espere la aprobación de su afiliación.
          </p>
        )}
        <div>
          <label htmlFor="origen" className={labelClass} style={labelStyle}>Cuenta origen</label>
          <select id="origen" required value={origenId} onChange={(e) => setOrigenId(e.target.value)} className={inputClass} style={inputStyle}>
            <option value="">Seleccionar...</option>
            {activas.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre} · {c.numero} · {moneda(c.saldo)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="destino" className={labelClass} style={labelStyle}>Número de cuenta destino</label>
          <input id="destino" required value={destino} onChange={(e) => setDestino(e.target.value)} placeholder="Número de la cuenta del otro asociado" className={inputClass} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="monto" className={labelClass} style={labelStyle}>Monto (COP)</label>
          <input id="monto" required type="number" min="1" step="1" inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value)} placeholder="0" className={inputClass} style={inputStyle} />
        </div>
        <div>
          <label htmlFor="concepto" className={labelClass} style={labelStyle}>Concepto (opcional)</label>
          <input id="concepto" maxLength={120} value={concepto} onChange={(e) => setConcepto(e.target.value)} className={inputClass} style={inputStyle} />
        </div>
        <ErrorCaja mensaje={err} />
        <button type="submit" disabled={trabajando || activas.length === 0} className={`${btnClass} w-full`} style={btnStyle}>
          {trabajando ? 'Validando...' : 'Continuar'}
        </button>
      </form>
    </Tarjeta>
  )
}
