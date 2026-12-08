import { useEffect, useRef, useState } from 'react'
import { mensajeError } from '../../api/format'
import { consultarAsistente, estadoAsistente } from '../../api/servicios'
import { AvisoAmarillo, btnClass, btnStyle, inputClass, inputStyle } from './_ui'

type Mensaje = { rol: 'usuario' | 'asistente'; texto: string; aviso?: string; error?: boolean }

const SUGERENCIAS = ['¿Cuánto gasté este mes por categoría?', 'Explícame mi último cargo', '¿Cuál es mi saldo total?']

export default function Asistente() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const [disponible, setDisponible] = useState<boolean | null>(null)
  const fin = useRef<HTMLDivElement>(null)

  useEffect(() => {
    estadoAsistente()
      .then((r) => setDisponible(r.disponible))
      .catch(() => setDisponible(null))
  }, [])

  useEffect(() => {
    fin.current?.scrollIntoView?.({ behavior: 'smooth' })
  }, [mensajes, pensando])

  async function enviar(msg: string) {
    const m = msg.trim()
    if (!m || pensando) return
    const historial = mensajes
      .filter((x) => !x.error)
      .slice(-10)
      .map((x) => ({ rol: x.rol, texto: x.texto }))
    setMensajes((l) => [...l, { rol: 'usuario', texto: m }])
    setTexto('')
    setPensando(true)
    try {
      const r = await consultarAsistente(m, historial)
      setMensajes((l) => [...l, { rol: 'asistente', texto: r.respuesta, aviso: r.aviso }])
    } catch (e) {
      setMensajes((l) => [...l, { rol: 'asistente', texto: mensajeError(e, 'No se pudo consultar al asistente'), error: true }])
    } finally {
      setPensando(false)
    }
  }

  return (
    <div className="flex flex-col rounded-2xl overflow-hidden" style={{ background: '#fff', border: '1px solid #cffafe', minHeight: 'calc(100vh - 180px)' }}>
      <div className="px-4 py-3 border-b" style={{ borderColor: '#cffafe', background: '#f0fdfe' }}>
        <h2 className="font-semibold" style={{ color: '#0c4a6e' }}>Asistente financiero</h2>
        <p className="text-xs" style={{ color: '#6b8fa3' }}>Responde con sus datos autorizados. Solo lectura: no realiza operaciones.</p>
      </div>

      {disponible === false && (
        <div className="p-3">
          <AvisoAmarillo>El asistente no está configurado en el servidor (falta la clave de Gemini).</AvisoAmarillo>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3" aria-live="polite">
        {mensajes.length === 0 && (
          <div className="text-center py-8 space-y-3">
            <p className="text-sm" style={{ color: '#6b8fa3' }}>Pregúntele algo sobre sus cuentas y movimientos:</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {SUGERENCIAS.map((s) => (
                <button key={s} onClick={() => enviar(s)} disabled={pensando} className="text-xs px-3 py-2 rounded-full font-medium min-h-[32px]" style={{ background: '#ecfeff', color: '#0891b2', border: '1px solid #a5f3fc' }}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {mensajes.map((m, i) => (
          <div key={i} className={`flex ${m.rol === 'usuario' ? 'justify-end' : 'justify-start'}`}>
            <div
              role={m.error ? 'alert' : undefined}
              className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap"
              style={
                m.rol === 'usuario'
                  ? { background: 'linear-gradient(90deg,#0891b2,#06b6d4)', color: '#fff' }
                  : m.error
                    ? { background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }
                    : { background: '#f0fdfe', color: '#0c4a6e', border: '1px solid #cffafe' }
              }
            >
              {m.texto}
              {m.aviso && <p className="text-xs mt-2 pt-2 border-t" style={{ color: '#6b8fa3', borderColor: '#cffafe' }}>{m.aviso}</p>}
            </div>
          </div>
        ))}

        {pensando && (
          <div className="flex justify-start" role="status">
            <div className="rounded-2xl px-4 py-2.5 text-sm flex items-center gap-2" style={{ background: '#f0fdfe', color: '#6b8fa3', border: '1px solid #cffafe' }}>
              <span className="animate-spin border-2 rounded-full w-4 h-4" style={{ borderColor: '#a5f3fc', borderTopColor: '#0891b2' }} />
              Pensando…
            </div>
          </div>
        )}
        <div ref={fin} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); enviar(texto) }} className="flex gap-2 p-3 border-t" style={{ borderColor: '#cffafe' }}>
        <label htmlFor="msg" className="sr-only">Mensaje para el asistente</label>
        <input id="msg" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} placeholder="Escriba su pregunta..." className={inputClass} style={inputStyle} />
        <button type="submit" disabled={pensando || !texto.trim()} className={btnClass} style={btnStyle}>Enviar</button>
      </form>
    </div>
  )
}
