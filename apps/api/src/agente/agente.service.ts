import { Inject, Injectable } from '@nestjs/common';
import { and, eq, max, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { esViolacionUnica } from '../common/texto.decorator.js';
import { DB, Db } from '../db/db.module.js';
import { equipos } from '../db/schema.js';
import type { ReporteDto } from './dto.js';
import {
  chipset,
  conservarMonitores,
  conservarTipos,
  esGraficoIntegrado,
  discosDetallados,
  identificador,
  marcaEquipo,
  modeloEquipo,
  modulosRam,
  monitoresDetallados,
  resumenDiscos,
  serieEquipo,
  sistemaOperativo,
  socket,
  socketPorProcesador,
  tarjetasGraficas,
  tipoEquipo,
  tipoRam,
} from './normalizar.js';

export interface Resultado {
  accion: 'creado' | 'actualizado';
  id: string;
  numero: number;
  advertencias: string[];
}

/** El reporte no se puede registrar (dato obligatorio ausente, número en conflicto...). */
export class ErrorReporte extends Error {}

type Columnas = Partial<typeof equipos.$inferInsert>;

@Injectable()
export class AgenteService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /**
   * Crea o actualiza el equipo descrito por un reporte. Se reconoce al mismo equipo por su
   * huella; si no hay huella, por el número que se indicó (adoptando un registro manual).
   * Un dato que no se pudo detectar nunca borra lo que ya estaba cargado.
   */
  async registrar(institucionId: string, laboratorioId: string, r: ReporteDto, reintento = false): Promise<Resultado> {
    const advertencias: string[] = [];

    const procesador = (r.procesador ?? '').trim();
    const so = sistemaOperativo(r);
    if (!procesador) throw new ErrorReporte('No se detectó el procesador.');
    if (!so) {
      throw new ErrorReporte(
        'Sistema operativo no soportado: el inventario admite Windows 7, 8, 10, 11 y macOS Monterey.',
      );
    }

    // ---- Lo detectado, ya traducido al formato del inventario ----
    const ram = r.ram;
    const tipo = tipoRam(ram);
    const tamanoGb = Math.round((ram?.tamanoGb ?? 0) * 100) / 100;
    if (!tamanoGb) advertencias.push('No se detectó la cantidad de RAM.');
    if (tipo === 'Desconocida') advertencias.push('No se pudo identificar el tipo de RAM (DDR3/DDR4...).');

    const unificada = tipo === 'Unificada';
    const ocupados = unificada ? 0 : (ram?.modulos ?? 0);
    const total = unificada ? 0 : Math.max(ram?.slotsTotal ?? 0, ocupados);

    const tarjetas = tarjetasGraficas(r.graficos ?? []);
    for (const g of r.graficos ?? []) {
      if (g.nombre && esGraficoIntegrado(g.nombre) === null) {
        advertencias.push(`No se reconoció el tipo de gráficos "${g.nombre}"; se registró como integrada.`);
      }
    }
    const principal = tarjetas.find((t) => t.tipo === 'Externa') ?? tarjetas[0];

    // Socket y chipset: si el equipo no los informa bien, se deducen del procesador y de la placa.
    // Son estimaciones: no pisan un valor que alguien ya haya corregido a mano.
    const socketInformado = socket(r.placa?.socket);
    const socketDeducido = socketInformado ? '' : socketPorProcesador(procesador);
    const placaSocket = socketInformado || socketDeducido;
    const placaChipset = chipset(r.placa?.lpc, r.placa?.modelo);
    const estimados: (keyof Columnas)[] = [];
    if (socketDeducido) {
      estimados.push('placaSocket');
      advertencias.push(`Socket deducido del procesador (${socketDeducido}); verifícalo.`);
    }
    if (placaChipset) estimados.push('placaChipset');
    if (r.plataforma === 'windows' && !placaSocket) advertencias.push('No se pudo detectar el socket.');
    if (r.plataforma === 'windows' && !placaChipset) advertencias.push('No se pudo detectar el chipset.');
    const equipoMarca = marcaEquipo(r.equipo?.fabricante);
    const equipoModelo = modeloEquipo(r.equipo?.modelo);
    const equipoSerie = serieEquipo(r.equipo?.serie);
    const tipoDelEquipo = tipoEquipo(r.equipo?.chasis, r.equipo?.tipoTexto);

    const discos = discosDetallados(r.discos ?? []);
    if (discos.length === 0) advertencias.push('No se detectaron discos.');
    for (const d of discos) {
      if (d.tipo === 'Sin identificar') {
        advertencias.push(`No se pudo saber si el disco "${d.modelo || d.capacidadGb + ' GB'}" es HDD o SSD; indícalo en la web.`);
      }
    }
    const modulos = r.ram ? modulosRam(r.ram) : [];
    const monitores = monitoresDetallados(r);

    const ident = identificador(r.huella);
    if (!ident) {
      advertencias.push(
        'El equipo no informa un identificador fiable: volver a ejecutar el script indicando el mismo número actualizará este registro, pero sin número se duplicaría.',
      );
    }

    // Solo lo que tiene valor: así un dato no detectado no pisa uno cargado a mano.
    const detectado: Columnas = {};
    const poner = <K extends keyof Columnas>(k: K, v: Columnas[K], valido: boolean) => {
      if (valido) detectado[k] = v;
    };
    poner('procesador', procesador, true);
    poner('placaSocket', placaSocket, !!placaSocket);
    poner('placaMarca', r.placa?.marca ?? '', !!r.placa?.marca);
    poner('placaModelo', r.placa?.modelo ?? '', !!r.placa?.modelo);
    poner('placaChipset', placaChipset, !!placaChipset);
    poner('equipoMarca', equipoMarca, !!equipoMarca);
    poner('equipoModelo', equipoModelo, !!equipoModelo);
    poner('equipoSerie', equipoSerie, !!equipoSerie);
    poner('tipoEquipo', tipoDelEquipo, !!tipoDelEquipo);
    poner('ramTamanoGb', tamanoGb, tamanoGb > 0);
    poner('ramTipo', tipo, tipo !== 'Desconocida');
    poner('ramSlotsTotal', total, total > 0 || unificada);
    poner('ramSlotsOcupados', ocupados, total > 0 || unificada);
    poner('ramMaxGb', ram?.maxGb ?? 0, (ram?.maxGb ?? 0) > 0);
    poner('graficosTipo', principal?.tipo ?? 'Integrada', !!principal);
    poner('graficosMemoriaMb', principal?.memoriaMb ?? 0, (principal?.memoriaMb ?? 0) > 0);
    poner('tarjetasGraficas', tarjetas, tarjetas.length > 0);
    poner('modulosRam', modulos, modulos.length > 0);
    poner('monitores', monitores, monitores.length > 0);
    poner('monitorMarca', monitores[0]?.marca ?? '', !!monitores[0]?.marca);
    poner('monitorCodigo', monitores[0]?.modelo ?? '', !!monitores[0]?.modelo);
    poner('sistemaOperativo', so, true);
    poner('tecladoMarca', r.teclado?.marca ?? '', !!r.teclado?.marca);
    poner('tecladoCodigo', r.teclado?.codigo ?? '', !!r.teclado?.codigo);
    poner('mouseMarca', r.mouse?.marca ?? '', !!r.mouse?.marca);
    poner('mouseCodigo', r.mouse?.codigo ?? '', !!r.mouse?.codigo);

    // ---- ¿Es un equipo que ya existe? ----
    const delLab = (...c: ReturnType<typeof eq>[]) =>
      and(eq(equipos.laboratorioId, laboratorioId), eq(equipos.institucionId, institucionId), ...c);

    let existente = ident
      ? (await this.db.select().from(equipos).where(delLab(eq(equipos.identificador, ident))))[0]
      : undefined;

    if (!existente && r.numero) {
      const [porNumero] = await this.db.select().from(equipos).where(delLab(eq(equipos.numero, r.numero)));
      if (porNumero) {
        if (porNumero.identificador && porNumero.identificador !== ident) {
          throw new ErrorReporte(`El número ${r.numero} ya pertenece a otra máquina de este laboratorio.`);
        }
        existente = porNumero; // registro manual: se vincula a esta máquina
      }
    }

    // ---- Actualizar ----
    if (existente) {
      // Si dos PCs distintos comparten huella (hay placas con datos de fábrica repetidos), renumerar
      // aquí pisaría a uno con los datos del otro. Cambiar el número se hace en la web.
      if (r.numero && r.numero !== existente.numero) {
        throw new ErrorReporte(
          `Esta máquina ya está registrada como equipo ${existente.numero}. Si quieres cambiarle el número, edítalo en la web.`,
        );
      }
      const cambios: Columnas = { ...detectado };
      for (const k of estimados) if (existente[k as keyof typeof existente]) delete cambios[k];
      if (monitores.length > 0) cambios.monitores = conservarMonitores(monitores, existente.monitores);
      if (discos.length > 0) {
        cambios.discos = conservarTipos(discos, existente.discos);
        Object.assign(cambios, resumenDiscos(cambios.discos));
      }
      if (!existente.identificador && ident) cambios.identificador = ident;

      // Que ocupados nunca supere a totales, aunque solo se haya detectado uno de los dos.
      const totalFinal = cambios.ramSlotsTotal ?? existente.ramSlotsTotal;
      const ocupFinal = cambios.ramSlotsOcupados ?? existente.ramSlotsOcupados;
      if (ocupFinal > totalFinal) cambios.ramSlotsTotal = ocupFinal;

      try {
        await this.db
          .update(equipos)
          .set({ ...cambios, origen: 'Automático', actualizadoEn: sql`(datetime('now'))` })
          .where(delLab(eq(equipos.id, existente.id)));
      } catch (e) {
        if (esViolacionUnica(e)) throw new ErrorReporte('El número indicado ya está en uso.');
        throw e;
      }
      return { accion: 'actualizado', id: existente.id, numero: existente.numero, advertencias };
    }

    // ---- Crear ----
    for (let intento = 0; intento < 5; intento++) {
      const numero = r.numero ?? (await this.siguienteNumero(laboratorioId));
      const id = randomUUID();
      try {
        await this.db.insert(equipos).values({
          ramSlotsTotal: 0,
          ramSlotsOcupados: 0,
          ramTamanoGb: 0,
          ramTipo: 'Desconocida',
          graficosTipo: 'Integrada',
          ...detectado,
          ...(discos.length > 0 ? { discos, ...resumenDiscos(discos) } : {}),
          procesador,
          sistemaOperativo: so,
          id,
          institucionId,
          laboratorioId,
          numero,
          identificador: ident,
          origen: 'Automático',
        });
        return { accion: 'creado', id, numero, advertencias };
      } catch (e) {
        if (!esViolacionUnica(e)) throw e;
        // Otro equipo se registró a la vez con la misma huella: ahora ya existe, se actualiza.
        if (ident && !reintento) return this.registrar(institucionId, laboratorioId, r, true);
        if (r.numero) throw new ErrorReporte(`El número ${r.numero} ya está en uso en este laboratorio.`);
        // Si no, otro equipo tomó el mismo número libre: se prueba con el siguiente.
      }
    }
    throw new ErrorReporte('No se pudo asignar un número al equipo; intenta de nuevo.');
  }

  private async siguienteNumero(laboratorioId: string): Promise<number> {
    const [f] = await this.db
      .select({ m: max(equipos.numero) })
      .from(equipos)
      .where(eq(equipos.laboratorioId, laboratorioId));
    return (f?.m ?? 0) + 1;
  }
}
