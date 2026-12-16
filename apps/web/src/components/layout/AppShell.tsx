import { CloudOff, Hourglass, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth';
import { useInventario } from '../../inventario';
import { useSlowNotice } from '../../useSlowNotice';
import { Button } from '../ui/Button';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const { cargando, error, recargar } = useInventario();
  const lento = useSlowNotice(cargando);
  const cerrarMenu = useCallback(() => setMenuAbierto(false), []);

  // Al cambiar de página se cierra el cajón y se vuelve arriba.
  useEffect(() => {
    setMenuAbierto(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="min-h-dvh">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Saltar al contenido
      </a>
      <Sidebar abierto={menuAbierto} onCerrar={cerrarMenu} />
      <div className="lg:pl-64">
        <Topbar onAbrirMenu={() => setMenuAbierto(true)} />
        {usuario?.institucion.esDemo && (
          <div
            role="note"
            className="flex flex-col gap-2 border-b border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-900 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8"
          >
            <p className="flex items-start gap-2">
              <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Estás en una demo con datos de ejemplo. Puedes probar todo; se borra sola en 24 horas.
            </p>
            <Button
              variante="secundario"
              className="shrink-0 self-start sm:self-auto"
              onClick={() => navigate('/registro')}
            >
              Crear mi cuenta
            </Button>
          </div>
        )}
        <main id="contenido" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {lento && (
            <div
              role="status"
              className="mb-6 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900"
            >
              <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>El servidor está despertando, puede tardar hasta un minuto…</p>
            </div>
          )}
          {error ? (
            <div
              role="alert"
              className="flex flex-col items-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center shadow-xs"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <CloudOff className="size-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                No se pudieron cargar los datos
              </h2>
              <p className="mt-1 max-w-sm text-sm text-slate-500">{error}</p>
              <Button className="mt-5" onClick={recargar} cargando={cargando}>
                Reintentar
              </Button>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
