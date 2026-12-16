import {
  FlaskConical,
  LayoutDashboard,
  Monitor,
  ScanSearch,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth';
import { cn } from '../../lib/cn';
import { IconButton } from '../ui/Button';

interface Enlace {
  a: string;
  texto: string;
  icono: LucideIcon;
  fin?: boolean;
  soloAdmin?: boolean;
  /** Se oculta al lector: el registro automático modifica datos. */
  noLector?: boolean;
}

const ENLACES: Enlace[] = [
  { a: '/', texto: 'Resumen', icono: LayoutDashboard, fin: true },
  { a: '/equipos', texto: 'Equipos', icono: Monitor },
  { a: '/laboratorios', texto: 'Laboratorios', icono: FlaskConical },
  { a: '/registro-automatico', texto: 'Registro automático', icono: ScanSearch, noLector: true },
  { a: '/usuarios', texto: 'Usuarios', icono: Users, soloAdmin: true },
];

function Marca() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <span className="flex size-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
        <FlaskConical className="size-5" aria-hidden="true" />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold text-slate-900">LabInventario</p>
        <p className="text-xs text-slate-500">Gestión de equipos</p>
      </div>
    </div>
  );
}

function Contenido({ onNavegar }: { onNavegar?: () => void }) {
  const { usuario } = useAuth();
  const visibles = ENLACES.filter(
    (e) => (!e.soloAdmin || usuario?.rol === 'admin') && (!e.noLector || usuario?.rol !== 'lector'),
  );
  return (
    <nav aria-label="Principal" className="flex flex-1 flex-col gap-6 overflow-y-auto">
      <ul className="flex flex-col gap-1">
        {visibles.map(({ a, texto, icono: Icono, fin }) => (
          <li key={a}>
            <NavLink
              to={a}
              end={fin}
              onClick={onNavegar}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600',
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                )
              }
            >
              <Icono className="size-5 shrink-0" aria-hidden="true" />
              {texto}
            </NavLink>
          </li>
        ))}
      </ul>

    </nav>
  );
}

interface SidebarProps {
  abierto: boolean;
  onCerrar: () => void;
}

export function Sidebar({ abierto, onCerrar }: SidebarProps) {
  // Cierra el cajón con Escape y bloquea el scroll del fondo mientras está abierto.
  useEffect(() => {
    if (!abierto) return;
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
    };
    document.addEventListener('keydown', alTecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', alTecla);
      document.body.style.overflow = overflow;
    };
  }, [abierto, onCerrar]);

  return (
    <>
      {/* Escritorio: fija */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 border-r border-slate-200 bg-white p-4 lg:flex">
        <Marca />
        <Contenido />
      </aside>

      {/* Móvil: cajón */}
      <div
        className={cn('fixed inset-0 z-40 lg:hidden', abierto ? 'block' : 'hidden')}
        role="dialog"
        aria-modal="true"
        aria-label="Menú de navegación"
      >
        <div
          className="absolute inset-0 bg-slate-900/50"
          onClick={onCerrar}
          aria-hidden="true"
        />
        <aside className="relative flex h-full w-72 max-w-[85%] flex-col gap-6 bg-white p-4 shadow-xl">
          <div className="flex items-start justify-between">
            <Marca />
            <IconButton etiqueta="Cerrar menú" onClick={onCerrar}>
              <X className="size-5" aria-hidden="true" />
            </IconButton>
          </div>
          <Contenido onNavegar={onCerrar} />
        </aside>
      </div>
    </>
  );
}
