import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { fecha, mensajeError } from '../../api/format'
import { actualizarContacto, obtenerPerfil } from '../../api/servicios'
import {
  Cargando, ErrorCaja, Exito, Tarjeta, btnClass, btnStyle, inputClass, inputStyle, labelClass, labelStyle, useAsync,
} from './_ui'

export default function Perfil() {
  const { data: perfil, setData, cargando, error, recargar } = useAsync(obtenerPerfil)
  const [telefono, setTelefono] = useState('')
  const [correo, setCorreo] = useState('')
  const [direccion, setDireccion] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    if (perfil) {
      setTelefono(perfil.datos.telefono ?? '')
      setCorreo(perfil.usuario.correo)
      setDireccion(perfil.datos.direccion ?? '')
    }
  }, [perfil])

  if (cargando) return <Cargando />
  if (error || !perfil) return <ErrorCaja mensaje={error || 'Sin datos'} onReintentar={recargar} />

  const u = perfil.usuario

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    setOk('')
    setGuardando(true)
    try {
      const nuevo = await actualizarContacto({ telefono: telefono.trim(), correo: correo.trim(), direccion: direccion.trim() })
      setData(nuevo)
      setOk('Datos de contacto actualizados')
    } catch (e2) {
      setErr(mensajeError(e2, 'No se pudieron guardar los cambios'))
    } finally {
      setGuardando(false)
    }
  }

  const fila = (t: string, v: string) => (
    <div>
      <dt className="text-xs" style={{ color: '#6b8fa3' }}>{t}</dt>
      <dd className="text-sm font-medium" style={{ color: '#0c4a6e' }}>{v}</dd>
    </div>
  )

  return (
    <div className="space-y-5">
      <Tarjeta>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold text-white" style={{ background: 'linear-gradient(135deg,#0891b2,#06b6d4)' }}>
            {`${u.nombres[0] ?? ''}${u.apellidos[0] ?? ''}`.toUpperCase()}
          </div>
          <div>
            <h2 className="font-semibold text-lg" style={{ color: '#0c4a6e' }}>{u.nombres} {u.apellidos}</h2>
            <p className="text-xs" style={{ color: '#6b8fa3' }}>
              Usuario {u.usuario} · Afiliación {u.afiliacion === 'afiliado' ? `aprobada el ${fecha(perfil.datos.fecha_afiliacion)}` : 'pendiente'}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {fila('Nombres', u.nombres)}
          {fila('Apellidos', u.apellidos)}
          {fila('Documento de identidad', u.documento)}
          {fila('Fecha de nacimiento', perfil.datos.fecha_nacimiento ? fecha(perfil.datos.fecha_nacimiento + 'T12:00:00') : '—')}
        </dl>

        <h3 className="text-xs font-semibold uppercase tracking-widest mt-5 mb-2" style={{ color: '#6b8fa3' }}>Beneficiarios</h3>
        {perfil.beneficiarios.length === 0 ? (
          <p className="text-sm" style={{ color: '#6b8fa3' }}>Sin beneficiarios registrados.</p>
        ) : (
          <ul className="space-y-1">
            {perfil.beneficiarios.map((b, i) => (
              <li key={b.id ?? i} className="text-sm" style={{ color: '#0c4a6e' }}>
                {b.nombre} · {b.parentesco} · {b.porcentaje}%
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs mt-4 rounded-xl px-3 py-2" style={{ background: '#f0fdfe', color: '#6b8fa3' }}>
          Para cambiar estos datos radique una solicitud de actualización de datos.{' '}
          <Link to="/asociado/solicitudes" className="font-semibold underline" style={{ color: '#0891b2' }}>Ir a solicitudes</Link>
        </p>
      </Tarjeta>

      <Tarjeta>
        <form onSubmit={guardar} className="space-y-4">
          <h2 className="font-semibold text-lg" style={{ color: '#0c4a6e' }}>Datos de contacto</h2>
          <div>
            <label htmlFor="telefono" className={labelClass} style={labelStyle}>Teléfono</label>
            <input id="telefono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} className={inputClass} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="correo" className={labelClass} style={labelStyle}>Correo electrónico</label>
            <input id="correo" type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} className={inputClass} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="direccion" className={labelClass} style={labelStyle}>Dirección</label>
            <input id="direccion" value={direccion} onChange={(e) => setDireccion(e.target.value)} className={inputClass} style={inputStyle} />
          </div>
          <ErrorCaja mensaje={err} />
          <Exito mensaje={ok} />
          <button type="submit" disabled={guardando} className={btnClass} style={btnStyle}>
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </form>
      </Tarjeta>
    </div>
  )
}
