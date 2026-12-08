import { Outlet, NavLink, useLocation, useNavigate } from 'react-router'
import { useState, useEffect } from 'react'
import { getSesion } from '../api/client'
import { iniciarKeepAlive, logout } from '../api/auth'

const funcionarioNav = [
  { to: '/funcionario', label: 'Indicadores', icon: '📊', end: true },
  { to: '/funcionario/asociados', label: 'Asociados', icon: '👤' },
  { to: '/funcionario/solicitudes', label: 'Gestión de Solicitudes', icon: '📋' },
  { to: '/funcionario/movimiento', label: 'Registrar Movimiento', icon: '💸' },
]

const adminNav = [
  { to: '/admin', label: 'Usuarios y Roles', icon: '👥', end: true },
  { to: '/admin/catalogo', label: 'Catálogo de Productos', icon: '🗂️' },
  { to: '/admin/parametrizacion', label: 'Parametrización', icon: '⚙️' },
  { to: '/admin/auditoria', label: 'Auditoría', icon: '🔍' },
]

const asociadoNav = [
  { to: '/asociado', label: 'Inicio', icon: '🏠', end: true },
  { to: '/asociado/cuentas', label: 'Mis cuentas', icon: '🏦' },
  { to: '/asociado/transferencia', label: 'Transferir', icon: '💸' },
  { to: '/asociado/historial', label: 'Historial', icon: '🧾' },
  { to: '/asociado/extracto', label: 'Extracto', icon: '📄' },
  { to: '/asociado/solicitudes', label: 'Solicitudes', icon: '📋' },
  { to: '/asociado/notificaciones', label: 'Notificaciones', icon: '🔔' },
  { to: '/asociado/perfil', label: 'Mi perfil', icon: '👤' },
  { to: '/asociado/asistente', label: 'Asistente IA', icon: '🤖' },
]

export default function WebLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const isFuncionario = location.pathname.startsWith('/funcionario')
  const isAsociado = location.pathname.startsWith('/asociado')
  const navItems = isAsociado ? asociadoNav : isFuncionario ? funcionarioNav : adminNav
  const role = isAsociado ? 'Asociado' : isFuncionario ? 'Funcionario' : 'Administrador'
  const sesion = getSesion()
  const initials = sesion
    ? `${sesion.usuario.nombres[0] ?? ''}${sesion.usuario.apellidos[0] ?? ''}`.toUpperCase()
    : '?'
  const nombreCompleto = sesion ? `${sesion.usuario.nombres} ${sesion.usuario.apellidos}` : ''

  async function cerrarSesion() {
    await logout()
    navigate('/')
  }

  // RF-05: renueva el token mientras haya actividad
  useEffect(() => iniciarKeepAlive(), [])

  // En escritorio el sidebar inicia expandido y empuja el contenido (estático).
  // En pantallas angostas (<768px) inicia oculto y se muestra como panel flotante sobre el contenido.
  const isDesktop = () => typeof window !== 'undefined' && window.innerWidth >= 768
  const [desktop, setDesktop] = useState(isDesktop)
  const [sidebarOpen, setSidebarOpen] = useState(isDesktop)

  useEffect(() => {
    function handleResize() {
      const nowDesktop = isDesktop()
      setDesktop(nowDesktop)
      setSidebarOpen(nowDesktop)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return (
    <div className="flex h-screen overflow-hidden relative" style={{ background: '#f0fdfe' }}>
      {/* Fondo oscuro al abrir el sidebar como panel flotante en móvil */}
      {!desktop && sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/40" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar: estático y colapsable en escritorio, panel flotante en móvil */}
      <aside
        className={`flex flex-col shrink-0 transition-all duration-300 ${desktop ? (sidebarOpen ? 'w-64' : 'w-16') : `fixed inset-y-0 left-0 z-40 w-64 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}`}
        style={{ background: 'linear-gradient(180deg,#0c4a6e 0%,#0891b2 100%)', color: '#fff' }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-white/10">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'rgba(255,255,255,0.2)' }}>
            <span className="font-bold text-sm">W</span>
          </div>
          {sidebarOpen && <span className="font-bold text-lg tracking-tight">WalletApp</span>}
        </div>

        {/* Role badge */}
        {sidebarOpen && (
          <div className="mx-3 mt-4 mb-2 px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide" style={{ background: 'rgba(255,255,255,0.15)' }}>
            {role.toUpperCase()}
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-sm font-medium ${isActive ? 'bg-white text-cyan-800' : 'text-white/80 hover:bg-white/10'}`
              }
            >
              <span className="text-base shrink-0">{icon}</span>
              {sidebarOpen && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Switch role */}
        {sidebarOpen && (
          <div className="p-3 border-t border-white/10 space-y-1">
            <button onClick={cerrarSesion} className="w-full text-xs text-white/60 hover:text-white text-left px-3 py-2 rounded-lg hover:bg-white/10 transition-all">
              ← Cerrar sesión
            </button>
          </div>
        )}

        {/* Collapse toggle: solo tiene sentido en escritorio (colapsa a íconos). En móvil el sidebar se cierra desde la hamburguesa o el fondo oscuro. */}
        {desktop && (
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="self-end p-3 text-white/60 hover:text-white transition-all">
            <span className="text-sm">{sidebarOpen ? '◀' : '▶'}</span>
          </button>
        )}
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar */}
        <header className="flex items-center justify-between gap-3 px-4 md:px-6 py-4 border-b" style={{ background: '#fff', borderColor: '#cffafe' }}>
          <div className="flex items-center gap-3 min-w-0">
            {/* Hamburguesa: solo visible en móvil */}
            {!desktop && (
              <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-lg shrink-0" style={{ background: '#f0fdfe', color: '#0891b2' }}>
                <span className="text-lg leading-none">☰</span>
              </button>
            )}
            <div className="min-w-0">
              <h1 className="text-lg font-semibold truncate" style={{ color: '#0c4a6e' }}>
                {navItems.find(n => n.end ? location.pathname === n.to : location.pathname.startsWith(n.to))?.label ?? 'Panel'}
              </h1>
              <p className="text-xs truncate" style={{ color: '#6b8fa3' }}>{nombreCompleto || 'WalletApp'} · {role}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs px-3 py-1 rounded-full font-medium" style={{ background: '#cffafe', color: '#0891b2' }}>
              {new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
            <div className="w-9 h-9 rounded-full flex items-center justify-center font-semibold text-sm" style={{ background: 'linear-gradient(135deg,#0891b2,#06b6d4)', color: '#fff' }}>
              {initials}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <div className={isAsociado ? 'max-w-3xl mx-auto' : ''}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
