import { FlaskConical, Monitor, Plus, Search, SearchX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { EquipoDetalle } from '../components/equipos/EquipoDetalle';
import { EquipoForm } from '../components/equipos/EquipoForm';
import { EquiposTable } from '../components/equipos/EquiposTable';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { FilterSelect } from '../components/ui/FilterSelect';
import { ExportarMenu } from '../components/ui/ExportarMenu';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { useToast } from '../components/ui/Toast';
import { useInventario } from '../inventario';
import { motivosAtencion } from '../lib/diagnostico';
import { mensajeError } from '../lib/errores';
import { normalizar } from '../lib/formato';
import { SISTEMAS, type Equipo } from '../types';

const TAMANO_PAGINA = 8;

type Modo =
  | { tipo: 'ninguno' }
  | { tipo: 'nuevo' }
  | { tipo: 'editar'; equipo: Equipo }
  | { tipo: 'ver'; equipo: Equipo }
  | { tipo: 'eliminar'; equipo: Equipo };

function textoBusqueda(e: Equipo): string {
  return normalizar(
    [
      e.numero,
      e.procesador,
      e.placa.marca,
      e.placa.modelo,
      e.placa.socket,
      e.placa.chipset,
      e.sistemaOperativo,
      e.monitor.marca,
      e.monitor.codigo,
      e.teclado.marca,
      e.mouse.marca,
      ...e.discos.flatMap((d) => [d.tipo, d.marca, d.modelo]),
      ...e.modulosRam.flatMap((m) => [m.marca, m.modelo]),
      ...e.tarjetasGraficas.flatMap((t) => [t.marca, t.modelo]),
      ...e.monitores.flatMap((m) => [m.marca, m.modelo, m.tipo, m.color]),
      e.equipo.marca,
      e.equipo.modelo,
      e.equipo.serie,
      e.codigoInventario,
      e.ubicacion,
      e.estado,
      e.teclado.idioma,
    ].join(' '),
  );
}

export default function Equipos() {
  const { usuario } = useAuth();
  const { cargando, laboratorios, equipos, guardarEquipo, eliminarEquipo, exportar } = useInventario();
  const { avisar } = useToast();
  const [params] = useSearchParams();

  const [consulta, setConsulta] = useState('');
  const [labId, setLabId] = useState(() => params.get('lab') ?? '');
  const [sistema, setSistema] = useState('');
  const [alerta, setAlerta] = useState('');
  const [pagina, setPagina] = useState(1);
  const [modo, setModo] = useState<Modo>({ tipo: 'ninguno' });
  const [eliminando, setEliminando] = useState(false);

  const puedeEditar = usuario?.rol === 'admin' || usuario?.rol === 'encargado';
  const esAdmin = usuario?.rol === 'admin';
  const cerrar = () => setModo({ tipo: 'ninguno' });

  const filtrados = useMemo(() => {
    const q = normalizar(consulta);
    return equipos
      .filter((e) => (labId ? e.laboratorioId === labId : true))
      .filter((e) => (sistema ? e.sistemaOperativo === sistema : true))
      .filter((e) => {
        if (alerta === 'con') return motivosAtencion(e).length > 0;
        if (alerta === 'sin') return motivosAtencion(e).length === 0;
        return true;
      })
      .filter((e) => (q ? textoBusqueda(e).includes(q) : true))
      .sort((a, b) => a.numero - b.numero);
  }, [equipos, consulta, labId, sistema, alerta]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / TAMANO_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = filtrados.slice(
    (paginaActual - 1) * TAMANO_PAGINA,
    paginaActual * TAMANO_PAGINA,
  );

  const hayFiltros = Boolean(consulta || labId || sistema || alerta);
  const labDe = (id: string) => laboratorios.find((l) => l.id === id);
  // Se exporta el laboratorio filtrado, o el único que existe.
  const labExportable = labId ? labDe(labId) : laboratorios.length === 1 ? laboratorios[0] : undefined;

  // Cada cambio de filtro vuelve a la primera página.
  const conReinicio =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPagina(1);
    };

  function limpiar() {
    setConsulta('');
    setLabId('');
    setSistema('');
    setAlerta('');
    setPagina(1);
  }

  return (
    <>
      <PageHeader
        titulo="Equipos"
        descripcion="Inventario de computadoras con sus especificaciones."
        acciones={
          <>
            <ExportarMenu
              objeto={labExportable ? labExportable.nombre : 'laboratorio'}
              disabled={!labExportable}
              title={
                labExportable
                  ? undefined
                  : laboratorios.length === 0
                    ? 'Aún no hay laboratorios'
                    : 'Elige un laboratorio en el filtro para exportarlo'
              }
              onExportar={(f) => exportar('laboratorio', labExportable!.id, f)}
            />
            {puedeEditar && (
              <Button
                icono={<Plus className="size-4" aria-hidden="true" />}
                onClick={() => setModo({ tipo: 'nuevo' })}
                disabled={laboratorios.length === 0}
              >
                Nuevo equipo
              </Button>
            )}
          </>
        }
      />

      <section
        aria-label="Listado de equipos"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Buscar equipos"
              placeholder="Buscar equipos…"
              value={consulta}
              onChange={(e) => conReinicio(setConsulta)(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex">
            {laboratorios.length > 1 && (
              <FilterSelect
                etiqueta="Filtrar por laboratorio"
                value={labId}
                onChange={(e) => conReinicio(setLabId)(e.target.value)}
              >
                <option value="">Todos los laboratorios</option>
                {laboratorios.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre}
                  </option>
                ))}
              </FilterSelect>
            )}
            <FilterSelect
              etiqueta="Filtrar por sistema operativo"
              value={sistema}
              onChange={(e) => conReinicio(setSistema)(e.target.value)}
            >
              <option value="">Todos los sistemas</option>
              {SISTEMAS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              etiqueta="Filtrar por estado"
              value={alerta}
              onChange={(e) => conReinicio(setAlerta)(e.target.value)}
            >
              <option value="">Cualquier estado</option>
              <option value="con">Con alertas</option>
              <option value="sin">Sin alertas</option>
            </FilterSelect>
          </div>
        </div>

        {!cargando && filtrados.length === 0 ? (
          hayFiltros ? (
            <EmptyState
              icono={SearchX}
              titulo="Sin resultados"
              descripcion="Ningún equipo coincide con la búsqueda o los filtros aplicados."
              accion={
                <Button variante="secundario" onClick={limpiar}>
                  Limpiar filtros
                </Button>
              }
            />
          ) : laboratorios.length === 0 ? (
            <EmptyState
              icono={FlaskConical}
              titulo={esAdmin ? 'Primero crea un laboratorio' : 'Aún no tienes laboratorios'}
              descripcion={
                esAdmin
                  ? 'Los equipos se registran dentro de un laboratorio. Crea el primero para empezar.'
                  : 'Cuando el administrador te asigne un laboratorio, sus equipos aparecerán aquí.'
              }
              accion={
                esAdmin && (
                  <Link
                    to="/laboratorios"
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  >
                    Ir a laboratorios
                  </Link>
                )
              }
            />
          ) : (
            <EmptyState
              icono={Monitor}
              titulo="Aún no hay equipos"
              descripcion="Registra el primer equipo de tu laboratorio para empezar el inventario."
              accion={
                puedeEditar && (
                  <Button
                    icono={<Plus className="size-4" aria-hidden="true" />}
                    onClick={() => setModo({ tipo: 'nuevo' })}
                  >
                    Nuevo equipo
                  </Button>
                )
              }
            />
          )
        ) : (
          <>
            <EquiposTable
              equipos={visibles}
              cargando={cargando}
              puedeEditar={Boolean(puedeEditar)}
              onVer={(equipo) => setModo({ tipo: 'ver', equipo })}
              onEditar={(equipo) => setModo({ tipo: 'editar', equipo })}
              onEliminar={(equipo) => setModo({ tipo: 'eliminar', equipo })}
            />
            {!cargando && (
              <Pagination
                pagina={paginaActual}
                totalPaginas={totalPaginas}
                total={filtrados.length}
                tamano={TAMANO_PAGINA}
                onCambiar={setPagina}
              />
            )}
          </>
        )}
      </section>

      {modo.tipo === 'nuevo' && (
        <EquipoForm
          laboratorios={laboratorios}
          laboratorioPorDefecto={labId || laboratorios[0]?.id || ''}
          equipos={equipos}
          onCancelar={cerrar}
          onGuardar={async (input) => {
            try {
              await guardarEquipo(input);
              avisar(`Equipo ${input.numero} registrado.`);
              cerrar();
            } catch (e) {
              avisar(mensajeError(e), 'error');
            }
          }}
        />
      )}

      {modo.tipo === 'editar' && (
        <EquipoForm
          inicial={modo.equipo}
          laboratorios={laboratorios}
          laboratorioPorDefecto={modo.equipo.laboratorioId}
          equipos={equipos}
          onCancelar={cerrar}
          onGuardar={async (input) => {
            try {
              await guardarEquipo(input, modo.equipo.id);
              avisar(`Equipo ${input.numero} actualizado.`);
              cerrar();
            } catch (e) {
              avisar(mensajeError(e), 'error');
            }
          }}
        />
      )}

      {modo.tipo === 'ver' && (
        <EquipoDetalle
          equipo={modo.equipo}
          laboratorio={labDe(modo.equipo.laboratorioId)}
          puedeEditar={Boolean(puedeEditar)}
          onCerrar={cerrar}
          onEditar={() => setModo({ tipo: 'editar', equipo: modo.equipo })}
          onExportar={(f) => exportar('equipo', modo.equipo.id, f)}
        />
      )}

      {modo.tipo === 'eliminar' && (
        <ConfirmDialog
          titulo="Eliminar equipo"
          mensaje={`Se eliminará el equipo ${modo.equipo.numero} (${modo.equipo.procesador}) del inventario. Esta acción no se puede deshacer.`}
          textoConfirmar="Eliminar"
          cargando={eliminando}
          onCancelar={cerrar}
          onConfirmar={async () => {
            setEliminando(true);
            try {
              await eliminarEquipo(modo.equipo.id);
              avisar(`Equipo ${modo.equipo.numero} eliminado.`);
              cerrar();
            } catch (e) {
              avisar(mensajeError(e), 'error');
            } finally {
              setEliminando(false);
            }
          }}
        />
      )}
    </>
  );
}
