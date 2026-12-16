import ExcelJS from 'exceljs';
import { alertas, fechaLegible, fmtTeclado, fmtDisco, fmtModulo, fmtEquipo, fmtMonitor, fmtTarjeta, lineas, type DatosEquipo, type DatosLaboratorio } from './datos.js';

const INDIGO = 'FF4F46E5';
const GRIS = 'FFF1F5F9';
const BORDE: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

// Mismo orden y agrupación que la planilla en papel de los laboratorios.
const GRUPOS: { titulo: string; columnas: { nombre: string; ancho: number }[] }[] = [
  { titulo: 'PROCESADOR', columnas: [{ nombre: 'Especificación', ancho: 24 }] },
  {
    titulo: 'TARJETA MADRE',
    columnas: [
      { nombre: 'Socket', ancho: 11 },
      { nombre: 'Marca', ancho: 14 },
      { nombre: 'Modelo', ancho: 18 },
      { nombre: 'Chipset', ancho: 10 },
    ],
  },
  {
    titulo: 'MEMORIA RAM',
    columnas: [
      { nombre: 'Slots total', ancho: 8 },
      { nombre: 'Slots ocupados', ancho: 9 },
      { nombre: 'Slots libres', ancho: 8 },
      { nombre: 'Tamaño actual (GB)', ancho: 10 },
      { nombre: 'Tipo', ancho: 10 },
      { nombre: 'Capacidad máxima (GB)', ancho: 11 },
      { nombre: 'Marca (por módulo)', ancho: 14 },
      { nombre: 'Modelo / parte', ancho: 20 },
      { nombre: 'MHz', ancho: 7 },
    ],
  },
  {
    titulo: 'GRÁFICOS',
    columnas: [
      { nombre: 'Tipo', ancho: 11 },
      { nombre: 'Marca', ancho: 10 },
      { nombre: 'Modelo', ancho: 22 },
      { nombre: 'Memoria (MB)', ancho: 10 },
    ],
  },
  {
    titulo: 'ALMACENAMIENTO',
    columnas: [
      { nombre: 'Tipo (por disco)', ancho: 11 },
      { nombre: 'Marca', ancho: 14 },
      { nombre: 'Modelo', ancho: 22 },
      { nombre: 'Capacidad (GB)', ancho: 10 },
      { nombre: 'HDD total (GB)', ancho: 9 },
      { nombre: 'SSD total (GB)', ancho: 9 },
    ],
  },
  { titulo: 'SISTEMA OPERATIVO INSTALADO', columnas: [{ nombre: 'Sistema operativo', ancho: 17 }] },
  {
    titulo: 'TECLADO',
    columnas: [
      { nombre: 'Marca', ancho: 11 },
      { nombre: 'Código', ancho: 13 },
      { nombre: 'Idioma', ancho: 9 },
      { nombre: 'Conexión', ancho: 11 },
    ],
  },
  {
    titulo: 'MOUSE',
    columnas: [
      { nombre: 'Marca', ancho: 11 },
      { nombre: 'Código', ancho: 13 },
    ],
  },
  {
    titulo: 'MONITOR',
    columnas: [
      { nombre: 'Marca', ancho: 11 },
      { nombre: 'Modelo', ancho: 16 },
      { nombre: 'Serie', ancho: 14 },
      { nombre: 'Pulgadas', ancho: 9 },
      { nombre: 'Tipo', ancho: 8 },
      { nombre: 'Color', ancho: 9 },
    ],
  },
  {
    titulo: 'EQUIPO Y GESTIÓN',
    columnas: [
      { nombre: 'Marca', ancho: 11 },
      { nombre: 'Modelo', ancho: 18 },
      { nombre: 'Tipo', ancho: 11 },
      { nombre: 'Serie', ancho: 16 },
      { nombre: 'Cód. inventario', ancho: 14 },
      { nombre: 'Estado', ancho: 13 },
      { nombre: 'Ubicación', ancho: 18 },
      { nombre: 'Observaciones', ancho: 30 },
    ],
  },
  {
    titulo: 'CONTROL',
    columnas: [
      { nombre: 'Origen', ancho: 11 },
      { nombre: 'Alertas', ancho: 32 },
    ],
  },
];

function estiloCabecera(c: ExcelJS.Cell) {
  c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: INDIGO } };
  c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  c.border = BORDE;
}

export async function excelLaboratorio(d: DatosLaboratorio): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LabInventario';
  wb.created = new Date();

  const ws = wb.addWorksheet('Inventario', {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 3 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const total = 1 + GRUPOS.reduce((s, g) => s + g.columnas.length, 0);
  ws.getColumn(1).width = 5;
  let col = 2;
  ws.mergeCells(1, 1, 1, total);
  const titulo = ws.getCell(1, 1);
  titulo.value = `${d.nombre.toUpperCase()} · ${d.institucion}`;
  titulo.font = { bold: true, size: 14 };
  titulo.alignment = { vertical: 'middle' };
  ws.getRow(1).height = 26;

  // Cabecera de dos filas: grupo arriba, columna abajo.
  ws.mergeCells(2, 1, 3, 1);
  ws.getCell(2, 1).value = 'Nº';
  estiloCabecera(ws.getCell(2, 1));
  ws.getCell(3, 1).border = BORDE;

  for (const g of GRUPOS) {
    const ini = col;
    for (const c of g.columnas) {
      ws.getColumn(col).width = c.ancho;
      const sub = ws.getCell(3, col);
      sub.value = c.nombre;
      estiloCabecera(sub);
      col++;
    }
    const fin = col - 1;
    if (g.columnas.length === 1) {
      // Un solo campo: la celda del grupo ocupa las dos filas.
      ws.mergeCells(2, ini, 3, ini);
      ws.getCell(2, ini).value = g.titulo;
      estiloCabecera(ws.getCell(2, ini));
    } else {
      ws.mergeCells(2, ini, 2, fin);
      ws.getCell(2, ini).value = g.titulo;
      estiloCabecera(ws.getCell(2, ini));
      for (let c = ini + 1; c <= fin; c++) ws.getCell(2, c).border = BORDE;
    }
  }
  ws.getRow(3).height = 34;

  let fila = 4;
  for (const e of d.equipos) {
    const al = alertas(e);
    const letra = (n: number) => ws.getColumn(n).letter;
    // Slots libres: fórmula (columna 7 = total, 8 = ocupados), para que siga correcta si se edita la planilla.
    const valores: (string | number | { formula: string; result: number })[] = [
      e.numero,
      e.procesador,
      e.placa.socket,
      e.placa.marca,
      e.placa.modelo,
      e.placa.chipset,
      e.ram.slotsTotal,
      e.ram.slotsOcupados,
      { formula: `MAX(0,${letra(7)}${fila}-${letra(8)}${fila})`, result: Math.max(0, e.ram.slotsTotal - e.ram.slotsOcupados) },
      e.ram.tamanoGb,
      e.ram.tipo,
      e.ram.maxGb || '',
      lineas(e.modulosRam, (m) => m.marca),
      lineas(e.modulosRam, (m) => m.modelo),
      lineas(e.modulosRam, (m) => m.mhz || ''),
      lineas(e.tarjetasGraficas, (t) => t.tipo),
      lineas(e.tarjetasGraficas, (t) => t.marca),
      lineas(e.tarjetasGraficas, (t) => t.modelo),
      lineas(e.tarjetasGraficas, (t) => t.memoriaMb || ''),
      lineas(e.discos, (d) => d.tipo),
      lineas(e.discos, (d) => d.marca),
      lineas(e.discos, (d) => d.modelo),
      lineas(e.discos, (d) => d.capacidadGb),
      e.almacenamiento.hddGb || '',
      e.almacenamiento.ssdGb || '',
      e.sistemaOperativo,
      e.teclado.marca,
      e.teclado.codigo,
      e.teclado.idioma,
      e.teclado.conexion,
      e.mouse.marca,
      e.mouse.codigo,
      lineas(e.monitores, (m) => m.marca),
      lineas(e.monitores, (m) => m.modelo),
      lineas(e.monitores, (m) => m.serie),
      lineas(e.monitores, (m) => m.pulgadas || ''),
      lineas(e.monitores, (m) => m.tipo),
      lineas(e.monitores, (m) => m.color),
      e.equipo.marca,
      e.equipo.modelo,
      e.equipo.tipo,
      e.equipo.serie,
      e.codigoInventario,
      e.estado,
      e.ubicacion,
      e.observaciones,
      e.origen,
      al.join(', '),
    ];
    const r = ws.getRow(fila);
    valores.forEach((v, i) => {
      const c = r.getCell(i + 1);
      c.value = v;
      c.border = BORDE;
      c.alignment = { vertical: 'middle', horizontal: i === 1 || i === total - 1 ? 'left' : 'center', wrapText: true };
      if (fila % 2 === 1) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } };
    });
    if (al.length) r.getCell(total).font = { color: { argb: 'FFB45309' } };
    fila++;
  }

  if (d.equipos.length > 0) {
    ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + d.equipos.length, column: total } };
  }

  // Hoja de resumen
  const rs = wb.addWorksheet('Resumen');
  rs.getColumn(1).width = 28;
  rs.getColumn(2).width = 40;
  const ramTotal = d.equipos.reduce((s, e) => s + e.ram.tamanoGb, 0);
  const conSsd = d.equipos.filter((e) => e.almacenamiento.ssdGb > 0).length;
  const conAlerta = d.equipos.filter((e) => alertas(e).length > 0).length;
  const filas: [string, string | number][] = [
    ['Institución', d.institucion],
    ['Laboratorio', d.nombre],
    ['Ubicación', d.ubicacion || '—'],
    ['Encargado', d.encargado ?? 'Sin asignar'],
    ['Generado', fechaLegible()],
    ['', ''],
    ['Equipos', d.equipos.length],
    ['RAM instalada (GB)', ramTotal],
    ['Equipos con SSD', `${conSsd} de ${d.equipos.length}`],
    ['Equipos que requieren atención', conAlerta],
  ];
  const sistemas = [...new Set(d.equipos.map((e) => e.sistemaOperativo))].sort();
  for (const s of sistemas) filas.push([s, d.equipos.filter((e) => e.sistemaOperativo === s).length]);
  filas.forEach(([k, v], i) => {
    const r = rs.getRow(i + 1);
    r.getCell(1).value = k;
    r.getCell(1).font = { bold: true };
    r.getCell(2).value = v;
    r.getCell(2).alignment = { horizontal: 'left' };
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function excelEquipo(d: DatosEquipo): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'LabInventario';
  wb.created = new Date();
  const ws = wb.addWorksheet(`Equipo ${d.equipo.numero}`);
  ws.getColumn(1).width = 30;
  ws.getColumn(2).width = 44;

  const e = d.equipo;
  const al = alertas(e);
  const secciones: [string, [string, string | number][]][] = [
    [
      'Identificación',
      [
        ['Institución', d.institucion],
        ['Laboratorio', d.laboratorio],
        ['Equipo Nº', e.numero],
        ['Origen del registro', e.origen],
        ['Generado', fechaLegible()],
      ],
    ],
    ['Procesador', [['Especificación', e.procesador]]],
    [
      'Tarjeta madre',
      [
        ['Socket', e.placa.socket],
        ['Marca', e.placa.marca],
        ['Modelo', e.placa.modelo],
        ['Chipset', e.placa.chipset],
      ],
    ],
    [
      'Memoria RAM',
      [
        ['Slots (total / ocupados / libres)', `${e.ram.slotsTotal} / ${e.ram.slotsOcupados} / ${Math.max(0, e.ram.slotsTotal - e.ram.slotsOcupados)}`],
        ['Tamaño actual (GB)', e.ram.tamanoGb],
        ['Tipo', e.ram.tipo],
        ['Capacidad máxima (GB)', e.ram.maxGb || 'Sin dato'],
        ...(e.modulosRam.length
          ? e.modulosRam.map((m, i): [string, string] => [`Módulo ${i + 1}`, fmtModulo(m)])
          : [['Módulos', 'Sin detalle']] as [string, string][]),
      ],
    ],
    [
      'Gráficos',
      e.tarjetasGraficas.length
        ? e.tarjetasGraficas.map((t, i): [string, string] => [`Tarjeta ${i + 1}`, fmtTarjeta(t)])
        : [['Gráficos', 'Sin dato']],
    ],
    [
      'Almacenamiento',
      [
        ...(e.discos.length
          ? e.discos.map((d, i): [string, string] => [`Disco ${i + 1}`, fmtDisco(d)])
          : [['Discos', 'Sin discos registrados']] as [string, string][]),
        ['Total HDD (GB)', e.almacenamiento.hddGb || 'No tiene'],
        ['Total SSD / M.2 (GB)', e.almacenamiento.ssdGb || 'No tiene'],
      ],
    ],
    [
      'Equipo y gestión',
      [
        ['Marca y modelo', fmtEquipo(e) || 'Sin dato'],
        ['Tipo', e.equipo.tipo || 'Sin dato'],
        ['Serie', e.equipo.serie || 'Sin dato'],
        ['Código de inventario', e.codigoInventario || 'Sin asignar'],
        ['Estado', e.estado],
        ['Ubicación', e.ubicacion || 'Sin dato'],
        ['Observaciones', e.observaciones || '—'],
      ],
    ],
    ['Sistema operativo', [['Instalado', e.sistemaOperativo]]],
    [
      'Periféricos',
      [
        ['Teclado', fmtTeclado(e.teclado) || '—'],
        ['Mouse', `${e.mouse.marca} ${e.mouse.codigo}`.trim() || '—'],
        ...(e.monitores.length
          ? e.monitores.map((m, i): [string, string] => [`Monitor ${i + 1}`, fmtMonitor(m)])
          : [['Monitor', '—']] as [string, string][]),
      ],
    ],
    ['Alertas', [['Requiere atención', al.length ? al.join(', ') : 'Ninguna']]],
  ];

  let fila = 1;
  for (const [titulo, campos] of secciones) {
    ws.mergeCells(fila, 1, fila, 2);
    const t = ws.getCell(fila, 1);
    t.value = titulo;
    estiloCabecera(t);
    t.alignment = { horizontal: 'left', vertical: 'middle' };
    fila++;
    for (const [k, v] of campos) {
      const a = ws.getCell(fila, 1);
      const b = ws.getCell(fila, 2);
      a.value = k;
      a.font = { bold: true };
      a.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } };
      b.value = v;
      b.alignment = { horizontal: 'left', wrapText: true };
      a.border = BORDE;
      b.border = BORDE;
      fila++;
    }
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
