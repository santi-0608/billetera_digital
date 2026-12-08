import { useState } from 'react'
import { Link } from 'react-router'
import { registrar } from '../api/auth'
import { ApiError } from '../api/client'

const inputStyle = { border: '2px solid #cffafe', background: '#fff', color: '#0c4a6e' }
const inputClass = 'w-full px-4 py-3 rounded-xl outline-none text-sm transition-all focus:border-cyan-400'

export default function Registro() {
  const [f, setF] = useState({
    nombres: '', apellidos: '', documento: '', correo: '', usuario: '', password: '', confirmar: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [creado, setCreado] = useState(false)

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.value })

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (f.password !== f.confirmar) {
      setError('Las contraseñas no coinciden')
      return
    }
    setLoading(true)
    try {
      const { confirmar: _c, ...datos } = f
      await registrar({ ...datos, nombres: datos.nombres.trim(), apellidos: datos.apellidos.trim() })
      setCreado(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear la cuenta')
    } finally {
      setLoading(false)
    }
  }

  const campos: { k: keyof typeof f; label: string; type?: string; ph?: string; auto?: string }[] = [
    { k: 'nombres', label: 'Nombres', auto: 'given-name' },
    { k: 'apellidos', label: 'Apellidos', auto: 'family-name' },
    { k: 'documento', label: 'Documento de identidad', ph: 'Solo letras y números' },
    { k: 'correo', label: 'Correo electrónico', type: 'email', ph: 'nombre@correo.com', auto: 'email' },
    { k: 'usuario', label: 'Usuario', ph: '4 a 30 caracteres: letras, números, . o _', auto: 'username' },
    { k: 'password', label: 'Contraseña', type: 'password', ph: 'Mínimo 8, con letra y número', auto: 'new-password' },
    { k: 'confirmar', label: 'Confirmar contraseña', type: 'password', auto: 'new-password' },
  ]

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6"
      style={{ background: 'linear-gradient(135deg, #ecfeff 0%, #cffafe 50%, #a5f3fc 100%)' }}
    >
      <div className="w-full max-w-md rounded-2xl p-8" style={{ background: '#fff', border: '1px solid #cffafe' }}>
        {creado ? (
          <div className="text-center space-y-4">
            <div className="text-4xl">✅</div>
            <h1 className="font-display text-2xl" style={{ color: '#0c4a6e' }}>Cuenta creada</h1>
            <p className="text-sm" style={{ color: '#6b8fa3' }}>
              Ya puede iniciar sesión. Su afiliación queda <strong>pendiente</strong> hasta que un funcionario
              de la cooperativa la apruebe.
            </p>
            <Link
              to="/"
              className="block w-full py-3.5 rounded-xl font-semibold text-white"
              style={{ background: 'linear-gradient(90deg, #0891b2, #06b6d4)' }}
            >
              Ir a iniciar sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={enviar} className="space-y-4">
            <div>
              <h1 className="font-display text-3xl mb-1" style={{ color: '#0c4a6e' }}>Crear cuenta</h1>
              <p className="text-sm" style={{ color: '#6b8fa3' }}>Complete sus datos para registrarse</p>
            </div>

            {campos.map((c) => (
              <div key={c.k}>
                <label htmlFor={c.k} className="block text-sm font-medium mb-1.5" style={{ color: '#0c4a6e' }}>
                  {c.label}
                </label>
                <input
                  id={c.k}
                  type={c.type ?? 'text'}
                  required
                  autoComplete={c.auto}
                  placeholder={c.ph}
                  value={f[c.k]}
                  onChange={set(c.k)}
                  className={inputClass}
                  style={inputStyle}
                />
              </div>
            ))}

            {error && (
              <p
                role="alert"
                className="text-sm rounded-xl px-4 py-3"
                style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca' }}
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl font-semibold text-white transition-all hover:opacity-90 disabled:opacity-60"
              style={{ background: 'linear-gradient(90deg, #0891b2, #06b6d4)' }}
            >
              {loading ? 'Creando cuenta...' : 'Crear cuenta'}
            </button>

            <p className="text-sm text-center" style={{ color: '#6b8fa3' }}>
              ¿Ya tiene cuenta?{' '}
              <Link to="/" className="font-semibold" style={{ color: '#0891b2' }}>
                Iniciar sesión
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  )
}
