import { Inject, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, lt, sql } from 'drizzle-orm';
import { DB, Db } from '../db/db.module.js';
import {
  equipos,
  instituciones,
  labTokens,
  laboratorios,
  usuarios,
  type Disco,
  type ModuloRam,
  type TarjetaGrafica,
} from '../db/schema.js';

const HORAS_DE_VIDA = 24;
const MAXIMO_DEMOS = 100;

type Fila = typeof equipos.$inferInsert;
type Base = Pick<Fila, 'institucionId' | 'laboratorioId'>;

// PCs de un laboratorio de colegio: mezcla de equipos viejos y nuevos para que
// el panel tenga alertas reales (Windows 7, poca RAM, sin SSD).
const PCS = [
  ['Intel Core i5-2400', 'LGA1155', 'Dell Inc.', '06D7TR', 'H61', 4, 8, 'DDR3', 16, 500, 256, 'Windows 10', 'Dell', 'KB216', 'Dell', 'MS111', 'Dell', 'E1914H'],
  ['Intel Core i5-2400', 'LGA1155', 'Dell Inc.', '06D7TR', 'H61', 4, 4, 'DDR3', 16, 500, 0, 'Windows 7', 'Dell', 'KB216', 'Dell', 'MS111', 'Dell', 'E1914H'],
  ['Intel Core i3-3220', 'LGA1155', 'Gigabyte', 'GA-H61M-S2PV', 'H61', 2, 4, 'DDR3', 16, 500, 0, 'Windows 7', 'Genius', 'KB-110', 'Genius', 'DX-110', 'LG', '20M37A'],
  ['Intel Core i3-3220', 'LGA1155', 'Gigabyte', 'GA-H61M-S2PV', 'H61', 2, 8, 'DDR3', 16, 500, 120, 'Windows 10', 'Genius', 'KB-110', 'Genius', 'DX-110', 'LG', '20M37A'],
  ['Intel Core i5-4590', 'LGA1150', 'Gigabyte', 'GA-H81M-S1', 'H81', 2, 8, 'DDR3', 16, 1000, 240, 'Windows 10', 'HP', 'KU-1156', 'HP', 'MOFYUO', 'HP', 'V194'],
  ['Intel Core i5-4590', 'LGA1150', 'Gigabyte', 'GA-H81M-S1', 'H81', 2, 8, 'DDR3', 16, 1000, 240, 'Windows 10', 'HP', 'KU-1156', 'HP', 'MOFYUO', 'HP', 'V194'],
  ['Intel Core i5-6500', 'LGA1151', 'Gigabyte', 'GA-H110M-S2', 'H110', 2, 8, 'DDR4', 32, 0, 256, 'Windows 10', 'Logitech', 'K120', 'Logitech', 'B100', 'Samsung', 'S19F350'],
  ['Intel Core i5-6500', 'LGA1151', 'Gigabyte', 'GA-H110M-S2', 'H110', 2, 8, 'DDR4', 32, 0, 256, 'Windows 10', 'Logitech', 'K120', 'Logitech', 'B100', 'Samsung', 'S19F350'],
  ['Intel Core i3-8100', 'LGA1151', 'MSI', 'H310M PRO-VDH', 'H310', 2, 8, 'DDR4', 32, 1000, 0, 'Windows 10', 'Logitech', 'K120', 'Logitech', 'B100', 'LG', '22MK430H'],
  ['Intel Core i3-8100', 'LGA1151', 'MSI', 'H310M PRO-VDH', 'H310', 2, 4, 'DDR4', 32, 1000, 0, 'Windows 10', 'Logitech', 'K120', 'Logitech', 'B100', 'LG', '22MK430H'],
  ['AMD Ryzen 5 3400G', 'AM4', 'ASRock', 'A320M-HDV', 'A320', 2, 16, 'DDR4', 32, 0, 480, 'Windows 11', 'Logitech', 'MK270', 'Logitech', 'MK270', 'AOC', '22B1H'],
  ['AMD Ryzen 5 3400G', 'AM4', 'ASRock', 'A320M-HDV', 'A320', 2, 16, 'DDR4', 32, 0, 480, 'Windows 11', 'Logitech', 'MK270', 'Logitech', 'MK270', 'AOC', '22B1H'],
  ['AMD Ryzen 5 5600G', 'AM4', 'MSI', 'B450M-A PRO MAX', 'B450', 4, 16, 'DDR4', 64, 0, 512, 'Windows 11', 'Logitech', 'MK270', 'Logitech', 'MK270', 'AOC', '24B1H'],
  ['AMD Ryzen 5 5600G', 'AM4', 'MSI', 'B450M-A PRO MAX', 'B450', 4, 16, 'DDR4', 64, 0, 512, 'Windows 11', 'Logitech', 'MK270', 'Logitech', 'MK270', 'AOC', '24B1H'],
] as const;

// Detalle con marcas para que la demo muestre varios dispositivos por equipo.
function discosDemo(hdd: number, ssd: number, i: number): Disco[] {
  const l: Disco[] = [];
  if (ssd > 0) {
    l.push(
      ssd >= 480
        ? { tipo: 'M.2', marca: 'Kingston', modelo: 'NV2 SNV2S/500G', capacidadGb: ssd }
        : { tipo: 'SSD', marca: 'Kingston', modelo: 'SA400S37240G', capacidadGb: ssd },
    );
  }
  if (hdd > 0) l.push({ tipo: 'HDD', marca: i % 2 ? 'Seagate' : 'Western Digital', modelo: i % 2 ? 'ST500DM002' : 'WD5000AAKX', capacidadGb: hdd });
  if (i === 4) l.push({ tipo: 'HDD', marca: 'Seagate', modelo: 'ST1000DM010', capacidadGb: 1000 });
  return l;
}

function ramDemo(total: number, tipo: ModuloRam['tipo'], mhz: number, marca: string): ModuloRam[] {
  const n = total >= 16 ? 2 : 1;
  return Array.from({ length: n }, (_, k) => ({
    marca,
    modelo: tipo === 'DDR3' ? 'KVR1333D3N9/4G' : 'KVR26N19S8/8',
    capacidadGb: total / n,
    tipo,
    mhz,
  })) ;
}

function graficosDemo(p: string, mem: number): TarjetaGrafica[] {
  return p.startsWith('AMD')
    ? [{ tipo: 'Integrada', marca: 'AMD', modelo: 'Radeon Vega 8', memoriaMb: mem }]
    : [{ tipo: 'Integrada', marca: 'Intel', modelo: p.includes('i5-6') || p.includes('i3-8') ? 'HD Graphics 530' : 'HD Graphics 2000', memoriaMb: mem }];
}

const MARCAS_EQUIPO = [
  ['Dell', 'OptiPlex 3020'],
  ['HP', 'ProDesk 400 G3'],
  ['Lenovo', 'ThinkCentre M700'],
];

// Tamaño tomado del modelo ("E1914H" → 19"); los dos primeros dígitos suelen ser las pulgadas.
function monitorDemo(marca: string, modelo: string, i: number) {
  const pulgadas = Number(/(\d{2})/.exec(modelo)?.[1] ?? 0);
  return {
    marca,
    modelo,
    serie: '',
    tipo: pulgadas <= 19 ? 'LCD' : 'LED',
    color: i % 3 === 2 ? 'Plomo' : 'Negro',
    pulgadas,
  };
}

function equiposWindows(base: Base): Fila[] {
  return PCS.map((p, i) => ({
    ...base,
    id: randomUUID(),
    numero: i + 1,
    procesador: p[0],
    placaSocket: p[1],
    placaMarca: p[2],
    placaModelo: p[3],
    placaChipset: p[4],
    ramSlotsTotal: p[5],
    ramSlotsOcupados: p[6] >= 16 ? 2 : 1,
    ramTamanoGb: p[6],
    ramTipo: p[7],
    ramMaxGb: p[8],
    graficosTipo: 'Integrada',
    graficosMemoriaMb: i === 0 ? 2048 : 1024,
    hddGb: p[9] + (i === 4 ? 1000 : 0),
    ssdGb: p[10],
    discos: discosDemo(p[9], p[10], i),
    modulosRam: ramDemo(p[6], p[7], p[7] === 'DDR3' ? 1333 : 2666, i < 6 ? 'Kingston' : 'Crucial'),
    tarjetasGraficas: graficosDemo(p[0], i === 0 ? 2048 : 1024),
    monitores: [monitorDemo(p[16], p[17], i)],
    equipoMarca: MARCAS_EQUIPO[i % 3][0],
    equipoModelo: MARCAS_EQUIPO[i % 3][1],
    equipoSerie: `DEMO${String(1000 + i * 37)}`,
    tipoEquipo: 'Escritorio',
    codigoInventario: `LAB-W-${String(i + 1).padStart(3, '0')}`,
    estadoEquipo: i === 2 ? 'En reparación' : 'Operativo',
    ubicacion: `Fila ${Math.floor(i / 5) + 1}, mesa ${(i % 5) + 1}`,
    observaciones: i === 2 ? 'No enciende; se envió a revisión de la fuente.' : '',
    tecladoIdioma: i % 4 === 3 ? 'Inglés' : 'Español',
    tecladoConexion: 'USB',
    sistemaOperativo: p[11],
    tecladoMarca: p[12],
    tecladoCodigo: p[13],
    mouseMarca: p[14],
    mouseCodigo: p[15],
    monitorMarca: p[16],
    monitorCodigo: p[17],
    // El primero simula uno detectado por el script y el resto cargados a mano.
    origen: i < 3 ? 'Automático' : 'Manual',
  }));
}

function equiposMac(base: Base): Fila[] {
  return Array.from({ length: 6 }, (_, i) => ({
    ...base,
    id: randomUUID(),
    numero: i + 1,
    procesador: i < 4 ? 'Apple M1' : 'Intel Core i5-7360U',
    placaSocket: '',
    placaMarca: 'Apple',
    placaModelo: i < 4 ? 'iMac21,1' : 'iMac18,1',
    placaChipset: '',
    ramSlotsTotal: i < 4 ? 0 : 2,
    ramSlotsOcupados: i < 4 ? 0 : 2,
    ramTamanoGb: i < 4 ? 8 : 16,
    ramTipo: i < 4 ? 'Unificada' : 'DDR4',
    ramMaxGb: i < 4 ? 16 : 32,
    graficosTipo: 'Integrada',
    graficosMemoriaMb: 0,
    hddGb: 0,
    ssdGb: i < 4 ? 256 : 512,
    discos: [{ tipo: 'SSD', marca: 'Apple', modelo: i < 4 ? 'APPLE SSD AP0256Q' : 'APPLE SSD AP0512M', capacidadGb: i < 4 ? 256 : 512 }],
    modulosRam: i < 4 ? [] : [
      { marca: 'Samsung', modelo: 'M471A2K43CB1-CTD', capacidadGb: 8, tipo: 'DDR4', mhz: 2400 },
      { marca: 'Samsung', modelo: 'M471A2K43CB1-CTD', capacidadGb: 8, tipo: 'DDR4', mhz: 2400 },
    ],
    tarjetasGraficas: [i < 4
      ? { tipo: 'Integrada' as const, marca: 'Apple', modelo: 'M1 (8 núcleos)', memoriaMb: 0 }
      : { tipo: 'Integrada' as const, marca: 'Intel', modelo: 'Iris Plus Graphics 640', memoriaMb: 1536 }],
    monitores: [
      { marca: 'Apple', modelo: i < 4 ? 'Retina 4.5K 24"' : 'Retina 4K 21.5"', serie: '', tipo: 'LED', color: 'Plomo', pulgadas: i < 4 ? 24 : 21.5 },
    ],
    equipoMarca: 'Apple',
    equipoModelo: i < 4 ? 'iMac 24" (2021)' : 'iMac 21.5" (2017)',
    equipoSerie: `C02DEMO${i + 1}`,
    tipoEquipo: 'Todo en uno',
    codigoInventario: `LAB-M-${String(i + 1).padStart(3, '0')}`,
    estadoEquipo: 'Operativo',
    ubicacion: `Mesa ${i + 1}`,
    observaciones: '',
    tecladoIdioma: 'Español',
    tecladoConexion: 'Inalámbrico',
    sistemaOperativo: 'macOS Monterey',
    tecladoMarca: 'Apple',
    tecladoCodigo: 'Magic Keyboard',
    mouseMarca: 'Apple',
    mouseCodigo: 'Magic Mouse 2',
    monitorMarca: 'Apple',
    monitorCodigo: i < 4 ? 'Retina 4.5K 24"' : 'Retina 4K 21.5"',
    origen: 'Automático' as const,
  }));
}

@Injectable()
export class DemoService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Crea una institución de demostración aislada y devuelve el id de su administrador. */
  async crear(): Promise<string> {
    await this.limpiar();

    const institucionId = randomUUID();
    const adminId = randomUUID();
    const encargadoId = randomUUID();
    const lectorId = randomUUID();
    const lab1 = randomUUID();
    const lab2 = randomUUID();
    const sufijo = randomUUID().slice(0, 8);
    // Nadie conoce esta contraseña: a las cuentas demo solo se entra con el botón.
    const passwordHash = await bcrypt.hash(randomUUID(), 10);

    await this.db.transaction(async (tx) => {
      await tx.insert(instituciones).values({
        id: institucionId,
        nombre: 'Colegio Demo',
        maxLaboratorios: 3,
        esDemo: true,
      });
      await tx.insert(usuarios).values([
        { id: adminId, institucionId, nombre: 'Visitante Demo', email: `demo-${sufijo}-admin@demo.invalid`, passwordHash, rol: 'admin' },
        { id: encargadoId, institucionId, nombre: 'Marcela Quiroga', email: `demo-${sufijo}-enc@demo.invalid`, passwordHash, rol: 'encargado' },
        { id: lectorId, institucionId, nombre: 'Luis Rojas', email: `demo-${sufijo}-lec@demo.invalid`, passwordHash, rol: 'lector' },
      ]);
      await tx.insert(laboratorios).values([
        { id: lab1, institucionId, nombre: 'Laboratorio 3', ubicacion: 'Bloque B · Planta baja', encargadoId },
        { id: lab2, institucionId, nombre: 'Sala de diseño (Mac)', ubicacion: 'Bloque A · Primer piso', encargadoId: adminId },
      ]);
      await tx.insert(equipos).values(equiposWindows({ institucionId, laboratorioId: lab1 }));
      await tx.insert(equipos).values(equiposMac({ institucionId, laboratorioId: lab2 }));
    });

    return adminId;
  }

  /** Borra demos vencidas y, si hay demasiadas, las más antiguas. */
  async limpiar(): Promise<void> {
    const vencidas = await this.db
      .select({ id: instituciones.id })
      .from(instituciones)
      .where(
        and(
          eq(instituciones.esDemo, true),
          lt(instituciones.creadoEn, sql`datetime('now', ${`-${HORAS_DE_VIDA} hours`})`),
        ),
      );
    const vigentes = await this.db
      .select({ id: instituciones.id })
      .from(instituciones)
      .where(eq(instituciones.esDemo, true))
      .orderBy(asc(instituciones.creadoEn));
    const sobrantes = vigentes
      .slice(0, Math.max(0, vigentes.length - (MAXIMO_DEMOS - 1)))
      .map((f) => f.id);

    const ids = [...new Set([...vencidas.map((f) => f.id), ...sobrantes])];
    if (ids.length === 0) return;

    await this.db.transaction(async (tx) => {
      await tx.delete(labTokens).where(inArray(labTokens.institucionId, ids));
      await tx.delete(equipos).where(inArray(equipos.institucionId, ids));
      await tx.delete(laboratorios).where(inArray(laboratorios.institucionId, ids));
      await tx.delete(usuarios).where(inArray(usuarios.institucionId, ids));
      await tx.delete(instituciones).where(and(inArray(instituciones.id, ids), eq(instituciones.esDemo, true)));
    });
  }
}
