export const SISTEMAS = [
  'Windows 7',
  'Windows 8',
  'Windows 10',
  'Windows 11',
  'macOS Monterey',
] as const;
export type SistemaOperativo = (typeof SISTEMAS)[number];

// 'Desconocida': el registro automático no pudo identificar el tipo; se corrige a mano.
export const TIPOS_RAM = ['DDR2', 'DDR3', 'DDR4', 'DDR5', 'Unificada', 'Desconocida'] as const;
export type TipoRam = (typeof TIPOS_RAM)[number];

export type TipoGrafico = 'Integrada' | 'Externa';

// 'Sin identificar': el script no pudo saber si es HDD o SSD; se corrige a mano.
export const TIPOS_DISCO = ['HDD', 'SSD', 'M.2', 'Sin identificar'] as const;
export type TipoDisco = (typeof TIPOS_DISCO)[number];

export interface Disco {
  tipo: TipoDisco;
  marca: string;
  modelo: string;
  capacidadGb: number;
}
export interface ModuloRam {
  marca: string;
  modelo: string; // número de parte
  capacidadGb: number;
  tipo: TipoRam;
  mhz: number; // 0 = no se conoce
}
export interface TarjetaGrafica {
  tipo: TipoGrafico;
  marca: string;
  modelo: string;
  memoriaMb: number;
}
export interface MonitorEquipo {
  marca: string;
  modelo: string;
  serie: string;
  tipo: '' | 'LCD' | 'LED' | 'CRT' | 'Otro';
  color: '' | 'Negro' | 'Plomo' | 'Blanco' | 'Otro';
  pulgadas: number; // 0 = no se conoce
}
export type OrigenRegistro = 'Automático' | 'Manual';

export type Rol = 'admin' | 'encargado' | 'lector';

export interface Periferico {
  marca: string;
  codigo: string;
}
// El idioma ('' = sin indicar) importa porque hay teclados con ñ y sin ñ.
export interface Teclado extends Periferico {
  idioma: '' | 'Español' | 'Inglés' | 'Otro';
  conexion: '' | 'USB' | 'PS/2' | 'Inalámbrico';
}
export interface InfoEquipo {
  marca: string;
  modelo: string;
  serie: string;
  tipo: '' | 'Escritorio' | 'Laptop' | 'Todo en uno' | 'Otro';
}
export type EstadoEquipo = 'Operativo' | 'En reparación' | 'Dado de baja';

export interface Laboratorio {
  id: string;
  nombre: string;
  ubicacion: string;
  encargado: { id: string; nombre: string } | null;
}

export interface LaboratorioInput {
  nombre: string;
  ubicacion?: string;
  // null quita al encargado; undefined lo deja como está.
  encargadoId?: string | null;
}

export interface Equipo {
  id: string;
  laboratorioId: string;
  numero: number;
  procesador: string;
  placa: { socket: string; marca: string; modelo: string; chipset: string };
  // maxGb = 0 significa "no se conoce"
  ram: {
    slotsTotal: number;
    slotsOcupados: number;
    tamanoGb: number;
    tipo: TipoRam;
    maxGb: number;
  };
  graficos: { tipo: TipoGrafico; memoriaMb: number };
  // Resumen calculado por el servidor a partir de las listas.
  almacenamiento: { hddGb: number; ssdGb: number };
  discos: Disco[];
  modulosRam: ModuloRam[];
  tarjetasGraficas: TarjetaGrafica[];
  monitores: MonitorEquipo[];
  sistemaOperativo: SistemaOperativo;
  teclado: Teclado;
  mouse: Periferico;
  monitor: Periferico;
  equipo: InfoEquipo;
  codigoInventario: string;
  estado: EstadoEquipo;
  ubicacion: string;
  observaciones: string;
  origen: OrigenRegistro;
}

export type EquipoInput = Omit<Equipo, 'id'>;

export interface UsuarioAdmin {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  activo: boolean;
  creadoEn: string;
}

export interface NuevoUsuario {
  nombre: string;
  email: string;
  password: string;
  rol: Rol;
}

export interface CambiosUsuario {
  nombre?: string;
  rol?: Rol;
  activo?: boolean;
  password?: string;
}

// ---- Registro automático ----

export interface TokenLab {
  id: string;
  nombre: string;
  /** Primeros caracteres del token, para reconocerlo en la lista. */
  prefijo: string;
  creadoEn: string;
  ultimoUso: string | null;
  revocado: boolean;
}

/** Solo la respuesta de crear incluye el token completo; después ya no se puede ver. */
export interface TokenCreado extends TokenLab {
  token: string;
}

/** Lo que detecta un script (el servidor lo valida y lo traduce al formato del inventario). */
export interface ReporteEquipo {
  plataforma: 'windows' | 'macos';
  numero?: number;
  procesador?: string;
  so?: { nombre?: string };
  [campo: string]: unknown;
}

export interface ResultadoImportacion {
  indice: number;
  ok: boolean;
  accion?: 'creado' | 'actualizado';
  numero?: number;
  advertencias: string[];
  error?: string;
}

export type Plataforma = 'windows' | 'macos';
