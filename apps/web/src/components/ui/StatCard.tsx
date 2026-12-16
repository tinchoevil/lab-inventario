import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Skeleton } from './Skeleton';

type TonoStat = 'primario' | 'exito' | 'aviso' | 'peligro';

const tonos: Record<TonoStat, string> = {
  primario: 'bg-indigo-50 text-indigo-600',
  exito: 'bg-emerald-50 text-emerald-600',
  aviso: 'bg-amber-50 text-amber-600',
  peligro: 'bg-rose-50 text-rose-600',
};

interface StatCardProps {
  titulo: string;
  valor: string;
  detalle?: string;
  icono: LucideIcon;
  tono?: TonoStat;
  cargando?: boolean;
}

export function StatCard({
  titulo,
  valor,
  detalle,
  icono: Icono,
  tono = 'primario',
  cargando = false,
}: StatCardProps) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-slate-500">{titulo}</h3>
          {cargando ? (
            <Skeleton className="mt-2 h-8 w-20" />
          ) : (
            <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
              {valor}
            </p>
          )}
        </div>
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-lg',
            tonos[tono],
          )}
        >
          <Icono className="size-5" aria-hidden="true" />
        </span>
      </div>
      {cargando ? (
        <Skeleton className="mt-3 h-4 w-32" />
      ) : (
        detalle && <p className="mt-3 text-sm text-slate-500">{detalle}</p>
      )}
    </article>
  );
}
