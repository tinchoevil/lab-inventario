import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type Tono = 'neutro' | 'primario' | 'exito' | 'aviso' | 'peligro';

const tonos: Record<Tono, string> = {
  neutro: 'bg-slate-100 text-slate-700 ring-slate-200',
  primario: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  exito: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  aviso: 'bg-amber-50 text-amber-800 ring-amber-200',
  peligro: 'bg-rose-50 text-rose-700 ring-rose-200',
};

interface BadgeProps {
  tono?: Tono;
  children: ReactNode;
  className?: string;
}

export function Badge({ tono = 'neutro', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        tonos[tono],
        className,
      )}
    >
      {children}
    </span>
  );
}
