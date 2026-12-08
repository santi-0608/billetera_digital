import { useCallback, useEffect, useState } from 'react'
import { crearTipoProducto, editarTipoProducto, listarTiposProducto } from '../../api/servicios'
import type { TipoProducto } from '../../api/tipos'
import { mensajeError } from '../../api/format'
import { Alerta, Aviso, Badge, Cargando, Tarjeta, Vacio, btnPrimary, inputCls, inputStyle, labelCls, labelStyle } from '../../components/ui-gestion'

export default function CatalogoProductos() {
  const [tipos, setTipos] = useState<TipoProducto[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const [nombre, setNombre] = useState('')
  const [categoria, setCategoria] = useState<'cuenta' | 'bolsillo'>('cuenta')
  const [descripcion, setDescripcion] = useState('')
  const [creando, setCreando] = useState(false)

  const [editId, setEditId] = useState<number | null>(null)
  const [eNombre, setENombre] = useState('')
  const [eDesc, setEDesc] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      setTipos(await listarTiposProducto(true))
    } catch (e) {
      setError(mensajeError(e, 'No se pudo cargar el catálogo'))
    } finally {
      setCargando(false)
    }
  }, [])
  useEffect(() => {
    cargar()
  }, [cargar])

  async function crear(e: React.FormEvent) {
    e.preventDefault()
    setCreando(true); setError(''); setAviso('')
    try {
      await crearTipoProducto({ nombre: nombre.trim(), categoria, descripcion: descripcion.trim() || undefined })
      setNombre(''); setDescripcion('')
      setAviso('Tipo de producto creado')
      await cargar()
    } catch (err) {
      setError(mensajeError(err, 'No se pudo crear el tipo de producto'))
    } finally {
      setCreando(false)
    }
  }

  async function alternar(t: TipoProducto) {
    setError(''); setAviso('')
    try {
      await editarTipoProducto(t.id, { activo: !t.activo })
      await cargar()
    } catch (err) {
      setError(mensajeError(err, 'No se pudo cambiar el estado'))
    }
  }

  async function guardarEdicion(t: TipoProducto) {
    setError(''); setAviso('')
    try {
      await editarTipoProducto(t.id, { nombre: eNombre.trim(), descripcion: eDesc.trim() })
      setEditId(null)
      setAviso('Cambios guardados')
      await cargar()
    } catch (err) {
      setError(mensajeError(err, 'No se pudieron guardar los cambios'))
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Tarjeta className="lg:col-span-2 overflow-hidden self-start">
        <div className="px-5 py-4 border-b" style={{ borderColor: '#f0fdfe' }}>
          <h2 className="font-semibold text-sm" style={{ color: '#0c4a6e' }}>Tipos de producto</h2>
          <p className="text-xs" style={{ color: '#6b8fa3' }}>Los tipos activos son los que los asociados pueden elegir al crear una cuenta o bolsillo.</p>
        </div>
        {error && <div className="p-4"><Alerta msg={error} onRetry={cargar} /></div>}
        {aviso && <div className="p-4"><Aviso msg={aviso} /></div>}
        {cargando ? <Cargando /> : tipos.length === 0 ? <Vacio texto="Aún no hay tipos de producto." /> : (
          <ul>
            {tipos.map((t) => (
              <li key={t.id} className="px-5 py-4" style={{ borderBottom: '1px solid #f0fdfe' }}>
                {editId === t.id ? (
                  <div className="space-y-2">
                    <div>
                      <label htmlFor={`en-${t.id}`} className={labelCls} style={labelStyle}>Nombre</label>
                      <input id={`en-${t.id}`} value={eNombre} onChange={(e) => setENombre(e.target.value)} className={inputCls} style={inputStyle} />
                    </div>
                    <div>
                      <label htmlFor={`ed-${t.id}`} className={labelCls} style={labelStyle}>Descripción</label>
                      <input id={`ed-${t.id}`} value={eDesc} onChange={(e) => setEDesc(e.target.value)} className={inputCls} style={inputStyle} />
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => guardarEdicion(t)} disabled={!eNombre.trim()} className="px-4 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-50 min-h-[36px]" style={btnPrimary}>Guardar</button>
                      <button type="button" onClick={() => setEditId(null)} className="px-4 py-2 rounded-xl text-xs font-semibold min-h-[36px]" style={{ background: '#ecfeff', color: '#0891b2' }}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex-1 min-w-[180px]">
                      <p className="text-sm font-medium" style={{ color: '#0c4a6e' }}>{t.nombre}</p>
                      <p className="text-xs" style={{ color: '#6b8fa3' }}>{t.descripcion || 'Sin descripción'}</p>
                    </div>
                    <Badge texto={t.categoria === 'cuenta' ? 'Cuenta' : 'Bolsillo'} color="#0891b2" />
                    <Badge texto={t.activo ? 'Activo' : 'Inactivo'} color={t.activo ? '#10b981' : '#6b8fa3'} />
                    <button type="button" onClick={() => { setEditId(t.id); setENombre(t.nombre); setEDesc(t.descripcion ?? '') }} className="px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[32px]" style={{ background: '#ecfeff', color: '#0891b2' }}>Editar</button>
                    <button type="button" onClick={() => alternar(t)} className="px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[32px]" style={{ background: t.activo ? '#fef2f2' : '#ecfdf5', color: t.activo ? '#b91c1c' : '#047857' }}>
                      {t.activo ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta className="p-5 self-start">
        <form onSubmit={crear} className="space-y-4">
          <h2 className="font-semibold text-sm" style={{ color: '#0c4a6e' }}>Nuevo tipo de producto</h2>
          <div>
            <label htmlFor="c-nombre" className={labelCls} style={labelStyle}>Nombre</label>
            <input id="c-nombre" required maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} className={inputCls} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="c-cat" className={labelCls} style={labelStyle}>Categoría</label>
            <select id="c-cat" value={categoria} onChange={(e) => setCategoria(e.target.value as 'cuenta' | 'bolsillo')} className={inputCls} style={inputStyle}>
              <option value="cuenta">Cuenta</option>
              <option value="bolsillo">Bolsillo virtual</option>
            </select>
          </div>
          <div>
            <label htmlFor="c-desc" className={labelCls} style={labelStyle}>Descripción (opcional)</label>
            <textarea id="c-desc" rows={3} maxLength={200} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className={inputCls} style={inputStyle} />
          </div>
          <button type="submit" disabled={creando || !nombre.trim()} className="w-full py-2.5 rounded-xl font-semibold text-white disabled:opacity-50 min-h-[40px]" style={btnPrimary}>
            {creando ? 'Creando...' : 'Crear tipo'}
          </button>
        </form>
      </Tarjeta>
    </div>
  )
}
