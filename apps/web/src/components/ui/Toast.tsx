import { CircleAlert, CircleCheck, X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from '../../lib/cn';
import { IconButton } from './Button';

type TipoAviso = 'exito' | 'error';

interface Aviso {
  id: number;
  mensaje: string;
  tipo: TipoAviso;
}

interface ToastCtx {
  avisar: (mensaje: string, tipo?: TipoAviso) => void;
}

const Ctx = createContext<ToastCtx | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const contador = useRef(0);

  const cerrar = useCallback((id: number) => {
    setAvisos((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const avisar = useCallback(
    (mensaje: string, tipo: TipoAviso = 'exito') => {
      const id = ++contador.current;
      setAvisos((prev) => [...prev, { id, mensaje, tipo }]);
      setTimeout(() => cerrar(id), 4500);
    },
    [cerrar],
  );

  const value = useMemo(() => ({ avisar }), [avisar]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-60 flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6"
      >
        {avisos.map((a) => (
          <div
            key={a.id}
            className={cn(
              'pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border bg-white py-2.5 pl-4 pr-2 shadow-lg',
              a.tipo === 'exito' ? 'border-emerald-200' : 'border-rose-200',
            )}
          >
            {a.tipo === 'exito' ? (
              <CircleCheck className="size-5 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <CircleAlert className="size-5 shrink-0 text-rose-600" aria-hidden="true" />
            )}
            <p className="flex-1 text-sm text-slate-800">{a.mensaje}</p>
            <IconButton etiqueta="Cerrar aviso" onClick={() => cerrar(a.id)} className="size-8">
              <X className="size-4" aria-hidden="true" />
            </IconButton>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useToast debe usarse dentro de ToastProvider');
  return ctx;
}
