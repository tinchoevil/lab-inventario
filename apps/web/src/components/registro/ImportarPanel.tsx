import { FileJson, Upload, X } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { api } from '../../api';
import { useInventario } from '../../inventario';
import { mensajeError } from '../../lib/errores';
import { leerArchivo, type ArchivoLeido } from '../../lib/importar';
import type { ResultadoImportacion } from '../../types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { Seccion } from './Seccion';

// El servidor acepta hasta 200 por petición; se manda de a 100 para no acercarse al límite.
const LOTE = 100;

interface FilaResultado extends ResultadoImportacion {
  procesador: string;
  archivo: string;
}

export function ImportarPanel({ laboratorioId }: { laboratorioId: string }) {
  const { llamar, recargar } = useInventario();
  const { avisar } = useToast();
  const idInput = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [archivos, setArchivos] = useState<ArchivoLeido[]>([]);
  const [importando, setImportando] = useState(false);
  const [resultados, setResultados] = useState<FilaResultado[] | null>(null);

  const pendientes = archivos.flatMap((a) => a.reportes.map((r) => ({ r, archivo: a.nombre })));

  async function elegir(lista: FileList | null) {
    if (!lista || lista.length === 0) return;
    const leidos = await Promise.all(Array.from(lista).map(leerArchivo));
    setArchivos((prev) => [...prev, ...leidos]);
    setResultados(null);
    // Permite volver a elegir el mismo archivo si se quitó.
    if (entrada.current) entrada.current.value = '';
  }

  async function importar() {
    setImportando(true);
    const filas: FilaResultado[] = [];
    try {
      for (let i = 0; i < pendientes.length; i += LOTE) {
        const lote = pendientes.slice(i, i + LOTE);
        const { resultados: rs } = await llamar((t) =>
          api.registro.importar(
            t,
            laboratorioId,
            lote.map((x) => x.r),
          ),
        );
        for (const r of rs) {
          const origen = lote[r.indice];
          filas.push({ ...r, indice: i + r.indice, procesador: origen.r.procesador ?? '—', archivo: origen.archivo });
        }
      }
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setImportando(false);
    }
    if (filas.length === 0) return;
    setResultados(filas);
    setArchivos([]);
    recargar();
    const ok = filas.filter((f) => f.ok).length;
    avisar(
      ok === filas.length
        ? `${ok} equipo${ok === 1 ? '' : 's'} importado${ok === 1 ? '' : 's'}.`
        : `${ok} de ${filas.length} importados; revisa los errores.`,
      ok === filas.length ? 'exito' : 'error',
    );
  }

  const invalidos = archivos.filter((a) => a.error);

  return (
    <Seccion
      titulo="3. Importar archivos"
      descripcion="Para los equipos que guardaron un archivo .json (sin internet o con Windows 7). Puedes elegir varios a la vez."
    >
      <div className="grid gap-4">
        <div>
          <input
            ref={entrada}
            id={idInput}
            type="file"
            accept=".json,application/json"
            multiple
            className="sr-only"
            onChange={(e) => void elegir(e.target.files)}
          />
          <label
            htmlFor={idInput}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 has-[:focus-visible]:outline-2"
          >
            <Upload className="size-4" aria-hidden="true" />
            Elegir archivos .json
          </label>
        </div>

        {archivos.length > 0 && (
          <>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {archivos.map((a, i) => (
                <li key={`${a.nombre}-${i}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <FileJson className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="truncate text-slate-800">{a.nombre}</span>
                    {a.error ? (
                      <Badge tono="peligro">{a.error}</Badge>
                    ) : (
                      <Badge>
                        {a.reportes.length} equipo{a.reportes.length === 1 ? '' : 's'}
                      </Badge>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label={`Quitar ${a.nombre}`}
                    onClick={() => setArchivos((prev) => prev.filter((_, j) => j !== i))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={importar} cargando={importando} disabled={pendientes.length === 0}>
                {importando
                  ? 'Importando…'
                  : `Importar ${pendientes.length} equipo${pendientes.length === 1 ? '' : 's'}`}
              </Button>
              {invalidos.length > 0 && (
                <p className="text-xs text-slate-500">Los archivos con error se omiten.</p>
              )}
            </div>
          </>
        )}

        {resultados && (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <caption className="sr-only">Resultado de la importación</caption>
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Archivo</th>
                  <th scope="col" className="px-3 py-2 font-medium">Procesador</th>
                  <th scope="col" className="px-3 py-2 font-medium">Resultado</th>
                  <th scope="col" className="px-3 py-2 font-medium">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resultados.map((f) => (
                  <tr key={f.indice} className="align-top">
                    <td className="px-3 py-2 text-slate-600">{f.archivo}</td>
                    <td className="px-3 py-2 text-slate-900">{f.procesador}</td>
                    <td className="px-3 py-2">
                      {f.ok ? (
                        <Badge tono="exito">
                          {f.accion === 'actualizado' ? 'Actualizado' : 'Creado'} · Nº {f.numero}
                        </Badge>
                      ) : (
                        <Badge tono="peligro">Error</Badge>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-600">
                      {f.error ? (
                        <span className="text-rose-700">{f.error}</span>
                      ) : f.advertencias.length > 0 ? (
                        <ul className="list-disc pl-4 text-amber-800">
                          {f.advertencias.map((a) => (
                            <li key={a}>{a}</li>
                          ))}
                        </ul>
                      ) : (
                        'Sin observaciones'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Seccion>
  );
}

