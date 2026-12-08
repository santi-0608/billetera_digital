import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { confirmarRecuperacion, login, rutaPorRol, solicitarRecuperacion } from '../api/auth'
import { ApiError } from '../api/client'

export default function Login() {
  const navigate = useNavigate()

  const [showSplash, setShowSplash] = useState(true)
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [recuperacionAbierta, setRecuperacionAbierta] = useState(false)
  const [pasoRecuperacion, setPasoRecuperacion] = useState<'solicitar' | 'confirmar'>('solicitar')
  const [correoRecuperacion, setCorreoRecuperacion] = useState('')
  const [codigoRecuperacion, setCodigoRecuperacion] = useState('')
  const [nuevaContrasena, setNuevaContrasena] = useState('')
  const [cargandoRecuperacion, setCargandoRecuperacion] = useState(false)
  const [errorRecuperacion, setErrorRecuperacion] = useState('')
  const [mensajeRecuperacion, setMensajeRecuperacion] = useState('')

  // Pantalla de bienvenida durante 2 segundos
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false)
    }, 2000)

    return () => clearTimeout(timer)
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const u = await login(usuario.trim(), password)
      navigate(rutaPorRol(u.rol))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión')
      setLoading(false)
    }
  }

  async function enviarCodigoRecuperacion() {
    setErrorRecuperacion('')
    setMensajeRecuperacion('')
    setCargandoRecuperacion(true)
    try {
      const resultado = await solicitarRecuperacion(correoRecuperacion.trim())
      setMensajeRecuperacion(resultado.mensaje)
      setPasoRecuperacion('confirmar')
    } catch (err) {
      setErrorRecuperacion(err instanceof ApiError ? err.message : 'No se pudo solicitar la recuperación')
    } finally {
      setCargandoRecuperacion(false)
    }
  }

  async function handleSolicitarRecuperacion(e: React.FormEvent) {
    e.preventDefault()
    await enviarCodigoRecuperacion()
  }

  async function handleConfirmarRecuperacion(e: React.FormEvent) {
    e.preventDefault()
    setErrorRecuperacion('')
    setMensajeRecuperacion('')
    setCargandoRecuperacion(true)
    try {
      const resultado = await confirmarRecuperacion({
        correo: correoRecuperacion.trim(),
        codigo: codigoRecuperacion,
        nueva_contrasena: nuevaContrasena,
      })
      setMensajeRecuperacion(resultado.mensaje)
      setPasoRecuperacion('solicitar')
      setCodigoRecuperacion('')
      setNuevaContrasena('')
    } catch (err) {
      setErrorRecuperacion(err instanceof ApiError ? err.message : 'No se pudo actualizar la contraseña')
    } finally {
      setCargandoRecuperacion(false)
    }
  }

  function cerrarRecuperacion() {
    setRecuperacionAbierta(false)
    setPasoRecuperacion('solicitar')
    setCodigoRecuperacion('')
    setNuevaContrasena('')
    setErrorRecuperacion('')
    setMensajeRecuperacion('')
  }

  // Pantalla de bienvenida
  if (showSplash) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center"
        style={{
          background:
            'linear-gradient(160deg, #0c4a6e 0%, #0891b2 60%, #06b6d4 100%)',
        }}
      >
        {/* Logo */}
        <div
          className="w-32 h-32 rounded-[2.5rem] flex items-center justify-center shadow-2xl"
          style={{
            background: 'rgba(255,255,255,0.18)',
            border: '2px solid rgba(255,255,255,0.35)',
          }}
        >
          <div
            className="w-20 h-20 rounded-full flex items-center justify-center"
            style={{
              background: '#ffffff',
            }}
          >
            <span
              className="font-bold text-5xl"
              style={{
                color: '#0891b2',
                letterSpacing: '-4px',
              }}
            >
              W
            </span>
          </div>
        </div>

        <h1 className="text-white text-4xl font-bold mt-8 tracking-tight">
          WalletApp
        </h1>

        <p className="text-white/70 text-sm mt-2">
          Tu billetera digital segura
        </p>

        <div className="mt-10">
          <div className="animate-spin rounded-full w-6 h-6 border-2 border-white/30 border-t-white" />
        </div>
      </div>
    )
  }

  return (
    <div
      className="min-h-screen flex"
      style={{
        background:
          'linear-gradient(135deg, #ecfeff 0%, #cffafe 50%, #a5f3fc 100%)',
      }}
    >
      {/* Panel izquierdo */}
      <div
        className="hidden lg:flex flex-col justify-between w-1/2 p-16"
        style={{
          background:
            'linear-gradient(160deg, #0c4a6e 0%, #0891b2 60%, #06b6d4 100%)',
        }}
      >
        <div>
          <div className="flex items-center gap-3 mb-16">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center"
              style={{
                background: 'rgba(255,255,255,0.2)',
              }}
            >
              <span className="text-white font-bold text-xl">W</span>
            </div>

            <span className="text-white font-bold text-2xl tracking-tight">
              WalletApp
            </span>
          </div>

          <h2 className="font-display text-5xl text-white leading-tight mb-6">
            Tu billetera
            <br />
            <span style={{ color: '#67e8f9' }}>digital</span> segura
          </h2>

          <p className="text-white/70 text-lg leading-relaxed max-w-sm">
            Gestiona tus finanzas, realiza transferencias y accede a todos tus
            productos desde un solo lugar.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div
            className="rounded-xl p-4"
            style={{ background: 'rgba(255,255,255,0.1)' }}
          >
            <p className="font-display text-2xl text-white">12,480</p>
            <p className="text-xs text-white/60 mt-1">Asociados</p>
          </div>

          <div
            className="rounded-xl p-4"
            style={{ background: 'rgba(255,255,255,0.1)' }}
          >
            <p className="font-display text-2xl text-white">3,200+</p>
            <p className="text-xs text-white/60 mt-1">Operaciones/día</p>
          </div>

          <div
            className="rounded-xl p-4"
            style={{ background: 'rgba(255,255,255,0.1)' }}
          >
            <p className="font-display text-2xl text-white">99.9%</p>
            <p className="text-xs text-white/60 mt-1">Disponibilidad</p>
          </div>
        </div>
      </div>

      {/* Login */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <h1
                className="font-display text-3xl mb-1"
                style={{ color: '#0c4a6e' }}
              >
                Bienvenido
              </h1>

              <p className="text-sm" style={{ color: '#6b8fa3' }}>
                Ingresa tu usuario y contraseña para continuar
              </p>
            </div>

            {/* Usuario */}
            <div>
              <label
                htmlFor="usuario"
                className="block text-sm font-medium mb-1.5"
                style={{ color: '#0c4a6e' }}
              >
                Usuario
              </label>

              <input
                id="usuario"
                type="text"
                required
                autoComplete="username"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="su.usuario"
                className="w-full px-4 py-3 rounded-xl outline-none text-sm transition-all focus:border-cyan-400"
                style={{
                  border: '2px solid #cffafe',
                  background: '#fff',
                  color: '#0c4a6e',
                }}
              />
            </div>

            {/* Contraseña */}
            <div>
              <label
                className="block text-sm font-medium mb-1.5"
                style={{ color: '#0c4a6e' }}
              >
                Contraseña
              </label>

              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-xl outline-none text-sm transition-all focus:border-cyan-400"
                style={{
                  border: '2px solid #cffafe',
                  background: '#fff',
                  color: '#0c4a6e',
                }}
              />
            </div>

            {/* Recuperar contraseña */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  if (recuperacionAbierta) cerrarRecuperacion()
                  else {
                    setRecuperacionAbierta(true)
                    setErrorRecuperacion('')
                    setMensajeRecuperacion('')
                  }
                }}
                className="text-sm font-medium"
                style={{ color: '#0891b2' }}
              >
                {recuperacionAbierta ? 'Cancelar recuperación' : '¿Olvidaste tu contraseña?'}
              </button>
            </div>

            {error && (
              <p
                role="alert"
                className="text-sm rounded-xl px-4 py-3"
                style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}
              >
                {error}
              </p>
            )}

            {/* Continuar */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl font-semibold text-white transition-all hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2"
              style={{
                background:
                  'linear-gradient(90deg, #0891b2, #06b6d4)',
              }}
            >
              {loading && (
                <span className="animate-spin border-2 border-white border-t-transparent rounded-full w-4 h-4" />
              )}

              {loading ? 'Cargando...' : 'Continuar'}
            </button>
          </form>

          {recuperacionAbierta && (
            <form
              onSubmit={pasoRecuperacion === 'solicitar' ? handleSolicitarRecuperacion : handleConfirmarRecuperacion}
              className="mt-5 space-y-4 rounded-xl p-5"
              style={{ background: '#fff', border: '1px solid #cffafe' }}
            >
              <div>
                <h2 className="font-semibold" style={{ color: '#0c4a6e' }}>Recuperar contraseña</h2>
                <p className="text-xs mt-1" style={{ color: '#6b8fa3' }}>
                  {pasoRecuperacion === 'solicitar'
                    ? 'Te enviaremos un código de un solo uso al correo registrado.'
                    : 'Ingresa el código recibido y define una contraseña nueva. El código vence en 10 minutos.'}
                </p>
              </div>
              <div>
                <label htmlFor="correo-recuperacion" className="block text-sm font-medium mb-1.5" style={{ color: '#0c4a6e' }}>
                  Correo electrónico
                </label>
                <input
                  id="correo-recuperacion"
                  type="email"
                  autoComplete="email"
                  required
                  value={correoRecuperacion}
                  onChange={(e) => setCorreoRecuperacion(e.target.value)}
                  disabled={pasoRecuperacion === 'confirmar'}
                  className="w-full px-4 py-3 rounded-xl outline-none text-sm"
                  style={{ border: '2px solid #cffafe', background: '#fff', color: '#0c4a6e' }}
                />
              </div>
              {pasoRecuperacion === 'confirmar' && (
                <>
                  <div>
                    <label htmlFor="codigo-recuperacion" className="block text-sm font-medium mb-1.5" style={{ color: '#0c4a6e' }}>
                      Código de 6 dígitos
                    </label>
                    <input
                      id="codigo-recuperacion"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={codigoRecuperacion}
                      onChange={(e) => setCodigoRecuperacion(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl outline-none text-sm"
                      style={{ border: '2px solid #cffafe', background: '#fff', color: '#0c4a6e' }}
                    />
                  </div>
                  <div>
                    <label htmlFor="nueva-contrasena" className="block text-sm font-medium mb-1.5" style={{ color: '#0c4a6e' }}>
                      Nueva contraseña
                    </label>
                    <input
                      id="nueva-contrasena"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={128}
                      required
                      value={nuevaContrasena}
                      onChange={(e) => setNuevaContrasena(e.target.value)}
                      placeholder="Mínimo 8 caracteres, con letras y números"
                      className="w-full px-4 py-3 rounded-xl outline-none text-sm"
                      style={{ border: '2px solid #cffafe', background: '#fff', color: '#0c4a6e' }}
                    />
                  </div>
                </>
              )}
              {errorRecuperacion && (
                <p role="alert" className="text-sm rounded-xl px-4 py-3" style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}>
                  {errorRecuperacion}
                </p>
              )}
              {mensajeRecuperacion && (
                <p role="status" className="text-sm rounded-xl px-4 py-3" style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                  {mensajeRecuperacion}
                </p>
              )}
              <button
                type="submit"
                disabled={cargandoRecuperacion}
                className="w-full py-3 rounded-xl font-semibold text-white disabled:opacity-60"
                style={{ background: 'linear-gradient(90deg, #0891b2, #06b6d4)' }}
              >
                {cargandoRecuperacion
                  ? 'Procesando...'
                  : pasoRecuperacion === 'solicitar' ? 'Enviar código' : 'Cambiar contraseña'}
              </button>
              {pasoRecuperacion === 'confirmar' && (
                <button
                  type="button"
                  disabled={cargandoRecuperacion}
                  onClick={enviarCodigoRecuperacion}
                  className="w-full text-sm font-medium disabled:opacity-60"
                  style={{ color: '#0891b2' }}
                >
                  Reenviar código
                </button>
              )}
            </form>
          )}

          <p className="text-sm text-center mt-6" style={{ color: '#6b8fa3' }}>
            ¿Aún no tiene cuenta?{' '}
            <Link to="/registro" className="font-semibold" style={{ color: '#0891b2' }}>
              Crear cuenta
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

