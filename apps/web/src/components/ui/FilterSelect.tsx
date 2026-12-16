import type { SelectHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

interface FilterSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  etiqueta: string;
}

// Selector compacto para barras de filtros: la etiqueta es solo para lectores de pantalla.
export function FilterSelect({ etiqueta, className, children, ...rest }: FilterSelectProps) {
  return (
    <div>
      <label className="sr-only">{etiqueta}</label>
      <select
        aria-label={etiqueta}
        className={cn(
          'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 shadow-xs focus-visible:outline-2 focus-visible:outline-indigo-600',
          className,
        )}
        {...rest}
      >
        {children}
      </select>
    </div>
  );
}
