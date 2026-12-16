import { createRequire } from 'node:module';
import path from 'node:path';
import pdfmake from 'pdfmake';
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces.js';
import {
  alertas,
  fechaLegible,
  fmtDisco,
  fmtEquipo,
  fmtTeclado,
  fmtModulo,
  fmtMonitor,
  fmtTarjeta,
  gb,
  texto,
  type DatosEquipo,
  type DatosLaboratorio,
  type EquipoExport,
} from './datos.js';

// pdfmake necesita las rutas de las fuentes; vienen dentro del propio paquete.
const carpeta = path.resolve(path.dirname(createRequire(import.meta.url).resolve('pdfmake')), '..', 'fonts', 'Roboto');
pdfmake.addFonts({
  Roboto: {
    normal: path.join(carpeta, 'Roboto-Regular.ttf'),
    bold: path.join(carpeta, 'Roboto-Medium.ttf'),
    italics: path.join(carpeta, 'Roboto-Italic.ttf'),
    bolditalics: path.join(carpeta, 'Roboto-MediumItalic.ttf'),
  },
});

const INDIGO = '#4f46e5';
const BORDE = '#cbd5e1';
const AVISO = '#b45309';

const estilos = {
  titulo: { fontSize: 18, bold: true, color: '#0f172a' },
  sub: { fontSize: 9, color: '#475569', margin: [0, 2, 0, 0] as [number, number, number, number] },
  cab: { bold: true, color: '#ffffff', fillColor: INDIGO, fontSize: 7.5 },
  seccion: { fontSize: 11, bold: true, color: INDIGO, margin: [0, 14, 0, 4] as [number, number, number, number] },
};

const layout = {
  hLineColor: () => BORDE,
  vLineColor: () => BORDE,
  hLineWidth: () => 0.5,
  vLineWidth: () => 0.5,
  paddingTop: () => 3,
  paddingBottom: () => 3,
  fillColor: (fila: number) => (fila > 0 && fila % 2 === 0 ? '#f1f5f9' : null),
};

function pie(pagina: number, total: number): Content {
  return {
    columns: [
      { text: 'LabInventario', color: '#94a3b8' },
      { text: `${pagina} / ${total}`, alignment: 'right', color: '#94a3b8' },
    ],
    fontSize: 8,
    margin: [28, 10, 28, 0],
  };
}

async function aBuffer(def: TDocumentDefinitions): Promise<Buffer> {
  return Buffer.from(await pdfmake.createPdf(def).getBuffer());
}

function peri(p: { marca: string; codigo: string }): string {
  return texto(`${p.marca} ${p.codigo}`);
}

export function pdfLaboratorio(d: DatosLaboratorio): Promise<Buffer> {
  const ramTotal = d.equipos.reduce((s, e) => s + e.ram.tamanoGb, 0);
  const conSsd = d.equipos.filter((e) => e.almacenamiento.ssdGb > 0).length;
  const conAlerta = d.equipos.filter((e) => alertas(e).length > 0).length;

  const cab = (t: string): TableCell => ({ text: t, style: 'cab' });
  const filas: TableCell[][] = d.equipos.map((e: EquipoExport) => {
    const al = alertas(e);
    return [
      { text: String(e.numero), alignment: 'center', bold: true },
      [e.procesador, fmtEquipo(e), e.codigoInventario && `Inv. ${e.codigoInventario}`].filter(Boolean).join('\n'),
      `${texto(`${e.placa.marca} ${e.placa.modelo}`)}\n${texto(`${e.placa.socket} · ${e.placa.chipset}`)}`,
      [
        `${gb(e.ram.tamanoGb)} ${e.ram.tipo} · ${e.ram.slotsOcupados}/${e.ram.slotsTotal} slots · máx. ${gb(e.ram.maxGb)}`,
        ...e.modulosRam.map((m) => fmtModulo(m)),
      ].join('\n'),
      e.tarjetasGraficas.length
        ? e.tarjetasGraficas.map(fmtTarjeta).join('\n')
        : e.graficos.tipo + (e.graficos.memoriaMb ? `\n${e.graficos.memoriaMb} MB` : ''),
      e.discos.length
        ? e.discos.map(fmtDisco).join('\n')
        : 'Sin discos',
      e.sistemaOperativo,
      `Teclado: ${fmtTeclado(e.teclado)}\nMouse: ${peri(e.mouse)}\n${
        e.monitores.length ? e.monitores.map((m) => `Monitor: ${fmtMonitor(m)}`).join('\n') : 'Monitor: —'
      }`,
      al.length ? { text: al.join('\n'), color: AVISO } : { text: '—', color: '#94a3b8' },
    ];
  });

  const contenido: Content[] = [
    { text: d.nombre, style: 'titulo' },
    {
      text: [d.institucion, d.ubicacion && ` · ${d.ubicacion}`, ` · Encargado: ${d.encargado ?? 'sin asignar'}`]
        .filter(Boolean)
        .join(''),
      style: 'sub',
    },
    { text: `Generado el ${fechaLegible()}`, style: 'sub' },
    {
      text: `${d.equipos.length} equipos · ${ramTotal} GB de RAM · ${conSsd} con SSD · ${conAlerta} requieren atención`,
      margin: [0, 10, 0, 8],
      fontSize: 10,
      bold: true,
    },
  ];

  if (d.equipos.length === 0) {
    contenido.push({ text: 'Este laboratorio aún no tiene equipos registrados.', italics: true, color: '#64748b' });
  } else {
    contenido.push({
      table: {
        headerRows: 1,
        dontBreakRows: true,
        widths: [20, 70, 80, 112, 70, 112, 46, '*', 66],
        body: [
          [cab('Nº'), cab('Procesador'), cab('Tarjeta madre'), cab('Memoria RAM'), cab('Gráficos'), cab('Almacen.'), cab('Sistema'), cab('Periféricos'), cab('Alertas')],
          ...filas,
        ],
      },
      layout,
    });
  }

  return aBuffer({
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [28, 32, 28, 36],
    info: { title: `${d.nombre} · ${d.institucion}`, author: 'LabInventario' },
    defaultStyle: { font: 'Roboto', fontSize: 7.5, lineHeight: 1.1 },
    styles: estilos,
    footer: pie,
    content: contenido,
  });
}

export function pdfEquipo(d: DatosEquipo): Promise<Buffer> {
  const e = d.equipo;
  const al = alertas(e);
  const libres = Math.max(0, e.ram.slotsTotal - e.ram.slotsOcupados);

  const bloque = (titulo: string, campos: [string, string][]): Content[] => [
    { text: titulo, style: 'seccion' },
    {
      table: {
        widths: [150, '*'],
        body: campos.map(([k, v]) => [{ text: k, bold: true, color: '#334155' }, v]),
      },
      layout: { ...layout, fillColor: () => null },
    },
  ];

  return aBuffer({
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 44],
    info: { title: `Equipo ${e.numero} · ${d.laboratorio}`, author: 'LabInventario' },
    defaultStyle: { font: 'Roboto', fontSize: 10 },
    styles: estilos,
    footer: pie,
    content: [
      { text: `Equipo ${e.numero}`, style: 'titulo' },
      { text: `${d.laboratorio} · ${d.institucion}`, style: 'sub' },
      { text: `Generado el ${fechaLegible()}`, style: 'sub' },
      ...(al.length
        ? ([
            {
              text: `Requiere atención: ${al.join(', ')}`,
              color: AVISO,
              bold: true,
              margin: [0, 10, 0, 0],
            },
          ] as Content[])
        : []),
      ...bloque('Procesador', [['Especificación', e.procesador]]),
      ...bloque('Tarjeta madre', [
        ['Socket', texto(e.placa.socket)],
        ['Marca', texto(e.placa.marca)],
        ['Modelo', texto(e.placa.modelo)],
        ['Chipset', texto(e.placa.chipset)],
      ]),
      ...bloque('Memoria RAM', [
        ['Tamaño actual', gb(e.ram.tamanoGb)],
        ['Tipo', e.ram.tipo],
        ['Slots (total / ocupados / libres)', `${e.ram.slotsTotal} / ${e.ram.slotsOcupados} / ${libres}`],
        ['Capacidad máxima', e.ram.maxGb ? gb(e.ram.maxGb) : 'Sin dato'],
        ...(e.modulosRam.map((m, i): [string, string] => [`Módulo ${i + 1}`, fmtModulo(m)])),
      ]),
      ...bloque(
        'Gráficos',
        e.tarjetasGraficas.length
          ? e.tarjetasGraficas.map((t, i): [string, string] => [`Tarjeta ${i + 1}`, fmtTarjeta(t)])
          : [['Gráficos', 'Sin dato']],
      ),
      ...bloque('Almacenamiento', [
        ...(e.discos.length
          ? e.discos.map((d, i): [string, string] => [`Disco ${i + 1}`, fmtDisco(d)])
          : ([['Discos', 'Sin discos registrados']] as [string, string][])),
        ['Total HDD', e.almacenamiento.hddGb ? gb(e.almacenamiento.hddGb) : 'No tiene'],
        ['Total SSD / M.2', e.almacenamiento.ssdGb ? gb(e.almacenamiento.ssdGb) : 'No tiene'],
      ]),
      ...bloque('Equipo y gestión', [
        ['Marca y modelo', fmtEquipo(e) || 'Sin dato'],
        ['Tipo', e.equipo.tipo || 'Sin dato'],
        ['Serie', e.equipo.serie || 'Sin dato'],
        ['Código de inventario', e.codigoInventario || 'Sin asignar'],
        ['Estado', e.estado],
        ['Ubicación', e.ubicacion || 'Sin dato'],
        ...(e.observaciones ? ([['Observaciones', e.observaciones]] as [string, string][]) : []),
      ]),
      ...bloque('Sistema y periféricos', [
        ['Sistema operativo', e.sistemaOperativo],
        ['Teclado', fmtTeclado(e.teclado) || '—'],
        ['Mouse', peri(e.mouse)],
        ...(e.monitores.length
          ? e.monitores.map((m, i): [string, string] => [`Monitor ${i + 1}`, fmtMonitor(m)])
          : ([['Monitor', '—']] as [string, string][])),
        ['Origen del registro', e.origen],
      ]),
    ],
  });
}
