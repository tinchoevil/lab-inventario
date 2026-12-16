import { CircleCheck, FlaskConical, HardDrive, MemoryStick, Monitor, TriangleAlert } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { StatCard } from '../components/ui/StatCard';
import { useInventario } from '../inventario';
import { motivosAtencion } from '../lib/diagnostico';
import { fmtNumero } from '../lib/formato';
import { SISTEMAS } from '../types';

function Tarjeta({
  titulo,
  accion,
  children,
}: {
  titulo: string;
  accion?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
        {accion}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

export default function Resumen() {
  const { usuario } = useAuth();
  const { cargando, laboratorios, equipos } = useInventario();

  const datos = useMemo(() => {
    const total = equipos.length;
    const ramTotal = equipos.reduce((s, e) => s + e.ram.tamanoGb, 0);
    const conSsd = equipos.filter((e) => e.almacenamiento.ssdGb > 0).length;
    const conAlerta = equipos
      .map((e) => ({ equipo: e, motivos: motivosAtencion(e) }))
      .filter((x) => x.motivos.length > 0)
      .sort((a, b) => b.motivos.length - a.motivos.length || a.equipo.numero - b.equipo.numero);
    const porSistema = SISTEMAS.map((s) => ({
      sistema: s,
      cantidad: equipos.filter((e) => e.sistemaOperativo === s).length,
    })).filter((x) => x.cantidad > 0);
    const automaticos = equipos.filter((e) => e.origen === 'Automático').length;
    return { total, ramTotal, conSsd, conAlerta, porSistema, automaticos };
  }, [equipos]);

  if (!usuario) return null;
  const max = usuario.institucion.maxLaboratorios;
  const usoPlan = Math.min(100, Math.round((laboratorios.length / max) * 100));
  const pct = datos.total ? Math.round((datos.conSsd / datos.total) * 100) : 0;

  return (
    <>
      <PageHeader
        titulo={`Hola, ${usuario.nombre.split(' ')[0]}`}
        descripcion="Estado general del inventario de tus laboratorios."
      />

      {!cargando && laboratorios.length === 0 && (
        <div className="mb-6 flex flex-col gap-4 rounded-xl border border-indigo-200 bg-indigo-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600">
              <FlaskConical className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-indigo-950">
                {usuario.rol === 'admin' ? 'Empieza creando tu primer laboratorio' : 'Aún no tienes laboratorios asignados'}
              </h2>
              <p className="mt-0.5 text-sm text-indigo-900/80">
                {usuario.rol === 'admin'
                  ? 'Luego podrás registrar sus equipos y asignarle un encargado.'
                  : 'Cuando el administrador te asigne uno, verás aquí su estado.'}
              </p>
            </div>
          </div>
          {usuario.rol === 'admin' && (
            <Link
              to="/laboratorios"
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Crear laboratorio
            </Link>
          )}
        </div>
      )}

      <section aria-label="Indicadores clave" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          titulo="Equipos registrados"
          valor={String(datos.total)}
          detalle={`${datos.automaticos} automáticos · ${datos.total - datos.automaticos} manuales`}
          icono={Monitor}
          cargando={cargando}
        />
        <StatCard
          titulo="RAM instalada"
          valor={`${fmtNumero(datos.ramTotal, 0)} GB`}
          detalle={
            datos.total ? `Promedio ${fmtNumero(datos.ramTotal / datos.total)} GB por equipo` : 'Sin equipos'
          }
          icono={MemoryStick}
          tono="primario"
          cargando={cargando}
        />
        <StatCard
          titulo="Equipos con SSD"
          valor={`${pct}%`}
          detalle={`${datos.conSsd} de ${datos.total} equipos`}
          icono={HardDrive}
          tono="exito"
          cargando={cargando}
        />
        <StatCard
          titulo="Requieren atención"
          valor={String(datos.conAlerta.length)}
          detalle="SO sin soporte, poca RAM o sin SSD"
          icono={TriangleAlert}
          tono={datos.conAlerta.length > 0 ? 'aviso' : 'exito'}
          cargando={cargando}
        />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Tarjeta
            titulo="Equipos que requieren atención"
            accion={
              <Link
                to="/equipos"
                className="rounded text-sm font-medium text-indigo-600 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Ver todos
              </Link>
            }
          >
            {cargando ? (
              <div className="grid gap-3" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : datos.conAlerta.length === 0 ? (
              <EmptyState
                icono={CircleCheck}
                titulo="Todo en orden"
                descripcion="Ningún equipo presenta alertas por ahora."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {datos.conAlerta.slice(0, 5).map(({ equipo, motivos }) => (
                  <li key={equipo.id} className="flex items-start gap-4 py-3 first:pt-0 last:pb-0">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-700">
                      {equipo.numero}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">{equipo.procesador}</p>
                      <p className="text-xs text-slate-500">
                        {equipo.sistemaOperativo} · {equipo.ram.tamanoGb} GB {equipo.ram.tipo}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {motivos.map((m) => (
                          <Badge key={m} tono="aviso">
                            {m}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>

        <div className="grid content-start gap-6 lg:col-span-2">
          <Tarjeta titulo="Sistemas operativos">
            {cargando ? (
              <div className="grid gap-3" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : datos.porSistema.length === 0 ? (
              <p className="text-sm text-slate-500">Todavía no hay equipos registrados.</p>
            ) : (
              <ul className="grid gap-3">
                {datos.porSistema.map(({ sistema, cantidad }) => (
                  <li key={sistema}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-slate-700">{sistema}</span>
                      <span className="font-medium text-slate-900">{cantidad}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{ width: `${(cantidad / datos.total) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>

          <Tarjeta
            titulo="Tu plan"
            accion={<Badge tono="primario">{max === 1 ? 'Gratuito' : 'Ampliado'}</Badge>}
          >
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <FlaskConical className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {laboratorios.length} de {max} {max === 1 ? 'laboratorio' : 'laboratorios'} en uso
                </p>
                <p className="text-xs text-slate-500">
                  Amplía tu plan para registrar más laboratorios.
                </p>
              </div>
            </div>
            <div
              className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-label="Laboratorios usados del plan"
              aria-valuemin={0}
              aria-valuemax={max}
              aria-valuenow={laboratorios.length}
            >
              <div
                className={`h-full rounded-full ${usoPlan >= 100 ? 'bg-amber-500' : 'bg-indigo-500'}`}
                style={{ width: `${usoPlan}%` }}
              />
            </div>
          </Tarjeta>
        </div>
      </div>
    </>
  );
}
