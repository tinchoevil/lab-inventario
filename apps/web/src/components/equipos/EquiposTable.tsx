import { Eye, Pencil, Trash2 } from 'lucide-react';
import { fmtCapacidad, unir } from '../../lib/formato';
import { motivosAtencion } from '../../lib/diagnostico';
import type { Equipo } from '../../types';
import { Badge } from '../ui/Badge';
import { IconButton } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';

interface EquiposTableProps {
  equipos: Equipo[];
  cargando: boolean;
  puedeEditar: boolean;
  onVer: (e: Equipo) => void;
  onEditar: (e: Equipo) => void;
  onEliminar: (e: Equipo) => void;
}

const TH = 'px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500';
const TD = 'px-3 py-3 align-top text-sm text-slate-700';
// Columnas secundarias: en pantallas pequeñas se ven desde el botón "Ver detalle".
const SECUNDARIA = 'hidden lg:table-cell';

function almacenamiento(e: Equipo): { principal: string; detalle: string }[] {
  return e.discos.map((d) => ({
    principal: `${d.tipo} ${fmtCapacidad(d.capacidadGb)}`,
    detalle: unir(d.marca, d.modelo),
  }));
}

function FilasCarga() {
  return (
    <>
      {Array.from({ length: 6 }, (_, i) => (
        <tr key={i} aria-hidden="true">
          <td className={TD}><Skeleton className="h-4 w-8" /></td>
          <td className={TD}><Skeleton className="h-4 w-32" /></td>
          <td className={`${TD} ${SECUNDARIA}`}><Skeleton className="h-4 w-24" /></td>
          <td className={TD}><Skeleton className="h-4 w-16" /></td>
          <td className={`${TD} ${SECUNDARIA}`}><Skeleton className="h-4 w-20" /></td>
          <td className={`${TD} ${SECUNDARIA}`}><Skeleton className="h-4 w-20" /></td>
          <td className={TD}><Skeleton className="h-5 w-24" /></td>
          <td className={TD}><Skeleton className="ml-auto h-8 w-24" /></td>
        </tr>
      ))}
    </>
  );
}

export function EquiposTable({
  equipos,
  cargando,
  puedeEditar,
  onVer,
  onEditar,
  onEliminar,
}: EquiposTableProps) {
  return (
    <div className="relative overflow-x-auto" aria-busy={cargando}>
      <table className="w-full divide-y divide-slate-200 lg:min-w-[980px]">
        <caption className="sr-only">Listado de equipos del inventario</caption>
        <thead className="bg-slate-50">
          <tr>
            <th scope="col" className={TH}>N.º</th>
            <th scope="col" className={TH}>Procesador</th>
            <th scope="col" className={`${TH} ${SECUNDARIA}`}>Tarjeta madre</th>
            <th scope="col" className={TH}>RAM</th>
            <th scope="col" className={`${TH} ${SECUNDARIA}`}>Almacenamiento</th>
            <th scope="col" className={`${TH} ${SECUNDARIA}`}>Sistema</th>
            <th scope="col" className={TH}>Estado</th>
            <th scope="col" className={`${TH} text-right`}>
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {cargando ? (
            <FilasCarga />
          ) : (
            equipos.map((e) => {
              const motivos = motivosAtencion(e);
              const discos = almacenamiento(e);
              return (
                <tr key={e.id} className="transition-colors hover:bg-slate-50">
                  <th scope="row" className={`${TD} font-semibold text-slate-900`}>
                    {e.numero}
                  </th>
                  <td className={TD}>
                    <p className="whitespace-nowrap font-medium text-slate-900">{e.procesador}</p>
                    {(e.codigoInventario || e.equipo.modelo) && (
                      <p className="whitespace-nowrap text-xs text-slate-500">
                        {unir(e.codigoInventario, e.equipo.marca, e.equipo.modelo)}
                      </p>
                    )}
                    <p className="max-w-64 text-xs text-slate-500">
                      {e.tarjetasGraficas.length > 0
                        ? e.tarjetasGraficas
                            .map((t) => unir(t.tipo === 'Externa' ? 'Externa' : 'Integrada', t.marca, t.modelo))
                            .join(' + ')
                        : e.graficos.tipo === 'Externa'
                          ? `Gráfica externa · ${e.graficos.memoriaMb} MB`
                          : 'Gráficos integrados'}
                    </p>
                  </td>
                  <td className={`${TD} ${SECUNDARIA}`}>
                    <p>{[e.placa.marca, e.placa.modelo].filter(Boolean).join(' ') || '—'}</p>
                    <p className="text-xs text-slate-500">
                      {[e.placa.socket, e.placa.chipset].filter((v) => v && v !== 'N/A').join(' · ') ||
                        'Sin datos de socket'}
                    </p>
                  </td>
                  <td className={TD}>
                    <p className="whitespace-nowrap">
                      {e.ram.tamanoGb} GB {e.ram.tipo}
                    </p>
                    <p className="whitespace-nowrap text-xs text-slate-500">
                      {e.ram.slotsOcupados}/{e.ram.slotsTotal} ranuras
                    </p>
                  </td>
                  <td className={`${TD} ${SECUNDARIA}`}>
                    {discos.length === 0
                      ? '—'
                      : discos.map((d, i) => (
                          <div key={i}>
                            <p className="whitespace-nowrap">{d.principal}</p>
                            {d.detalle && <p className="max-w-56 text-xs text-slate-500">{d.detalle}</p>}
                          </div>
                        ))}
                  </td>
                  <td className={`${TD} ${SECUNDARIA}`}>
                    <p className="whitespace-nowrap">{e.sistemaOperativo}</p>
                    <p className="whitespace-nowrap text-xs text-slate-500">
                      Registro {e.origen.toLowerCase()}
                    </p>
                  </td>
                  <td className={TD}>
                    {motivos.length === 0 ? (
                      <Badge tono="exito">Sin alertas</Badge>
                    ) : (
                      <div className="flex items-center gap-1" title={motivos.join(', ')}>
                        <Badge tono="aviso">{motivos[0]}</Badge>
                        {motivos.length > 1 && <Badge tono="aviso">+{motivos.length - 1}</Badge>}
                        <span className="sr-only">Alertas: {motivos.join(', ')}</span>
                      </div>
                    )}
                  </td>
                  <td className={`${TD} text-right`}>
                    <div className="flex justify-end">
                      <IconButton etiqueta={`Ver detalle del equipo ${e.numero}`} onClick={() => onVer(e)}>
                        <Eye className="size-4" aria-hidden="true" />
                      </IconButton>
                      {puedeEditar && (
                        <>
                          <IconButton etiqueta={`Editar equipo ${e.numero}`} onClick={() => onEditar(e)}>
                            <Pencil className="size-4" aria-hidden="true" />
                          </IconButton>
                          <IconButton
                            etiqueta={`Eliminar equipo ${e.numero}`}
                            onClick={() => onEliminar(e)}
                            className="hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </IconButton>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
