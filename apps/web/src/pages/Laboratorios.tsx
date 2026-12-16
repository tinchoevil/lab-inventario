import {
  FlaskConical,
  Lock,
  MapPin,
  Monitor,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
  UserRound,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { Badge } from '../components/ui/Badge';
import { Button, IconButton } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ExportarMenu } from '../components/ui/ExportarMenu';
import { SelectField, TextField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { useInventario } from '../inventario';
import { motivosAtencion } from '../lib/diagnostico';
import { mensajeError } from '../lib/errores';
import type { Laboratorio, LaboratorioInput, UsuarioAdmin } from '../types';

const FORM_ID = 'form-laboratorio';

interface FormLabProps {
  inicial?: Laboratorio;
  candidatos: UsuarioAdmin[];
  onCerrar: () => void;
  onGuardar: (d: LaboratorioInput) => Promise<void>;
}

function FormularioLaboratorio({ inicial, candidatos, onCerrar, onGuardar }: FormLabProps) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [ubicacion, setUbicacion] = useState(inicial?.ubicacion ?? '');
  const [encargadoId, setEncargadoId] = useState(inicial?.encargado?.id ?? '');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    if (nombre.trim().length < 2) {
      setError('Ingresa un nombre de al menos 2 caracteres.');
      return;
    }
    setEnviando(true);
    try {
      await onGuardar({
        nombre: nombre.trim(),
        ubicacion: ubicacion.trim(),
        encargadoId: encargadoId || null,
      });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? 'Editar laboratorio' : 'Nuevo laboratorio'}
      descripcion={inicial ? undefined : 'Después podrás registrar sus equipos.'}
      ancho="md"
      onCerrar={enviando ? () => undefined : onCerrar}
      pie={
        <>
          <Button variante="secundario" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} cargando={enviando}>
            {inicial ? 'Guardar cambios' : 'Crear laboratorio'}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={enviar} noValidate className="grid gap-4">
        <TextField
          label="Nombre"
          required
          maxLength={80}
          placeholder="Laboratorio 1"
          value={nombre}
          error={error}
          onChange={(e) => {
            setNombre(e.target.value);
            setError('');
          }}
        />
        <TextField
          label="Ubicación"
          maxLength={120}
          placeholder="Bloque B · Planta baja"
          value={ubicacion}
          onChange={(e) => setUbicacion(e.target.value)}
        />
        <SelectField
          label="Encargado"
          value={encargadoId}
          onChange={(e) => setEncargadoId(e.target.value)}
          hint="Los encargados se crean en la sección Usuarios."
        >
          <option value="">Sin encargado</option>
          {candidatos.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre}
              {u.rol === 'admin' ? ' (administrador)' : ''}
            </option>
          ))}
        </SelectField>
      </form>
    </Modal>
  );
}

type Modo =
  | { tipo: 'ninguno' }
  | { tipo: 'nuevo' }
  | { tipo: 'editar'; lab: Laboratorio }
  | { tipo: 'eliminar'; lab: Laboratorio };

export default function Laboratorios() {
  const { usuario } = useAuth();
  const {
    cargando,
    laboratorios,
    equipos,
    usuarios,
    crearLaboratorio,
    actualizarLaboratorio,
    eliminarLaboratorio,
    exportar,
  } = useInventario();
  const { avisar } = useToast();
  const [modo, setModo] = useState<Modo>({ tipo: 'ninguno' });
  const [eliminando, setEliminando] = useState(false);

  if (!usuario) return null;
  const max = usuario.institucion.maxLaboratorios;
  // Es una ayuda visual: el servidor valida el límite de todos modos.
  const limiteAlcanzado = laboratorios.length >= max;
  const esAdmin = usuario.rol === 'admin';
  const candidatos = usuarios.filter(
    (u) => u.activo && (u.rol === 'encargado' || u.rol === 'admin'),
  );
  const cerrar = () => setModo({ tipo: 'ninguno' });

  return (
    <>
      <PageHeader
        titulo="Laboratorios"
        descripcion={
          esAdmin
            ? `${laboratorios.length} de ${max} ${max === 1 ? 'laboratorio incluido' : 'laboratorios incluidos'} en tu plan.`
            : 'Los laboratorios a los que tienes acceso.'
        }
        acciones={
          esAdmin && (
            <Button
              icono={
                limiteAlcanzado ? (
                  <Lock className="size-4" aria-hidden="true" />
                ) : (
                  <Plus className="size-4" aria-hidden="true" />
                )
              }
              onClick={() => setModo({ tipo: 'nuevo' })}
              disabled={limiteAlcanzado}
            >
              Nuevo laboratorio
            </Button>
          )
        }
      />

      {esAdmin && limiteAlcanzado && !cargando && (
        <div
          role="note"
          className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <p>
            Tu plan incluye {max} {max === 1 ? 'laboratorio' : 'laboratorios'}. Para registrar más
            tendrás que ampliar tu plan (disponible próximamente).
          </p>
        </div>
      )}

      {cargando ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          <Skeleton className="h-52 w-full" />
        </div>
      ) : laboratorios.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <EmptyState
            icono={FlaskConical}
            titulo={esAdmin ? 'Aún no tienes laboratorios' : 'No tienes laboratorios asignados'}
            descripcion={
              esAdmin
                ? 'Crea tu primer laboratorio para empezar a registrar sus equipos.'
                : 'Cuando el administrador te asigne un laboratorio, aparecerá aquí.'
            }
            accion={
              esAdmin && (
                <Button
                  icono={<Plus className="size-4" aria-hidden="true" />}
                  onClick={() => setModo({ tipo: 'nuevo' })}
                >
                  Nuevo laboratorio
                </Button>
              )
            }
          />
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {laboratorios.map((lab) => {
            const delLab = equipos.filter((e) => e.laboratorioId === lab.id);
            const alertas = delLab.filter((e) => motivosAtencion(e).length > 0).length;
            return (
              <li key={lab.id}>
                <article className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <FlaskConical className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-base font-semibold text-slate-900">{lab.nombre}</h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                        <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{lab.ubicacion || 'Sin ubicación'}</span>
                      </p>
                    </div>
                    {esAdmin && (
                      <div className="-mr-2 -mt-1 flex">
                        <IconButton
                          etiqueta={`Editar ${lab.nombre}`}
                          onClick={() => setModo({ tipo: 'editar', lab })}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </IconButton>
                        <IconButton
                          etiqueta={`Eliminar ${lab.nombre}`}
                          onClick={() => setModo({ tipo: 'eliminar', lab })}
                          className="hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </IconButton>
                      </div>
                    )}
                  </div>

                  <p className="mt-4 flex items-center gap-1.5 text-sm text-slate-600">
                    <UserRound className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="truncate">{lab.encargado?.nombre ?? 'Sin encargado asignado'}</span>
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Badge>
                      <Monitor className="size-3" aria-hidden="true" />
                      {delLab.length} {delLab.length === 1 ? 'equipo' : 'equipos'}
                    </Badge>
                    {alertas > 0 ? (
                      <Badge tono="aviso">con alertas: {alertas}</Badge>
                    ) : (
                      delLab.length > 0 && <Badge tono="exito">Sin alertas</Badge>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                    <Link
                      to={`/equipos?lab=${encodeURIComponent(lab.id)}`}
                      className="rounded text-sm font-semibold text-indigo-600 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    >
                      Ver equipos
                    </Link>
                    <ExportarMenu
                      objeto={lab.nombre}
                      onExportar={(f) => exportar('laboratorio', lab.id, f)}
                      className="[&_button]:px-2.5 [&_button]:py-1.5"
                    />
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {modo.tipo === 'nuevo' && (
        <FormularioLaboratorio
          candidatos={candidatos}
          onCerrar={cerrar}
          onGuardar={async (d) => {
            try {
              await crearLaboratorio(d);
              avisar(`${d.nombre} creado.`);
              cerrar();
            } catch (e) {
              avisar(mensajeError(e), 'error');
            }
          }}
        />
      )}

      {modo.tipo === 'editar' && (
        <FormularioLaboratorio
          inicial={modo.lab}
          candidatos={candidatos}
          onCerrar={cerrar}
          onGuardar={async (d) => {
            try {
              await actualizarLaboratorio(modo.lab.id, d);
              avisar(`${d.nombre} actualizado.`);
              cerrar();
            } catch (e) {
              avisar(mensajeError(e), 'error');
            }
          }}
        />
      )}

      {modo.tipo === 'eliminar' && (
        <ConfirmDialog
          titulo="Eliminar laboratorio"
          mensaje={`Se eliminará ${modo.lab.nombre} junto con sus ${
            equipos.filter((e) => e.laboratorioId === modo.lab.id).length
          } equipos. Esta acción no se puede deshacer.`}
          textoConfirmar="Eliminar"
          cargando={eliminando}
          onCancelar={cerrar}
          onConfirmar={async () => {
            setEliminando(true);
            try {
              await eliminarLaboratorio(modo.lab.id);
              avisar(`${modo.lab.nombre} eliminado.`);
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
