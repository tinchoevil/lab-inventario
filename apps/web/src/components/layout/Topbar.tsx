import { Menu } from 'lucide-react';
import { useAuth } from '../../auth';
import { IconButton } from '../ui/Button';
import { UserMenu } from './UserMenu';

export function Topbar({ onAbrirMenu }: { onAbrirMenu: () => void }) {
  const { usuario } = useAuth();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
      <IconButton etiqueta="Abrir menú" onClick={onAbrirMenu} className="lg:hidden">
        <Menu className="size-5" aria-hidden="true" />
      </IconButton>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900">
          {usuario?.institucion.nombre}
        </p>
        <p className="truncate text-xs text-slate-500">
          Plan con hasta {usuario?.institucion.maxLaboratorios}{' '}
          {usuario?.institucion.maxLaboratorios === 1 ? 'laboratorio' : 'laboratorios'}
        </p>
      </div>
      <UserMenu />
    </header>
  );
}
