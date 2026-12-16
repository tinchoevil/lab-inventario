import { LoaderCircle } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { AppShell } from './components/layout/AppShell';
import { InventarioProvider } from './inventario';
import Equipos from './pages/Equipos';
import Laboratorios from './pages/Laboratorios';
import Login from './pages/Login';
import Register from './pages/Register';
import RegistroAutomatico from './pages/RegistroAutomatico';
import Resumen from './pages/Resumen';
import Usuarios from './pages/Usuarios';

// La API ya rechaza a quien no es administrador; esto solo evita mostrarle una pantalla inútil.
function SoloAdmin({ children }: { children: React.ReactNode }) {
  const { usuario } = useAuth();
  if (usuario?.rol !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}

// El lector solo consulta: el registro automático crea y modifica equipos.
function NoLector({ children }: { children: React.ReactNode }) {
  const { usuario } = useAuth();
  if (usuario?.rol === 'lector') return <Navigate to="/" replace />;
  return <>{children}</>;
}

function Protegida({ children }: { children: React.ReactNode }) {
  const { usuario, cargando } = useAuth();
  if (cargando) {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center gap-2 text-slate-500">
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
        Cargando…
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<Register />} />
      <Route
        element={
          <Protegida>
            <InventarioProvider>
              <AppShell />
            </InventarioProvider>
          </Protegida>
        }
      >
        <Route path="/" element={<Resumen />} />
        <Route path="/equipos" element={<Equipos />} />
        <Route path="/laboratorios" element={<Laboratorios />} />
        <Route
          path="/registro-automatico"
          element={
            <NoLector>
              <RegistroAutomatico />
            </NoLector>
          }
        />
        <Route
          path="/usuarios"
          element={
            <SoloAdmin>
              <Usuarios />
            </SoloAdmin>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
