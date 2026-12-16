import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from './Button';

interface PaginationProps {
  pagina: number;
  totalPaginas: number;
  total: number;
  tamano: number;
  onCambiar: (pagina: number) => void;
}

export function Pagination({
  pagina,
  totalPaginas,
  total,
  tamano,
  onCambiar,
}: PaginationProps) {
  const desde = total === 0 ? 0 : (pagina - 1) * tamano + 1;
  const hasta = Math.min(pagina * tamano, total);

  return (
    <nav
      aria-label="Paginación"
      className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3"
    >
      <p className="hidden text-sm text-slate-600 sm:block">
        Mostrando{' '}
        <span className="font-semibold text-slate-900">
          {desde}–{hasta}
        </span>{' '}
        de <span className="font-semibold text-slate-900">{total}</span>
      </p>
      <div className="ml-auto flex items-center gap-1">
        <span className="mr-2 text-sm text-slate-600" aria-live="polite">
          Página {pagina} de {totalPaginas}
        </span>
        <IconButton
          etiqueta="Página anterior"
          disabled={pagina <= 1}
          onClick={() => onCambiar(pagina - 1)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          etiqueta="Página siguiente"
          disabled={pagina >= totalPaginas}
          onClick={() => onCambiar(pagina + 1)}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </IconButton>
      </div>
    </nav>
  );
}
