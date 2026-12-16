import type {
  CambiosUsuario,
  Equipo,
  EquipoInput,
  Laboratorio,
  LaboratorioInput,
  NuevoUsuario,
  Plataforma,
  ReporteEquipo,
  ResultadoImportacion,
  Rol,
  TokenCreado,
  TokenLab,
  UsuarioAdmin,
} from './types';

export const BASE: string = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  institucion: { id: string; nombre: string; maxLaboratorios: number; esDemo: boolean };
}

export interface SesionRespuesta {
  accessToken: string;
  usuario: Usuario;
}

export type FormatoExport = 'xlsx' | 'pdf';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const GENERICOS: Record<number, string> = {
  400: 'Revisa los datos ingresados.',
  403: 'No tienes permiso para realizar esta acción.',
  404: 'No se encontró lo que buscabas.',
  409: 'Ya existe un registro con esos datos.',
  429: 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.',
};

// Mensajes en inglés que Nest devuelve por defecto: no se muestran tal cual.
const POR_DEFECTO_NEST = new Set([
  'Forbidden resource',
  'Not Found',
  'Unauthorized',
  'Bad Request',
  'Conflict',
]);

function mensajeDeError(status: number, servidor: unknown, conSesion: boolean): string {
  if (status === 401) {
    return conSesion
      ? 'Tu sesión expiró. Inicia sesión de nuevo.'
      : 'Correo o contraseña incorrectos.';
  }
  // Los mensajes que redacta el servidor (límite del plan, duplicados…) sí son útiles.
  if (
    [400, 403, 404, 409].includes(status) &&
    typeof servidor === 'string' &&
    !POR_DEFECTO_NEST.has(servidor)
  ) {
    return servidor;
  }
  return GENERICOS[status] ?? 'Ocurrió un error inesperado.';
}

interface Opciones {
  method?: string;
  body?: unknown;
  token?: string;
}

async function request<T>(path: string, init: Opciones = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor.');
  }

  if (!res.ok) {
    let servidor: unknown;
    try {
      servidor = ((await res.json()) as { message?: unknown }).message;
    } catch {
      /* la respuesta de error no traía JSON */
    }
    throw new ApiError(res.status, mensajeDeError(res.status, servidor, Boolean(init.token)));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

async function descargar(
  path: string,
  token: string,
): Promise<{ blob: Blob; nombre: string }> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor.');
  }
  if (!res.ok) {
    let servidor: unknown;
    try {
      servidor = ((await res.json()) as { message?: unknown }).message;
    } catch {
      /* sin cuerpo JSON */
    }
    throw new ApiError(res.status, mensajeDeError(res.status, servidor, true));
  }
  const cabecera = res.headers.get('Content-Disposition') ?? '';
  const nombre = /filename="([^"]+)"/.exec(cabecera)?.[1] ?? 'inventario';
  return { blob: await res.blob(), nombre };
}

// El origen (Automático / Manual) lo decide el servidor, así que no se envía.
function cuerpoEquipo(input: EquipoInput): Omit<EquipoInput, 'origen'> {
  const { origen: _origen, ...resto } = input;
  return resto;
}

export const api = {
  login: (email: string, password: string) =>
    request<SesionRespuesta>('/auth/login', { method: 'POST', body: { email, password } }),
  register: (data: { institucion: string; nombre: string; email: string; password: string }) =>
    request<SesionRespuesta>('/auth/register', { method: 'POST', body: data }),
  demo: () => request<SesionRespuesta>('/auth/demo', { method: 'POST' }),
  exportar: (token: string, tipo: 'laboratorio' | 'equipo', id: string, formato: FormatoExport) =>
    descargar(`/exportar/${tipo}/${encodeURIComponent(id)}?formato=${formato}`, token),
  registro: {
    tokens: {
      listar: (token: string, labId: string) =>
        request<TokenLab[]>(`/laboratorios/${encodeURIComponent(labId)}/tokens`, { token }),
      crear: (token: string, labId: string, nombre: string) =>
        request<TokenCreado>(`/laboratorios/${encodeURIComponent(labId)}/tokens`, {
          method: 'POST',
          body: { nombre },
          token,
        }),
      revocar: (token: string, labId: string, id: string) =>
        request<void>(`/laboratorios/${encodeURIComponent(labId)}/tokens/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          token,
        }),
    },
    importar: (token: string, labId: string, equipos: ReporteEquipo[]) =>
      request<{ resultados: ResultadoImportacion[] }>(
        `/laboratorios/${encodeURIComponent(labId)}/importar`,
        { method: 'POST', body: { equipos }, token },
      ),
    // Público: son los mismos scripts para todos; el token se inserta en el navegador.
    script: async (plataforma: Plataforma): Promise<string> => {
      let res: Response;
      try {
        res = await fetch(`${BASE}/agente/scripts/${plataforma}`);
      } catch {
        throw new ApiError(0, 'No se pudo conectar con el servidor.');
      }
      if (!res.ok) throw new ApiError(res.status, 'No se pudo descargar el script.');
      return res.text();
    },
  },
  me: (token: string) => request<Usuario>('/auth/me', { token }),

  laboratorios: {
    listar: (token: string) => request<Laboratorio[]>('/laboratorios', { token }),
    crear: (token: string, d: LaboratorioInput) =>
      request<Laboratorio>('/laboratorios', { method: 'POST', body: d, token }),
    actualizar: (token: string, id: string, d: Partial<LaboratorioInput>) =>
      request<Laboratorio>(`/laboratorios/${id}`, { method: 'PATCH', body: d, token }),
    eliminar: (token: string, id: string) =>
      request<void>(`/laboratorios/${id}`, { method: 'DELETE', token }),
  },

  equipos: {
    listar: (token: string) => request<Equipo[]>('/equipos', { token }),
    crear: (token: string, d: EquipoInput) =>
      request<Equipo>('/equipos', { method: 'POST', body: cuerpoEquipo(d), token }),
    actualizar: (token: string, id: string, d: EquipoInput) =>
      request<Equipo>(`/equipos/${id}`, { method: 'PUT', body: cuerpoEquipo(d), token }),
    eliminar: (token: string, id: string) =>
      request<void>(`/equipos/${id}`, { method: 'DELETE', token }),
  },

  usuarios: {
    listar: (token: string) => request<UsuarioAdmin[]>('/usuarios', { token }),
    crear: (token: string, d: NuevoUsuario) =>
      request<UsuarioAdmin>('/usuarios', { method: 'POST', body: d, token }),
    actualizar: (token: string, id: string, d: CambiosUsuario) =>
      request<UsuarioAdmin>(`/usuarios/${id}`, { method: 'PATCH', body: d, token }),
  },
};
