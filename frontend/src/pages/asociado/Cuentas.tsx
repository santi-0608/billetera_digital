import { useState } from 'react'
import { moneda, fecha, mensajeError } from '../../api/format'
import { crearCuenta, listarCuentas, listarTiposProducto, obtenerPerfil } from '../../api/servicios'
import {
  AvisoAmarillo, BadgeCuenta, Cargando, ErrorCaja, Exito, Tarjeta, Vacio, btnClass, btnStyle,
  inputClass, inputStyle, labelClass, labelStyle, useAsync,
} from './_ui'

export default function Cuentas() {
  const { data, cargando, error, recargar } = useAsync(async () => {
    const [perfil, cuentas, tipos] = await Promise.all([obtenerPerfil(), listarCuentas(), listarTiposProducto()])
    return { perfil, cuentas, tipos }
  })
  const [tipoId, setTipoId] = useState('')
  const [nombre, setNombre] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  if (cargando) return <Cargando />
  if (error || !data) return <ErrorCaja mensaje={error || 'Sin datos'} onReintentar={recargar} />

  const { perfil, cuentas, tipos } = data
  const afiliado = perfil.usuario.afiliacion === 'afiliado'

  async function crear(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    setOk('')
    setEnviando(true)
    try {
      const c = await crearCuenta({ tipo_producto_id: Number(tipoId), nombre: nombre.trim() })
      setOk(`Se creó "${c.nombre}" (${c.numero}).`)
      setNombre('')
      setTipoId('')
      await recargar()
    } catch (e2) {
      setErr(mensajeError(e2, 'No se pudo crear el producto'))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="space-y-5">
      <Tarjeta>
        <h2 className="font-semibold text-lg mb-3" style={{ color: '#0c4a6e' }}>Mis cuentas y bolsillos</h2>
        {cuentas.length === 0 ? (
          <Vacio texto="Aún no tiene cuentas ni bolsillos virtuales." />
        ) : (
          <div className="space-y-2">
            {cuentas.map((c) => (
              <div key={c.id} className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: '#f0fdfe', border: '1px solid #cffafe' }}>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate" style={{ color: '#0c4a6e' }}>{c.nombre}</p>
                  <p className="text-xs truncate" style={{ color: '#6b8fa3' }}>
                    {c.categoria === 'cuenta' ? 'Cuenta' : 'Bolsillo'} · {c.tipo_producto} · N.º {c.numero} · creada {fecha(c.creado_en)}
                  </p>
                </div>
                <BadgeCuenta estado={c.estado} />
                <p className="text-base font-semibold shrink-0" style={{ color: '#0c4a6e' }}>{moneda(c.saldo)}</p>
              </div>
            ))}
          </div>
        )}
      </Tarjeta>

      <Tarjeta>
        <h2 className="font-semibold text-lg mb-3" style={{ color: '#0c4a6e' }}>Crear cuenta o bolsillo</h2>
        {!afiliado && (
          <div className="mb-4">
            <AvisoAmarillo>Su afiliación está pendiente: un funcionario debe aprobarla para que pueda crear productos.</AvisoAmarillo>
          </div>
        )}
        <form onSubmit={crear} className="space-y-4">
          <div>
            <label htmlFor="tipo" className={labelClass} style={labelStyle}>Tipo de producto</label>
            <select id="tipo" required disabled={!afiliado} value={tipoId} onChange={(e) => setTipoId(e.target.value)} className={inputClass} style={inputStyle}>
              <option value="">Seleccionar...</option>
              {tipos.map((t) => (
                <option key={t.id} value={t.id}>{t.nombre} ({t.categoria === 'cuenta' ? 'cuenta' : 'bolsillo'})</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="nombre" className={labelClass} style={labelStyle}>Nombre</label>
            <input id="nombre" required disabled={!afiliado} maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Ahorro viaje" className={inputClass} style={inputStyle} />
          </div>
          <ErrorCaja mensaje={err} />
          <Exito mensaje={ok} />
          <button type="submit" disabled={!afiliado || enviando || !tipoId || !nombre.trim()} className={btnClass} style={btnStyle}>
            {enviando ? 'Creando...' : 'Crear'}
          </button>
        </form>
      </Tarjeta>
    </div>
  )
}
