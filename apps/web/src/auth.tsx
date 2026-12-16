import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError, type SesionRespuesta, type Usuario } from './api';

const CLAVE = 'lab-inventario:token';

function leerToken(): string | null {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}
function guardarToken(t: string | null) {
  try {
    if (t) localStorage.setItem(CLAVE, t);
    else localStorage.removeItem(CLAVE);
  } catch {
    /* almacenamiento no disponible: la sesión dura solo esta pestaña */
  }
}

interface AuthCtx {
  usuario: Usuario | null;
  token: string | null;
  cargando: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (d: {
    institucion: string;
    nombre: string;
    email: string;
    password: string;
  }) => Promise<void>;
  entrarDemo: () => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(leerToken);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState<boolean>(() => leerToken() !== null);
  const tokenInicial = useRef(token);

  // Al abrir la app, si hay un token guardado se valida contra la API.
  useEffect(() => {
    const t = tokenInicial.current;
    if (!t) return;
    api
      .me(t)
      .then(setUsuario)
      .catch((e) => {
        // Solo se descarta el token si la API lo rechaza; un fallo de red no lo borra.
        if (e instanceof ApiError && e.status === 401) {
          guardarToken(null);
          setToken(null);
        }
      })
      .finally(() => setCargando(false));
  }, []);

  const iniciar = useCallback((r: SesionRespuesta) => {
    guardarToken(r.accessToken);
    setToken(r.accessToken);
    setUsuario(r.usuario);
  }, []);

  const logout = useCallback(() => {
    guardarToken(null);
    setToken(null);
    setUsuario(null);
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      usuario,
      token,
      cargando,
      login: async (email, password) => iniciar(await api.login(email, password)),
      register: async (d) => iniciar(await api.register(d)),
      entrarDemo: async () => iniciar(await api.demo()),
      logout,
    }),
    [usuario, token, cargando, iniciar, logout],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
