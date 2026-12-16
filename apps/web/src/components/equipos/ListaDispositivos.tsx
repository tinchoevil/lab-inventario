import { Plus, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../ui/Button';

interface ListaDispositivosProps<T> {
  titulo: string;
  /** Nombre de un elemento en singular, para etiquetas y botones: "disco", "módulo". */
  elemento: string;
  items: T[];
  max: number;
  vacio: string;
  ayuda?: string;
  onAgregar: () => void;
  onQuitar: (indice: number) => void;
  /** Los campos de un elemento. */
  children: (item: T, indice: number) => ReactNode;
}

// Lista editable de dispositivos (discos, módulos de RAM...): cada uno en su tarjeta, con "Quitar".
export function ListaDispositivos<T>({
  titulo,
  elemento,
  items,
  max,
  vacio,
  ayuda,
  onAgregar,
  onQuitar,
  children,
}: ListaDispositivosProps<T>) {
  return (
    <fieldset className="rounded-xl border border-slate-200 p-4">
      <legend className="px-1 text-sm font-semibold text-slate-900">{titulo}</legend>
      {ayuda && <p className="mb-3 text-xs text-slate-500">{ayuda}</p>}
      {items.length === 0 ? (
        <p className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-500">{vacio}</p>
      ) : (
        <ul className="mb-3 grid gap-3">
          {items.map((item, i) => (
            <li key={i} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {elemento} {i + 1}
                </p>
                <button
                  type="button"
                  onClick={() => onQuitar(i)}
                  aria-label={`Quitar ${elemento} ${i + 1}`}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Quitar
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{children(item, i)}</div>
            </li>
          ))}
        </ul>
      )}
      <Button variante="secundario" type="button" onClick={onAgregar} disabled={items.length >= max}>
        <Plus className="size-4" aria-hidden="true" />
        Agregar {elemento}
      </Button>
    </fieldset>
  );
}
