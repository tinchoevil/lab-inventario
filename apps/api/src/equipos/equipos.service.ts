import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { esViolacionUnica } from '../common/texto.decorator.js';
import { DB, Db } from '../db/db.module.js';
import { equipos, laboratorios, type Disco, type EquipoFila } from '../db/schema.js';
import { LaboratoriosService } from '../laboratorios/laboratorios.service.js';
import type { EquipoDto } from './dto.js';

// Misma forma que usa el frontend.
export function aRespuesta(f: EquipoFila) {
  return {
    id: f.id,
    laboratorioId: f.laboratorioId,
    numero: f.numero,
    procesador: f.procesador,
    placa: { socket: f.placaSocket, marca: f.placaMarca, modelo: f.placaModelo, chipset: f.placaChipset },
    ram: {
      slotsTotal: f.ramSlotsTotal,
      slotsOcupados: f.ramSlotsOcupados,
      tamanoGb: f.ramTamanoGb,
      tipo: f.ramTipo,
      maxGb: f.ramMaxGb,
    },
    graficos: { tipo: f.graficosTipo, memoriaMb: f.graficosMemoriaMb },
    almacenamiento: { hddGb: f.hddGb, ssdGb: f.ssdGb },
    discos: f.discos,
    modulosRam: f.modulosRam,
    tarjetasGraficas: f.tarjetasGraficas,
    // Los monitores guardados antes de la 5.2 no tienen tipo, color ni pulgadas.
    monitores: f.monitores.map((m) => ({ ...m, tipo: m.tipo ?? '', color: m.color ?? '', pulgadas: m.pulgadas ?? 0 })),
    equipo: { marca: f.equipoMarca, modelo: f.equipoModelo, serie: f.equipoSerie, tipo: f.tipoEquipo },
    codigoInventario: f.codigoInventario,
    estado: f.estadoEquipo,
    ubicacion: f.ubicacion,
    observaciones: f.observaciones,
    sistemaOperativo: f.sistemaOperativo,
    teclado: { marca: f.tecladoMarca, codigo: f.tecladoCodigo, idioma: f.tecladoIdioma, conexion: f.tecladoConexion },
    mouse: { marca: f.mouseMarca, codigo: f.mouseCodigo },
    monitor: { marca: f.monitorMarca, codigo: f.monitorCodigo },
    origen: f.origen,
  };
}

const redondear = (n: number) => Math.round(n * 100) / 100;

/**
 * Columnas del equipo. Si llegan las listas detalladas, el resumen (totales de HDD/SSD, RAM, tipo de
 * gráficos, monitor) se calcula aquí a partir de ellas, así nunca se contradicen.
 */
export function aColumnas(dto: EquipoDto) {
  const discos = dto.discos;
  const modulos = dto.modulosRam;
  const tarjetas = dto.tarjetasGraficas;
  const monitores = dto.monitores;

  if (!discos && !dto.almacenamiento) throw new BadRequestException('Falta el almacenamiento.');
  if (!tarjetas && !dto.graficos) throw new BadRequestException('Faltan los gráficos.');

  const suma = (tipos: string[]) =>
    redondear((discos ?? []).filter((d) => tipos.includes(d.tipo)).reduce((s, d) => s + d.capacidadGb, 0));
  const hddGb = discos ? suma(['HDD']) : dto.almacenamiento!.hddGb;
  const ssdGb = discos ? suma(['SSD', 'M.2']) : dto.almacenamiento!.ssdGb;

  const hayModulos = !!modulos && modulos.length > 0;
  const ramTamanoGb = hayModulos ? redondear(modulos.reduce((s, m) => s + m.capacidadGb, 0)) : dto.ram.tamanoGb;
  const ramSlotsOcupados = hayModulos ? modulos.length : dto.ram.slotsOcupados;

  const hayTarjetas = !!tarjetas && tarjetas.length > 0;
  const principal = hayTarjetas ? (tarjetas.find((t) => t.tipo === 'Externa') ?? tarjetas[0]) : undefined;
  const graficosTipo = principal ? principal.tipo : (dto.graficos?.tipo ?? 'Integrada');
  const graficosMemoriaMb = principal ? principal.memoriaMb : (dto.graficos?.memoriaMb ?? 0);

  // Con la lista detallada se usa tal cual; si solo llega el monitor resumido, se arma una con ese.
  const listaMonitores = monitores
    ? monitores.map((m) => ({
        marca: m.marca,
        modelo: m.modelo,
        serie: m.serie,
        tipo: m.tipo ?? '',
        color: m.color ?? '',
        pulgadas: m.pulgadas ?? 0,
      }))
    : dto.monitor && (dto.monitor.marca || dto.monitor.codigo)
      ? [{ marca: dto.monitor.marca, modelo: dto.monitor.codigo, serie: '', tipo: '', color: '', pulgadas: 0 }]
      : [];
  const mon = listaMonitores[0];

  return {
    laboratorioId: dto.laboratorioId,
    numero: dto.numero,
    procesador: dto.procesador,
    placaSocket: dto.placa.socket,
    placaMarca: dto.placa.marca,
    placaModelo: dto.placa.modelo,
    placaChipset: dto.placa.chipset,
    ramSlotsTotal: dto.ram.slotsTotal,
    ramSlotsOcupados,
    ramTamanoGb,
    ramTipo: dto.ram.tipo,
    ramMaxGb: dto.ram.maxGb,
    graficosTipo,
    graficosMemoriaMb,
    hddGb,
    ssdGb,
    discos: discos ?? legacyDiscos(hddGb, ssdGb),
    modulosRam: modulos ?? [],
    tarjetasGraficas: tarjetas ?? [{ tipo: graficosTipo, marca: '', modelo: '', memoriaMb: graficosMemoriaMb }],
    monitores: listaMonitores,
    equipoMarca: dto.equipo?.marca ?? '',
    equipoModelo: dto.equipo?.modelo ?? '',
    equipoSerie: dto.equipo?.serie ?? '',
    tipoEquipo: dto.equipo?.tipo ?? '',
    codigoInventario: dto.codigoInventario ?? '',
    estadoEquipo: dto.estado ?? 'Operativo',
    ubicacion: dto.ubicacion ?? '',
    observaciones: dto.observaciones ?? '',
    tecladoIdioma: dto.teclado.idioma ?? '',
    tecladoConexion: dto.teclado.conexion ?? '',
    sistemaOperativo: dto.sistemaOperativo,
    tecladoMarca: dto.teclado.marca,
    tecladoCodigo: dto.teclado.codigo,
    mouseMarca: dto.mouse.marca,
    mouseCodigo: dto.mouse.codigo,
    monitorMarca: mon ? mon.marca : (dto.monitor?.marca ?? ''),
    monitorCodigo: mon ? mon.modelo : (dto.monitor?.codigo ?? ''),
  };
}

function legacyDiscos(hddGb: number, ssdGb: number): Disco[] {
  const l: Disco[] = [];
  if (hddGb > 0) l.push({ tipo: 'HDD', marca: '', modelo: '', capacidadGb: hddGb });
  if (ssdGb > 0) l.push({ tipo: 'SSD', marca: '', modelo: '', capacidadGb: ssdGb });
  return l;
}

@Injectable()
export class EquiposService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly labs: LaboratoriosService,
  ) {}

  async listar(user: AuthUser, laboratorioId?: string) {
    const ids = await this.labs.idsAccesibles(user);
    const objetivo = laboratorioId ? ids.filter((i) => i === laboratorioId) : ids;
    if (objetivo.length === 0) return [];

    const filas = await this.db
      .select()
      .from(equipos)
      .where(
        and(eq(equipos.institucionId, user.institucionId), inArray(equipos.laboratorioId, objetivo)),
      )
      .orderBy(asc(equipos.laboratorioId), asc(equipos.numero));
    return filas.map(aRespuesta);
  }

  async crear(user: AuthUser, dto: EquipoDto) {
    await this.exigirLaboratorioEscribible(user, dto.laboratorioId);
    const columnas = aColumnas(dto);
    this.validarRanuras(dto, columnas);

    const id = randomUUID();
    try {
      await this.db.insert(equipos).values({
        id,
        institucionId: user.institucionId,
        origen: 'Manual',
        ...columnas,
      });
    } catch (e) {
      this.traducirError(e);
    }
    return this.obtener(user, id);
  }

  async actualizar(user: AuthUser, id: string, dto: EquipoDto) {
    const actual = await this.buscar(user, id);
    await this.exigirLaboratorioEscribible(user, actual.laboratorioId);
    if (dto.laboratorioId !== actual.laboratorioId) {
      await this.exigirLaboratorioEscribible(user, dto.laboratorioId);
    }
    const columnas = aColumnas(dto);
    this.validarRanuras(dto, columnas);

    try {
      await this.db
        .update(equipos)
        .set({ ...columnas, actualizadoEn: sql`(datetime('now'))` })
        .where(and(eq(equipos.id, id), eq(equipos.institucionId, user.institucionId)));
    } catch (e) {
      this.traducirError(e);
    }
    return this.obtener(user, id);
  }

  async eliminar(user: AuthUser, id: string): Promise<void> {
    const actual = await this.buscar(user, id);
    await this.exigirLaboratorioEscribible(user, actual.laboratorioId);
    await this.db
      .delete(equipos)
      .where(and(eq(equipos.id, id), eq(equipos.institucionId, user.institucionId)));
  }

  private async buscar(user: AuthUser, id: string): Promise<EquipoFila> {
    const [f] = await this.db
      .select()
      .from(equipos)
      .where(and(eq(equipos.id, id), eq(equipos.institucionId, user.institucionId)))
      .limit(1);
    if (!f) throw new NotFoundException('Equipo no encontrado.');
    return f;
  }

  private async obtener(user: AuthUser, id: string) {
    return aRespuesta(await this.buscar(user, id));
  }

  // 404 si el laboratorio no es de la institución; 403 si es de ella pero el
  // encargado no lo tiene asignado.
  private async exigirLaboratorioEscribible(user: AuthUser, laboratorioId: string): Promise<void> {
    const [lab] = await this.db
      .select({ id: laboratorios.id, encargadoId: laboratorios.encargadoId })
      .from(laboratorios)
      .where(and(eq(laboratorios.id, laboratorioId), eq(laboratorios.institucionId, user.institucionId)))
      .limit(1);
    if (!lab) throw new NotFoundException('Laboratorio no encontrado.');
    if (user.rol === 'encargado' && lab.encargadoId !== user.id) {
      throw new ForbiddenException('No tienes asignado este laboratorio.');
    }
  }

  private validarRanuras(dto: EquipoDto, c: { ramSlotsOcupados: number; ramTamanoGb: number }): void {
    if (c.ramSlotsOcupados > dto.ram.slotsTotal) {
      throw new BadRequestException('Las ranuras ocupadas no pueden superar las totales.');
    }
    if (dto.ram.maxGb > 0 && dto.ram.maxGb < c.ramTamanoGb) {
      throw new BadRequestException('La capacidad máxima de RAM no puede ser menor que la actual.');
    }
  }

  private traducirError(e: unknown): never {
    if (esViolacionUnica(e)) {
      throw new ConflictException('Ya existe un equipo con ese número en este laboratorio.');
    }
    throw e;
  }
}
