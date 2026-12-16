import { Pencil, Plus, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth';
import { Badge, type Tono } from '../components/ui/Badge';
import { Button, IconButton } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PasswordField, SelectField, TextField } from '../components/ui/Field';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { useInventario } from '../inventario';
import { mensajeError } from '../lib/errores';
import { ROL_ETIQUETA } from '../lib/roles';
import type { CambiosUsuario, NuevoUsuario, Rol, UsuarioAdmin } from '../types';

const FORM_ID = 'form-usuario';
const TONO_ROL: Record<Rol, Tono> = { admin: 'primario', encargado: 'exito', lector: 'neutro' };
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errores = Partial<Record<'nombre' | 'email' | 'password', string>>;

interface FormUsuarioProps {
  inicial?: UsuarioAdmin;
  esYo: boolean;
  onCerrar: () => void;
  onCrear: (d: NuevoUsuario) => Promise<void>;
  onActualizar: (d: CambiosUsuario) => Promise<void>;
}

function FormularioUsuario({ inicial, esYo, onCerrar, onCrear, onActualizar }: FormUsuarioProps) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [email, setEmail] = useState(inicial?.email ?? '');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<Rol>(inicial?.rol ?? 'encargado');
  const [activo, setActivo] = useState(inicial?.activo ?? true);
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;

    const err: Errores = {};
    if (nombre.trim().length < 2) err.nombre = 'Ingresa un nombre de al menos 2 caracteres.';
    if (!inicial && !EMAIL_VALIDO.test(email.trim())) err.email = 'Ingresa un correo válido.';
    const claveObligatoria = !inicial;
    if ((claveObligatoria || password) && (password.length < 8 || password.length > 72)) {
      err.password = 'La contraseña debe tener entre 8 y 72 caracteres.';
    }
    setErrores(err);
    if (Object.keys(err).length > 0) return;

    setEnviando(true);
    try {
      if (!inicial) {
        await onCrear({ nombre: nombre.trim(), email: email.trim().toLowerCase(), password, rol });
      } else {
        const cambios: CambiosUsuario = { nombre: nombre.trim() };
        // Sobre uno mismo no se envían rol ni estado: el servidor no lo permite.
        if (!esYo) {
          cambios.rol = rol;
          cambios.activo = activo;
        }
        if (password) cambios.password = password;
        await onActualizar(cambios);
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? 'Editar usuario' : 'Nuevo usuario'}
      descripcion={inicial ? inicial.email : 'Compártele la contraseña a esa persona para que pueda ingresar.'}
      ancho="md"
      onCerrar={enviando ? () => undefined : onCerrar}
      pie={
        <>
          <Button variante="secundario" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} cargando={enviando}>
            {inicial ? 'Guardar cambios' : 'Crear usuario'}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={enviar} noValidate className="grid gap-4">
        <TextField
          label="Nombre"
          required
          maxLength={120}
          autoComplete="off"
          value={nombre}
          error={errores.nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
        {!inicial && (
          <TextField
            label="Correo electrónico"
            type="email"
            required
            maxLength={200}
            autoComplete="off"
            value={email}
            error={errores.email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
        <SelectField
          label="Rol"
          value={rol}
          onChange={(e) => setRol(e.target.value as Rol)}
          disabled={esYo}
          hint={
            esYo
              ? 'No puedes cambiar tu propio rol.'
              : 'Administrador: todo. Encargado: edita los laboratorios que se le asignen. Solo lectura: consulta.'
          }
        >
          <option value="encargado">{ROL_ETIQUETA.encargado}</option>
          <option value="lector">{ROL_ETIQUETA.lector}</option>
          <option value="admin">{ROL_ETIQUETA.admin}</option>
        </SelectField>
        <PasswordField
          label={inicial ? 'Nueva contraseña (opcional)' : 'Contraseña'}
          required={!inicial}
          maxLength={72}
          autoComplete="new-password"
          hint={inicial ? 'Déjala vacía para conservar la actual.' : 'Mínimo 8 caracteres.'}
          value={password}
          error={errores.password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {inicial && (
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={activo}
                disabled={esYo}
                onChange={(e) => setActivo(e.target.checked)}
                className="size-4 rounded border-slate-300 text-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              />
              Cuenta activa
            </label>
            <p className="mt-1 text-xs text-slate-500">
              {esYo
                ? 'No puedes desactivar tu propia cuenta.'
                : 'Si la desactivas, esa persona pierde el acceso de inmediato y se le retiran sus laboratorios.'}
            </p>
          </div>
        )}
      </form>
    </Modal>
  );
}

type Modo =
  | { tipo: 'ninguno' }
  | { tipo: 'nuevo' }
  | { tipo: 'editar'; usuario: UsuarioAdmin };

const TH = 'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500';
const TD = 'px-4 py-3 align-middle text-sm text-slate-700';

export default function Usuarios() {
  const { usuario: yo } = useAuth();
  const { cargando, usuarios, crearUsuario, actualizarUsuario } = useInventario();
  const { avisar } = useToast();
  const [modo, setModo] = useState<Modo>({ tipo: 'ninguno' });
  const cerrar = () => setModo({ tipo: 'ninguno' });

  return (
    <>
      <PageHeader
        titulo="Usuarios"
        descripcion="Quién puede entrar al sistema y qué puede hacer."
        acciones={
          <Button
            icono={<Plus className="size-4" aria-hidden="true" />}
            onClick={() => setModo({ tipo: 'nuevo' })}
          >
            Nuevo usuario
          </Button>
        }
      />

      <section
        aria-label="Listado de usuarios"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
      >
        {!cargando && usuarios.length === 0 ? (
          <EmptyState
            icono={Users}
            titulo="Aún no hay usuarios"
            descripcion="Crea usuarios para tu equipo de trabajo."
          />
        ) : (
          <div className="overflow-x-auto" aria-busy={cargando}>
            <table className="w-full min-w-[640px] divide-y divide-slate-200">
              <caption className="sr-only">Usuarios de la institución</caption>
              <thead className="bg-slate-50">
                <tr>
                  <th scope="col" className={TH}>Usuario</th>
                  <th scope="col" className={TH}>Rol</th>
                  <th scope="col" className={TH}>Estado</th>
                  <th scope="col" className={`${TH} text-right`}>
                    <span className="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {cargando
                  ? [0, 1, 2].map((i) => (
                      <tr key={i} aria-hidden="true">
                        <td className={TD}><Skeleton className="h-8 w-48" /></td>
                        <td className={TD}><Skeleton className="h-5 w-24" /></td>
                        <td className={TD}><Skeleton className="h-5 w-16" /></td>
                        <td className={TD}><Skeleton className="ml-auto h-8 w-9" /></td>
                      </tr>
                    ))
                  : usuarios.map((u) => (
                      <tr key={u.id} className="transition-colors hover:bg-slate-50">
                        <td className={TD}>
                          <p className="font-medium text-slate-900">
                            {u.nombre}
                            {u.id === yo?.id && (
                              <span className="ml-2 text-xs font-normal text-slate-500">(tú)</span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </td>
                        <td className={TD}>
                          <Badge tono={TONO_ROL[u.rol]}>{ROL_ETIQUETA[u.rol]}</Badge>
                        </td>
                        <td className={TD}>
                          {u.activo ? (
                            <Badge tono="exito">Activo</Badge>
                          ) : (
                            <Badge tono="peligro">Desactivado</Badge>
                          )}
                        </td>
                        <td className={`${TD} text-right`}>
                          <IconButton
                            etiqueta={`Editar a ${u.nombre}`}
                            onClick={() => setModo({ tipo: 'editar', usuario: u })}
                          >
                            <Pencil className="size-4" aria-hidden="true" />
                          </IconButton>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modo.tipo === 'nuevo' && (
        <FormularioUsuario
          esYo={false}
          onCerrar={cerrar}
          onActualizar={async () => undefined}
          onCrear={async (d) => {
            try {
              await crearUsuario(d);
              avisar(`Usuario ${d.nombre} creado.`);
              cerrar();
            } catch (e) {
              avisar(mensajeError(e), 'error');
            }
          }}
        />
      )}

      {modo.tipo === 'editar' && (
        <FormularioUsuario
          inicial={modo.usuario}
          esYo={modo.usuario.id === yo?.id}
          onCerrar={cerrar}
          onCrear={async () => undefined}
          onActualizar={async (d) => {
            try {
              await actualizarUsuario(modo.usuario.id, d);
              avisar('Usuario actualizado.');
              cerrar();
            } catch (e) {
              avisar(mensajeError(e), 'error');
            }
          }}
        />
      )}
    </>
  );
}
