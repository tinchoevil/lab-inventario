import { ChevronDown, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import { mensajeError } from '../../lib/errores';
import type { FormatoExport } from '../../api';
import { Button } from './Button';
import { useToast } from './Toast';

interface ExportarMenuProps {
  /** Qué se exporta, para el lector de pantalla: "Laboratorio 3", "equipo 4". */
  objeto: string;
  onExportar: (formato: FormatoExport) => Promise<void>;
  disabled?: boolean;
  title?: string;
  /** Abre el menú hacia arriba (útil al pie de un diálogo). */
  arriba?: boolean;
  className?: string;
}

const OPCIONES: { formato: FormatoExport; texto: string; Icono: typeof FileText }[] = [
  { formato: 'xlsx', texto: 'Excel (.xlsx)', Icono: FileSpreadsheet },
  { formato: 'pdf', texto: 'PDF (.pdf)', Icono: FileText },
];

export function ExportarMenu({ objeto, onExportar, disabled, title, arriba, className }: ExportarMenuProps) {
  const [abierto, setAbierto] = useState(false);
  const [exportando, setExportando] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const idMenu = useId();
  const { avisar } = useToast();

  useEffect(() => {
    if (!abierto) return;
    const alClick = (e: MouseEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierto(false);
    };
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // En un diálogo, Escape cierra solo el menú y no el diálogo.
        e.stopPropagation();
        setAbierto(false);
      }
    };
    document.addEventListener('mousedown', alClick);
    document.addEventListener('keydown', alTecla, true);
    return () => {
      document.removeEventListener('mousedown', alClick);
      document.removeEventListener('keydown', alTecla, true);
    };
  }, [abierto]);

  async function elegir(formato: FormatoExport) {
    setAbierto(false);
    setExportando(true);
    try {
      await onExportar(formato);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setExportando(false);
    }
  }

  return (
    <div ref={contenedor} className={cn('relative inline-block', className)}>
      <Button
        variante="secundario"
        icono={<Download className="size-4" aria-hidden="true" />}
        cargando={exportando}
        disabled={disabled}
        title={title}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-controls={abierto ? idMenu : undefined}
        aria-label={`Exportar ${objeto}`}
        onClick={() => setAbierto((v) => !v)}
      >
        {exportando ? 'Generando…' : 'Exportar'}
        {!exportando && <ChevronDown className="-mr-1 size-4 text-slate-400" aria-hidden="true" />}
      </Button>
      {abierto && (
        <ul
          id={idMenu}
          role="menu"
          aria-label={`Formato de exportación de ${objeto}`}
          className={cn(
            'absolute right-0 z-30 w-44 rounded-lg border border-slate-200 bg-white p-1 shadow-lg',
            arriba ? 'bottom-full mb-1' : 'top-full mt-1',
          )}
        >
          {OPCIONES.map(({ formato, texto, Icono }) => (
            <li key={formato} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => elegir(formato)}
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none"
              >
                <Icono className="size-4 text-slate-500" aria-hidden="true" />
                {texto}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
