import { X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn';
import { IconButton } from './Button';

const ANCHOS = { md: 'sm:max-w-md', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' } as const;

const FOCALIZABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface ModalProps {
  titulo: string;
  descripcion?: string;
  onCerrar: () => void;
  children: ReactNode;
  pie?: ReactNode;
  ancho?: keyof typeof ANCHOS;
}

// Se monta solo mientras está abierto: quien lo usa lo renderiza condicionalmente.
export function Modal({
  titulo,
  descripcion,
  onCerrar,
  children,
  pie,
  ancho = 'lg',
}: ModalProps) {
  const idTitulo = useId();
  const idDescripcion = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const primerCampo = panel.current?.querySelector<HTMLElement>(
      '[data-modal-cuerpo] input, [data-modal-cuerpo] select, [data-modal-cuerpo] textarea',
    );
    (primerCampo ?? panel.current)?.focus();

    return () => {
      document.body.style.overflow = overflow;
      previo?.focus();
    };
  }, []);

  function alPulsarTecla(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onCerrar();
      return;
    }
    if (e.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCALIZABLES));
    if (items.length === 0) {
      e.preventDefault();
      return;
    }
    const primero = items[0]!;
    const ultimo = items[items.length - 1]!;
    if (e.shiftKey && document.activeElement === primero) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
      onKeyDown={alPulsarTecla}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={descripcion ? idDescripcion : undefined}
        tabIndex={-1}
        className={cn(
          'flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-xl outline-hidden sm:rounded-2xl',
          ANCHOS[ancho],
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id={idTitulo} className="text-lg font-semibold text-slate-900">
              {titulo}
            </h2>
            {descripcion && (
              <p id={idDescripcion} className="mt-0.5 text-sm text-slate-500">
                {descripcion}
              </p>
            )}
          </div>
          <IconButton etiqueta="Cerrar" onClick={onCerrar} className="-mr-2 -mt-1">
            <X className="size-5" aria-hidden="true" />
          </IconButton>
        </div>
        <div data-modal-cuerpo className="overflow-y-auto px-5 py-4">
          {children}
        </div>
        {pie && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 sm:rounded-b-2xl">
            {pie}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
