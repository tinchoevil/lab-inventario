import { sql } from 'drizzle-orm';
import {
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const ROLES = ['admin', 'encargado', 'lector'] as const;
export type Rol = (typeof ROLES)[number];

export const SISTEMAS = [
  'Windows 7',
  'Windows 8',
  'Windows 10',
  'Windows 11',
  'macOS Monterey',
] as const;
// 'Desconocida': el registro automático no pudo identificar el tipo; se corrige a mano.
export const TIPOS_RAM = ['DDR2', 'DDR3', 'DDR4', 'DDR5', 'Unificada', 'Desconocida'] as const;
export const TIPOS_GRAFICO = ['Integrada', 'Externa'] as const;
export const ORIGENES = ['Automático', 'Manual'] as const;
// Listas de opciones. '' (sin dato) también es válido en los campos que no son obligatorios.
export const TIPOS_EQUIPO = ['Escritorio', 'Laptop', 'Todo en uno', 'Otro'] as const;
export const ESTADOS_EQUIPO = ['Operativo', 'En reparación', 'Dado de baja'] as const;
export const IDIOMAS_TECLADO = ['Español', 'Inglés', 'Otro'] as const;
export const CONEXIONES_TECLADO = ['USB', 'PS/2', 'Inalámbrico'] as const;
export const TIPOS_MONITOR = ['LCD', 'LED', 'CRT', 'Otro'] as const;
export const COLORES = ['Negro', 'Plomo', 'Blanco', 'Otro'] as const;
// 'Sin identificar': el script no pudo saber si es HDD o SSD; se corrige a mano.
export const TIPOS_DISCO = ['HDD', 'SSD', 'M.2', 'Sin identificar'] as const;

// Listas por equipo. Se guardan como JSON dentro de la fila del equipo: siempre se leen y escriben
// completas, y nunca se consulta por ellas. Las columnas simples (hdd_gb, ram_tamano_gb...) se
// mantienen como resumen para filtros y totales.
export interface Disco {
  tipo: (typeof TIPOS_DISCO)[number];
  marca: string;
  modelo: string;
  capacidadGb: number;
}
export interface ModuloRam {
  marca: string;
  modelo: string; // número de parte
  capacidadGb: number;
  tipo: (typeof TIPOS_RAM)[number];
  mhz: number; // 0 = no se conoce
}
export interface TarjetaGrafica {
  tipo: (typeof TIPOS_GRAFICO)[number];
  marca: string;
  modelo: string;
  memoriaMb: number;
}
export interface Monitor {
  marca: string;
  modelo: string;
  serie: string;
  tipo: string; // LCD / LED / CRT / Otro, o '' si no se sabe
  color: string; // Negro / Plomo / Blanco / Otro, o ''
  pulgadas: number; // 0 = no se conoce
}

const ahora = sql`(datetime('now'))`;

export const instituciones = sqliteTable('instituciones', {
  id: text('id').primaryKey(),
  nombre: text('nombre').notNull(),
  // Plan gratuito: 1 laboratorio. Se amplía cuando la institución paga por más.
  maxLaboratorios: integer('max_laboratorios').notNull().default(1),
  // Las instituciones de demostración se crean con un clic y se borran solas.
  esDemo: integer('es_demo', { mode: 'boolean' }).notNull().default(false),
  creadoEn: text('creado_en').notNull().default(ahora),
});

export const usuarios = sqliteTable('usuarios', {
  id: text('id').primaryKey(),
  institucionId: text('institucion_id')
    .notNull()
    .references(() => instituciones.id),
  nombre: text('nombre').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  rol: text('rol', { enum: ROLES }).notNull().default('lector'),
  activo: integer('activo', { mode: 'boolean' }).notNull().default(true),
  creadoEn: text('creado_en').notNull().default(ahora),
});

export const laboratorios = sqliteTable(
  'laboratorios',
  {
    id: text('id').primaryKey(),
    institucionId: text('institucion_id')
      .notNull()
      .references(() => instituciones.id),
    nombre: text('nombre').notNull(),
    ubicacion: text('ubicacion').notNull().default(''),
    // Un encargado ve y edita solo los laboratorios que tiene asignados.
    encargadoId: text('encargado_id').references(() => usuarios.id),
    creadoEn: text('creado_en').notNull().default(ahora),
  },
  (t) => [uniqueIndex('laboratorios_nombre_unico').on(t.institucionId, t.nombre)],
);

export const equipos = sqliteTable(
  'equipos',
  {
    id: text('id').primaryKey(),
    // Se repite aquí para filtrar siempre por institución sin depender de un join.
    institucionId: text('institucion_id')
      .notNull()
      .references(() => instituciones.id),
    laboratorioId: text('laboratorio_id')
      .notNull()
      .references(() => laboratorios.id),
    numero: integer('numero').notNull(),
    procesador: text('procesador').notNull(),

    placaSocket: text('placa_socket').notNull().default(''),
    placaMarca: text('placa_marca').notNull().default(''),
    placaModelo: text('placa_modelo').notNull().default(''),
    placaChipset: text('placa_chipset').notNull().default(''),

    ramSlotsTotal: integer('ram_slots_total').notNull(),
    ramSlotsOcupados: integer('ram_slots_ocupados').notNull(),
    ramTamanoGb: real('ram_tamano_gb').notNull(),
    ramTipo: text('ram_tipo', { enum: TIPOS_RAM }).notNull(),
    // 0 = no se conoce
    ramMaxGb: real('ram_max_gb').notNull().default(0),

    graficosTipo: text('graficos_tipo', { enum: TIPOS_GRAFICO }).notNull(),
    graficosMemoriaMb: integer('graficos_memoria_mb').notNull().default(0),

    hddGb: real('hdd_gb').notNull().default(0),
    ssdGb: real('ssd_gb').notNull().default(0),

    discos: text('discos', { mode: 'json' }).$type<Disco[]>().notNull().default(sql`'[]'`),
    modulosRam: text('modulos_ram', { mode: 'json' }).$type<ModuloRam[]>().notNull().default(sql`'[]'`),
    tarjetasGraficas: text('tarjetas_graficas', { mode: 'json' })
      .$type<TarjetaGrafica[]>()
      .notNull()
      .default(sql`'[]'`),
    monitores: text('monitores', { mode: 'json' }).$type<Monitor[]>().notNull().default(sql`'[]'`),

    sistemaOperativo: text('sistema_operativo', { enum: SISTEMAS }).notNull(),

    tecladoMarca: text('teclado_marca').notNull().default(''),
    tecladoCodigo: text('teclado_codigo').notNull().default(''),
    mouseMarca: text('mouse_marca').notNull().default(''),
    mouseCodigo: text('mouse_codigo').notNull().default(''),
    monitorMarca: text('monitor_marca').notNull().default(''),
    monitorCodigo: text('monitor_codigo').notNull().default(''),

    equipoMarca: text('equipo_marca').notNull().default(''),
    equipoModelo: text('equipo_modelo').notNull().default(''),
    equipoSerie: text('equipo_serie').notNull().default(''),
    tipoEquipo: text('tipo_equipo').notNull().default(''),
    codigoInventario: text('codigo_inventario').notNull().default(''),
    estadoEquipo: text('estado_equipo').notNull().default('Operativo'),
    ubicacion: text('ubicacion').notNull().default(''),
    observaciones: text('observaciones').notNull().default(''),
    tecladoIdioma: text('teclado_idioma').notNull().default(''),
    tecladoConexion: text('teclado_conexion').notNull().default(''),

    origen: text('origen', { enum: ORIGENES }).notNull().default('Manual'),
    // Huella estable de la máquina (la calcula el servidor). Permite que volver a
    // ejecutar el script actualice el mismo equipo en vez de duplicarlo. NULL = manual.
    identificador: text('identificador'),
    creadoEn: text('creado_en').notNull().default(ahora),
    actualizadoEn: text('actualizado_en').notNull().default(ahora),
  },
  (t) => [
    uniqueIndex('equipos_numero_por_lab').on(t.laboratorioId, t.numero),
    uniqueIndex('equipos_identificador_por_lab').on(t.laboratorioId, t.identificador),
  ],
);

// Credenciales de los scripts de registro automático. Solo se guarda el hash.
export const labTokens = sqliteTable('lab_tokens', {
  id: text('id').primaryKey(),
  institucionId: text('institucion_id')
    .notNull()
    .references(() => instituciones.id),
  laboratorioId: text('laboratorio_id')
    .notNull()
    .references(() => laboratorios.id),
  nombre: text('nombre').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  // Primeros caracteres, para reconocer el token en la lista sin revelarlo.
  prefijo: text('prefijo').notNull(),
  creadoEn: text('creado_en').notNull().default(ahora),
  ultimoUso: text('ultimo_uso'),
  revocadoEn: text('revocado_en'),
});

export type Institucion = typeof instituciones.$inferSelect;
export type Usuario = typeof usuarios.$inferSelect;
export type Laboratorio = typeof laboratorios.$inferSelect;
export type EquipoFila = typeof equipos.$inferSelect;
