import { createBrowserRouter } from 'react-router'
import Root from './layouts/Root'
import Login from './pages/Login'
import WebLayout from './layouts/WebLayout'
import Registro from './pages/Registro'
import { requireRol } from './auth/guards'

// Asociado
import Dashboard from './pages/asociado/Dashboard'
import Transferencia from './pages/asociado/Transferencia'
import Perfil from './pages/asociado/Perfil'
import Solicitudes from './pages/asociado/Solicitudes'
import Notificaciones from './pages/asociado/Notificaciones'
import Asistente from './pages/asociado/Asistente'
import Cuentas from './pages/asociado/Cuentas'
import Historial from './pages/asociado/Historial'
import Extracto from './pages/asociado/Extracto'

// Funcionario
import Asociados from './pages/funcionario/Asociados'
import DetalleAsociado from './pages/funcionario/DetalleAsociado'
import GestionSolicitudes from './pages/funcionario/GestionSolicitudes'
import RegistrarMovimiento from './pages/funcionario/RegistrarMovimiento'
import Indicadores from './pages/funcionario/Indicadores'

// Admin
import UsuariosRoles from './pages/admin/UsuariosRoles'
import CatalogoProductos from './pages/admin/CatalogoProductos'
import Parametrizacion from './pages/admin/Parametrizacion'
import Auditoria from './pages/admin/Auditoria'

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Root,
    children: [
      { index: true, Component: Login },
      { path: 'registro', Component: Registro },
      {
        path: 'asociado',
        Component: WebLayout,
        loader: requireRol('asociado'),
        children: [
          { index: true, Component: Dashboard },
          { path: 'cuentas', Component: Cuentas },
          { path: 'transferencia', Component: Transferencia },
          { path: 'historial', Component: Historial },
          { path: 'extracto', Component: Extracto },
          { path: 'perfil', Component: Perfil },
          { path: 'solicitudes', Component: Solicitudes },
          { path: 'notificaciones', Component: Notificaciones },
          { path: 'asistente', Component: Asistente },
        ],
      },
      {
        path: 'funcionario',
        Component: WebLayout,
        loader: requireRol('funcionario'),
        children: [
          { index: true, Component: Indicadores },
          { path: 'asociados', Component: Asociados },
          { path: 'asociados/:id', Component: DetalleAsociado },
          { path: 'solicitudes', Component: GestionSolicitudes },
          { path: 'movimiento', Component: RegistrarMovimiento },
        ],
      },
      {
        path: 'admin',
        Component: WebLayout,
        loader: requireRol('administrador'),
        children: [
          { index: true, Component: UsuariosRoles },
          { path: 'catalogo', Component: CatalogoProductos },
          { path: 'parametrizacion', Component: Parametrizacion },
          { path: 'auditoria', Component: Auditoria },
        ],
      },
    ],
  },
])
