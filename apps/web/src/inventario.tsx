import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { guardarBlob } from './lib/descarga';
import { api, ApiError, type FormatoExport } from './api';
import { useAuth } from './auth';
import { mensajeError } from './lib/errores';
import type {
  CambiosUsuario,
  Equipo,
  EquipoInput,
  Laboratorio,
  LaboratorioInput,
  NuevoUsuario,
  UsuarioAdmin,
} from './types';

interface InventarioCtx {
  cargando: boolean;
  error: string;
  recargar: () => void;
  laboratorios: Laboratorio[];
  equipos: Equipo[];
  // Solo se carga para administradores; para el resto queda vacío.
  usuarios: UsuarioAdmin[];
  guardarEquipo: (input: EquipoInput, id?: string) => Promise<void>;
  eliminarEquipo: (id: string) => Promise<void>;
  crearLaboratorio: (d: LaboratorioInput) => Promise<void>;
  actualizarLaboratorio: (id: string, d: Partial<LaboratorioInput>) => Promise<void>;
  eliminarLaboratorio: (id: string) => Promise<void>;
  crearUsuario: (d: NuevoUsuario) => Promise<void>;
  actualizarUsuario: (id: string, d: CambiosUsuario) => Promise<void>;
  /** Ejecuta una llamada autenticada; si la sesión expiró, cierra la sesión. */
  llamar: <T,>(llamada: (token: string) => Promise<T>) => Promise<T>;
  exportar: (tipo: 'laboratorio' | 'equipo', id: string, formato: FormatoExport) => Promise<void>;
}

const Ctx = createContext<InventarioCtx | null>(null);

const porNombre = <T extends { nombre: string }>(a: T, b: T) =>
  a.nombre.localeCompare(b.nombre, 'es');

export function InventarioProvider({ children }: { children: ReactNode }) {
  const { token, usuario, logout } = useAuth();
  const esAdmin = usuario?.rol === 'admin';

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [laboratorios, setLaboratorios] = useState<Laboratorio[]>([]);
  const [equipos, setEquipos] = useState<Equipo[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);

  useEffect(() => {
    if (!token) return;
    let cancelado = false;
    setCargando(true);
    setError('');

    Promise.all([
      api.laboratorios.listar(token),
      api.equipos.listar(token),
      esAdmin ? api.usuarios.listar(token) : Promise.resolve<UsuarioAdmin[]>([]),
    ])
      .then(([labs, eqs, usrs]) => {
        if (cancelado) return;
        setLaboratorios(labs);
        setEquipos(eqs);
        setUsuarios(usrs);
      })
      .catch((e) => {
        if (cancelado) return;
        if (e instanceof ApiError && e.status === 401) logout();
        else setError(mensajeError(e));
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [token, esAdmin, version, logout]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  // Ejecuta una llamada con el token; si el servidor lo rechaza, cierra la sesión.
  const ejecutar = useCallback(
    async <T,>(llamada: (t: string) => Promise<T>): Promise<T> => {
      if (!token) throw new ApiError(401, 'Tu sesión expiró. Inicia sesión de nuevo.');
      try {
        return await llamada(token);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) logout();
        throw e;
      }
    },
    [token, logout],
  );

  // Pide el archivo al servidor y lo entrega al navegador como descarga.
  const exportar = useCallback(
    async (tipo: 'laboratorio' | 'equipo', id: string, formato: FormatoExport) => {
      const { blob, nombre } = await ejecutar((t) => api.exportar(t, tipo, id, formato));
      guardarBlob(blob, nombre);
    },
    [ejecutar],
  );

  const guardarEquipo = useCallback(
    async (input: EquipoInput, id?: string) => {
      const r = id
        ? await ejecutar((t) => api.equipos.actualizar(t, id, input))
        : await ejecutar((t) => api.equipos.crear(t, input));
      setEquipos((prev) => (id ? prev.map((e) => (e.id === id ? r : e)) : [...prev, r]));
    },
    [ejecutar],
  );

  const eliminarEquipo = useCallback(
    async (id: string) => {
      await ejecutar((t) => api.equipos.eliminar(t, id));
      setEquipos((prev) => prev.filter((e) => e.id !== id));
    },
    [ejecutar],
  );

  const crearLaboratorio = useCallback(
    async (d: LaboratorioInput) => {
      const r = await ejecutar((t) => api.laboratorios.crear(t, d));
      setLaboratorios((prev) => [...prev, r].sort(porNombre));
    },
    [ejecutar],
  );

  const actualizarLaboratorio = useCallback(
    async (id: string, d: Partial<LaboratorioInput>) => {
      const r = await ejecutar((t) => api.laboratorios.actualizar(t, id, d));
      setLaboratorios((prev) => prev.map((l) => (l.id === id ? r : l)).sort(porNombre));
    },
    [ejecutar],
  );

  const eliminarLaboratorio = useCallback(
    async (id: string) => {
      await ejecutar((t) => api.laboratorios.eliminar(t, id));
      setLaboratorios((prev) => prev.filter((l) => l.id !== id));
      // El servidor también borra los equipos del laboratorio.
      setEquipos((prev) => prev.filter((e) => e.laboratorioId !== id));
    },
    [ejecutar],
  );

  const crearUsuario = useCallback(
    async (d: NuevoUsuario) => {
      const r = await ejecutar((t) => api.usuarios.crear(t, d));
      setUsuarios((prev) => [...prev, r].sort(porNombre));
    },
    [ejecutar],
  );

  const actualizarUsuario = useCallback(
    async (id: string, d: CambiosUsuario) => {
      const r = await ejecutar((t) => api.usuarios.actualizar(t, id, d));
      setUsuarios((prev) => prev.map((u) => (u.id === id ? r : u)).sort(porNombre));
      // Cambiar el rol o desactivar a un encargado le retira sus laboratorios en el servidor.
      setLaboratorios(await ejecutar((t) => api.laboratorios.listar(t)));
    },
    [ejecutar],
  );

  const value = useMemo<InventarioCtx>(
    () => ({
      cargando,
      error,
      recargar,
      laboratorios,
      equipos,
      usuarios,
      llamar: ejecutar,
      exportar,
      guardarEquipo,
      eliminarEquipo,
      crearLaboratorio,
      actualizarLaboratorio,
      eliminarLaboratorio,
      crearUsuario,
      actualizarUsuario,
    }),
    [
      cargando,
      error,
      recargar,
      laboratorios,
      equipos,
      usuarios,
      ejecutar,
      exportar,
      guardarEquipo,
      eliminarEquipo,
      crearLaboratorio,
      actualizarLaboratorio,
      eliminarLaboratorio,
      crearUsuario,
      actualizarUsuario,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useInventario(): InventarioCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useInventario debe usarse dentro de InventarioProvider');
  return ctx;
}
