import { createHash } from 'node:crypto';
import {
  TIPOS_DISCO,
  TIPOS_EQUIPO,
  type Disco,
  type Monitor,
  type ModuloRam,
  type TarjetaGrafica,
} from '../db/schema.js';
import type { ReporteDto } from './dto.js';

// Convierte lo que informa un script en los valores del inventario.
// Son funciones puras: lo que no se puede deducir devuelve null/'' y se completa a mano.

type Sistema = 'Windows 7' | 'Windows 8' | 'Windows 10' | 'Windows 11' | 'macOS Monterey';
type TipoRam = 'DDR2' | 'DDR3' | 'DDR4' | 'DDR5' | 'Unificada' | 'Desconocida';

export function sistemaOperativo(r: ReporteDto): Sistema | null {
  const nombre = r.so?.nombre ?? '';
  const build = Number(r.so?.build ?? 0);
  if (r.plataforma === 'macos') {
    const mayor = Number.parseInt(r.so?.version ?? '', 10);
    return mayor === 12 ? 'macOS Monterey' : null;
  }
  const m = /windows\s+(?:embedded\s+)?(7|8(?:\.1)?|10|11)\b/i.exec(nombre);
  if (!m) return null;
  if (m[1] === '7') return 'Windows 7';
  if (m[1].startsWith('8')) return 'Windows 8';
  if (m[1] === '11') return 'Windows 11';
  // Hay Windows 11 que aún se presenta como "Windows 10": lo distingue el número de compilación.
  return build >= 22000 ? 'Windows 11' : 'Windows 10';
}

const CODIGOS_RAM: Record<number, TipoRam> = {
  21: 'DDR2', 22: 'DDR2', 24: 'DDR3', 26: 'DDR4', 34: 'DDR5',
  28: 'DDR2', 29: 'DDR3', 30: 'DDR4', 35: 'DDR5', // variantes LPDDR
};

export function tipoRam(ram: ReporteDto['ram']): TipoRam {
  if (!ram) return 'Desconocida';
  if (ram.unificada) return 'Unificada';
  if (ram.tipoCodigo && CODIGOS_RAM[ram.tipoCodigo]) return CODIGOS_RAM[ram.tipoCodigo];
  const t = /DDR\s?([2-5])/i.exec(ram.tipoTexto ?? '');
  if (t) return `DDR${t[1]}` as TipoRam;
  // Solo las velocidades que no admiten duda; entre 800 y 2133 MHz hay DDR2/DDR3.
  if (ram.mhz && ram.mhz >= 4400) return 'DDR5';
  if (ram.mhz && ram.mhz >= 2400) return 'DDR4';
  return 'Desconocida';
}

export function esGraficoIntegrado(nombre: string): boolean | null {
  const n = nombre.toLowerCase();
  if (!n) return null;
  if (/intel|uhd|iris|apple|basic render|basic display|vmware|virtualbox|llvmpipe|\bgma\b/.test(n)) return true;
  // APU de AMD: "Radeon(TM) Graphics", "Radeon Vega 8", "Radeon R7 Graphics" (sin número de tarjeta).
  if (/radeon/.test(n) && /vega|graphics/.test(n) && !/\brx\b|\bpro\b|hd\s*\d{4}|\br\d\s+\d{3}/.test(n)) return true;
  if (/nvidia|geforce|quadro|gtx|rtx|tesla|radeon|firepro|\barc\b/.test(n)) return false;
  return null;
}

export function socket(texto?: string): string {
  const t = (texto ?? '').trim();
  const lga = /\b(LGA|PGA|BGA)\s?-?(\d{3,4})\b/i.exec(t);
  if (lga) return `${lga[1].toUpperCase()}${lga[2]}`;
  const amd = /\b(AM[2-5]\+?|FM[12]\+?|sTRX4|TR4|SP3)\b/i.exec(t);
  if (amd) return amd[1].toUpperCase().replace('STRX4', 'sTRX4');
  const s = /^socket\s*(\d{3,4})$/i.exec(t);
  if (s) return `Socket ${s[1]}`;
  return '';
}

const FABRICANTES_MONITOR: Record<string, string> = {
  DEL: 'Dell', GSM: 'LG', SAM: 'Samsung', AOC: 'AOC', HWP: 'HP', ACR: 'Acer', ACI: 'Asus',
  AUS: 'Asus', BNQ: 'BenQ', LEN: 'Lenovo', PHL: 'Philips', VSC: 'ViewSonic', SNY: 'Sony',
  APP: 'Apple', MSI: 'MSI', GBT: 'Gigabyte', NEC: 'NEC', EIZ: 'Eizo', HKC: 'HKC', IVM: 'Iiyama',
  CMN: 'Chimei', LGD: 'LG Display', AUO: 'AU Optronics', BOE: 'BOE', SHP: 'Sharp', TSB: 'Toshiba',
};

export function marcaMonitor(fabricante?: string): string {
  const f = (fabricante ?? '').trim();
  if (!f) return '';
  return FABRICANTES_MONITOR[f.toUpperCase()] ?? f;
}

// ---------------------------------------------------------------------------------------------
// Listas detalladas (con marca y modelo). El resumen del equipo se deriva de ellas.
// ---------------------------------------------------------------------------------------------

const MARCAS_DISCO: [RegExp, string][] = [
  [/^st\d|seagate|barracuda|ironwolf|firecuda/i, 'Seagate'],
  [/^wdc|^wd\s?\d|^wd[a-z]|western digital|\bwd\b|sandisk|wds\d/i, 'Western Digital'],
  [/kingston|^sa400|^sv\d|^skc|^snv|^sa\d{3}|^sedc|^kc\d|^sfyr|^sfyr/i, 'Kingston'],
  [/samsung|^mz[a-z0-9-]|^mcc|^mcg|^hd\d{3}[a-z]{2}|^sp\d{3}|^st\d{4}[a-z]m/i, 'Samsung'],
  [/crucial|^ct\d{2,4}(mx|bx|p\d|mx)|^ct\d+/i, 'Crucial'],
  [/toshiba|^mq\d|^dt\d|^mk\d|^hdw|^kbg|^kxg|^thnsn/i, 'Toshiba'],
  [/hgst|hitachi|^hts|^hdt|^hus|^hdp|^hcs/i, 'Hitachi / HGST'],
  [/adata|^su\d{3}|xpg|^asx|^as\d{3}/i, 'ADATA'],
  [/intel|^ssdsc|^ssdpe|^ssdpek/i, 'Intel'],
  [/micron|^mt[a-z]{2}\d|^mtfd/i, 'Micron'],
  [/sk\s?hynix|^hfs|^hfm|^bc\d{3}|^pc\d{3}/i, 'SK hynix'],
  [/maxtor/i, 'Maxtor'],
  [/fujitsu|^mhz|^mhw|^mhv|^mhy/i, 'Fujitsu'],
  [/apple/i, 'Apple'],
  [/netac/i, 'Netac'],
  [/lexar/i, 'Lexar'],
  [/gigabyte|^gp-/i, 'Gigabyte'],
  [/patriot|^burst|^p210|^vpn/i, 'Patriot'],
  [/corsair|^force|^cssd/i, 'Corsair'],
  [/pny|^cs\d{3,4}/i, 'PNY'],
  [/silicon\s?power|^spcc|^sp\d{3}ss/i, 'Silicon Power'],
  [/team\s?group|^t-?force|^tm\d/i, 'TeamGroup'],
  [/hp\b|^hp\s/i, 'HP'],
  [/dell/i, 'Dell'],
  [/lenovo/i, 'Lenovo'],
  [/transcend|^ts\d/i, 'Transcend'],
  [/hikvision|^hs-ssd/i, 'Hikvision'],
  [/kioxia/i, 'Kioxia'],
  [/phison/i, 'Phison'],
  [/biwin|^bw/i, 'Biwin'],
];

/** Marca del disco: la que informa el sistema, o la que se deduce del modelo. '' si no se sabe. */
export function marcaDisco(modelo?: string, fabricante?: string): string {
  const f = (fabricante ?? '').trim();
  const sinValor = /^(\(standard disk drives\)|standard|generic|unknown|ata|nvme|scsi|disk|disco)$/i;
  if (f && !sinValor.test(f)) {
    const conocida = MARCAS_DISCO.find(([re]) => re.test(f));
    return conocida ? conocida[1] : f;
  }
  const m = (modelo ?? '').trim();
  if (!m) return '';
  const conocida = MARCAS_DISCO.find(([re]) => re.test(m));
  return conocida ? conocida[1] : '';
}

const PATRON_M2 = /nvme|m\.2|mzv[lkpb]|ssdpe|\bsn\d{3}|\bpm9\d|hfs\d+g|\bkbg|\bkxg|\bbc\d{3}|\bcl\d\b|\brc\d{3}|\bp\d{1,2}\s*plus/i;

export function tipoDisco(d: { modelo?: string; tipo?: string }): (typeof TIPOS_DISCO)[number] {
  const dicho = (d.tipo ?? '').toLowerCase();
  const modelo = d.modelo ?? '';
  if (/nvme|m\.2/.test(dicho)) return 'M.2';
  if (/ssd|solid/.test(dicho)) return PATRON_M2.test(modelo) ? 'M.2' : 'SSD';
  if (/hdd|rotat/.test(dicho)) return 'HDD';
  if (PATRON_M2.test(modelo)) return 'M.2';
  if (/ssd|emmc|flash|solid/i.test(modelo)) return 'SSD';
  // "Fixed hard disk media" lo dice Windows de cualquier disco; no prueba que sea giratorio.
  return 'Sin identificar';
}

export function discosDetallados(discos: NonNullable<ReporteDto['discos']>): Disco[] {
  const lista: Disco[] = [];
  for (const d of discos) {
    // Capacidad comercial: 256 060 514 304 bytes son un disco de "256 GB".
    const gb = Math.round(d.tamanoBytes / 1e9);
    if (gb <= 0) continue;
    lista.push({
      tipo: tipoDisco(d),
      marca: marcaDisco(d.modelo, d.marca),
      modelo: (d.modelo ?? '').trim().slice(0, 100),
      capacidadGb: gb,
    });
  }
  return lista;
}

/**
 * Si el script no pudo saber el tipo o la marca de un disco que ya estaba cargado (mismo modelo y
 * capacidad) con esos datos corregidos a mano, se conservan.
 */
export function conservarTipos(nuevos: Disco[], previos: Disco[]): Disco[] {
  return nuevos.map((n) => {
    const p = previos.find((x) => x.modelo === n.modelo && x.capacidadGb === n.capacidadGb);
    if (!p) return n;
    return {
      ...n,
      tipo: n.tipo === 'Sin identificar' && p.tipo !== 'Sin identificar' ? p.tipo : n.tipo,
      marca: n.marca || p.marca,
    };
  });
}

// Códigos JEDEC con los que muchos módulos de RAM informan su fabricante.
const JEDEC: Record<string, string> = {
  '859b': 'Crucial', '9b85': 'Crucial', '802c': 'Micron', '2c00': 'Micron', '80ce': 'Samsung',
  'ce00': 'Samsung', '80ad': 'SK hynix', 'ad00': 'SK hynix', '04cd': 'G.Skill', 'cd04': 'G.Skill',
  '9801': 'Kingston', '0198': 'Kingston', '029e': 'Corsair', '9e02': 'Corsair', '7f7f': '',
  '8551': 'Qimonda', '0b00': 'Nanya', '830b': 'Nanya', '8980': 'Transcend', '014f': 'Transcend',
  '0c00': 'ADATA', '7fcb': 'ADATA', 'cb00': 'ADATA', '0ba0': 'Elpida', '98ff': 'Kingston',
};
const MARCAS_RAM: [RegExp, string][] = [
  [/kingston|hyperx|^kh[xf]|^kf\d|^kvr|^99[0-9]{5}/i, 'Kingston'], [/samsung/i, 'Samsung'],
  [/crucial|ballistix|^ct\d|^bl\d/i, 'Crucial'], [/micron|^mt\d/i, 'Micron'],
  [/hynix|^hma|^hmt|^hmc/i, 'SK hynix'], [/corsair|^cm[kwvsrt]/i, 'Corsair'],
  [/g\.?\s?skill|^f[34]-/i, 'G.Skill'], [/adata|xpg|^ad[34]/i, 'ADATA'],
  [/team|t-?force|^t[dp]/i, 'TeamGroup'], [/patriot|^psd|^pv/i, 'Patriot'], [/transcend|^ts/i, 'Transcend'],
  [/nanya|^nt\d/i, 'Nanya'], [/elpida/i, 'Elpida'], [/apacer/i, 'Apacer'], [/pny/i, 'PNY'],
  [/lexar/i, 'Lexar'], [/netac/i, 'Netac'], [/asint/i, 'Asint'], [/smart/i, 'Smart'], [/hp\b/i, 'HP'],
  [/dell/i, 'Dell'], [/lenovo/i, 'Lenovo'], [/apple/i, 'Apple'], [/ramaxel|^rmsa|^rmut/i, 'Ramaxel'],
  [/zotac/i, 'Zotac'], [/asus/i, 'Asus'], [/gigabyte/i, 'Gigabyte'], [/mushkin/i, 'Mushkin'], [/avexir/i, 'Avexir'],
];

export function marcaRam(fabricante?: string, parte?: string): string {
  const f = (fabricante ?? '').trim();
  if (f && !/^(undefined|unknown|manufacturer\d*|not specified|to be filled.*|oem|none|0+|ff+|n\/a|\[empty\])$/i.test(f)) {
    const hex = f.replace(/^0x/i, '').toLowerCase();
    if (/^[0-9a-f]{4}$/.test(hex)) {
      if (hex in JEDEC) return JEDEC[hex];
      // Un código que no conocemos no es una marca: se deja vacío para completarlo a mano.
    } else {
      const c = MARCAS_RAM.find(([re]) => re.test(f));
      return c ? c[1] : f.slice(0, 60);
    }
  }
  const p = (parte ?? '').trim();
  const c = p ? MARCAS_RAM.find(([re]) => re.test(p)) : undefined;
  return c ? c[1] : '';
}

export function marcaGrafico(nombre?: string, fabricante?: string): string {
  const t = `${nombre ?? ''} ${fabricante ?? ''}`;
  if (/nvidia|geforce|quadro|gtx|rtx|tesla|\bgt\s?\d/i.test(t)) return 'NVIDIA';
  if (/intel|\buhd\b|\biris\b|\bhd graphics\b|\bgma\b/i.test(t)) return 'Intel';
  if (/\bamd\b|radeon|ati\b|firepro|vega/i.test(t)) return 'AMD';
  if (/apple|\bm[1-9]\b/i.test(t)) return 'Apple';
  const f = (fabricante ?? '').trim();
  return f && !/^(microsoft|vmware|unknown)/i.test(f) ? f.slice(0, 60) : '';
}

/** Quita la marca del inicio del nombre ("NVIDIA GeForce GT 710" → "GeForce GT 710"). */
function sinMarca(nombre: string, marca: string): string {
  if (!marca) return nombre;
  return nombre.replace(new RegExp(`^${marca.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\((R|TM)\\))?(\\s+Corporation)?\\s+`, 'i'), '');
}

export function tarjetasGraficas(graficos: NonNullable<ReporteDto['graficos']>): TarjetaGrafica[] {
  const lista: TarjetaGrafica[] = [];
  for (const g of graficos) {
    const nombre = (g.nombre ?? '').trim();
    if (!nombre) continue;
    const integrado = esGraficoIntegrado(nombre);
    const marca = marcaGrafico(nombre, g.fabricante);
    lista.push({
      // Sin certeza se asume integrada, como siempre; la lista permite corregirlo.
      tipo: integrado === false ? 'Externa' : 'Integrada',
      marca,
      modelo: sinMarca(nombre, marca).slice(0, 120),
      memoriaMb: Math.max(0, Math.round(g.memoriaMb ?? 0)),
    });
  }
  return lista;
}

export function modulosRam(ram: NonNullable<ReporteDto['ram']>): ModuloRam[] {
  const lista: ModuloRam[] = [];
  for (const m of ram.detalle ?? []) {
    const gb = Math.round((m.capacidadBytes / 2 ** 30) * 100) / 100;
    if (gb <= 0) continue;
    const t = tipoRam({ tipoCodigo: m.tipoCodigo, tipoTexto: m.tipoTexto, mhz: m.mhz });
    lista.push({
      marca: marcaRam(m.fabricante, m.parte),
      modelo: (m.parte ?? '').trim().slice(0, 100),
      capacidadGb: gb,
      tipo: t,
      mhz: Math.round(m.mhz ?? 0),
    });
  }
  return lista;
}

/** Las pantallas informan su tamaño en cm enteros: se da en pulgadas con medio punto de precisión. */
export function redondearPulgadas(p?: number): number {
  if (!p || !Number.isFinite(p) || p < 5 || p > 120) return 0;
  return Math.round(p * 2) / 2;
}

export function monitoresDetallados(r: ReporteDto): Monitor[] {
  const fuentes = r.monitores?.length ? r.monitores : r.monitor ? [r.monitor] : [];
  const lista: Monitor[] = [];
  for (const m of fuentes) {
    const marca = marcaMonitor(m.fabricante);
    const modelo = (m.modelo ?? '').trim();
    const serie = ((m as { serie?: string }).serie ?? '').trim();
    if (!marca && !modelo) continue;
    lista.push({ marca, modelo, serie, tipo: '', color: '', pulgadas: redondearPulgadas(m.pulgadas) });
  }
  return lista;
}

export function resumenDiscos(discos: Disco[]): { hddGb: number; ssdGb: number } {
  const suma = (tipos: string[]) =>
    Math.round(discos.filter((d) => tipos.includes(d.tipo)).reduce((a, d) => a + d.capacidadGb, 0) * 100) / 100;
  return { hddGb: suma(['HDD']), ssdGb: suma(['SSD', 'M.2']) };
}

export interface Almacenamiento {
  hddGb: number;
  ssdGb: number;
  advertencias: string[];
}

// Valores de relleno que muchos fabricantes dejan en la BIOS y que se repiten entre equipos distintos.
const SERIAL_INVALIDO =
  /^(to be filled.*|default string|none|n\/a|na|not specified|not applicable|system serial number|chassis serial number|base board serial number|sernum\d*|serial ?number|123456789\d*|0123456789.*|unknown|o\.?e\.?m\.?)$/i;
// UUID de plantilla de AMI (03000200-0400-0500-0006-000700080009) presente en muchas placas.
const UUID_DE_PLANTILLA = new Set(['03000200040005000006000700080009', '00020003000400050006000700080009']);

function util(valor?: string): string {
  const v = (valor ?? '').trim();
  const alfanumerico = v.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (alfanumerico.length < 4) return '';
  if (SERIAL_INVALIDO.test(v)) return '';
  if (/^(.)\1+$/.test(alfanumerico)) return ''; // 0000..., ffff...
  if (UUID_DE_PLANTILLA.has(alfanumerico)) return '';
  return v.toLowerCase();
}

/** Huella estable de la máquina; null si el equipo no informa nada fiable. */
export function identificador(huella: ReporteDto['huella']): string | null {
  if (!huella) return null;
  const partes = [util(huella.uuid), util(huella.serialEquipo), util(huella.serialPlaca)].filter(Boolean);
  if (partes.length === 0) return null;
  return `h1:${createHash('sha256').update(partes.join('|')).digest('hex').slice(0, 32)}`;
}

// ---------------------------------------------------------------------------------------------
// Socket, chipset y datos del equipo
// ---------------------------------------------------------------------------------------------

const MOVIL = /\b(\d{3,5})(U|Y|H|HK|HQ|HS|HX|M|MQ|QM|T|P|G[1-7]|E|XM)\b/i;

/**
 * Socket deducido del modelo de procesador, para cuando la BIOS informa un código interno ("U3E1").
 * Es una estimación: se usa solo si el equipo no informó un socket reconocible.
 */
export function socketPorProcesador(cpu?: string): string {
  const t = (cpu ?? '').replace(/\((R|TM)\)/gi, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return '';

  // Intel Core: i3-2100, i5-4590, i7-8700K, i9-12900K, Core Ultra 5 245K...
  const core = /\bi[3579]-(\d{3,5})([A-Z]{0,3})\b/i.exec(t);
  if (core) {
    const num = core[1];
    const sufijo = core[2].toUpperCase();
    if (/^(U|Y|H|HK|HQ|HS|HX|M|MQ|QM|P|G\d|E|XM|T)$/.test(sufijo) && !/^T$/.test(sufijo)) return ''; // móvil
    if (num.length === 3) return num[0] === '9' && /i7/i.test(t) ? 'LGA1366' : 'LGA1156';
    const gen = num.length === 4 ? Number(num[0]) : Number(num.slice(0, 2));
    if (gen === 2 || gen === 3) return 'LGA1155';
    if (gen === 4 || gen === 5) return 'LGA1150';
    if (gen >= 6 && gen <= 9) return 'LGA1151';
    if (gen === 10 || gen === 11) return 'LGA1200';
    if (gen >= 12 && gen <= 14) return 'LGA1700';
  }
  if (/core\s+ultra\s+[3579]\s+\d{3}/i.test(t)) return /\d{3}(U|H|HX)\b/i.test(t) ? '' : 'LGA1851';

  // Pentium / Celeron "G": G620 (1155), G3220 (1150), G4400 (1151), G5900 (1200), G7400 (1700)...
  const g = /\b(?:Pentium|Celeron)\b.*?\bG(\d{3,4})\b/i.exec(t);
  if (g) {
    const n = g[1];
    if (n.length === 3) return 'LGA1155';
    const a = Number(n.slice(0, 2));
    if (a === 39 || a === 40 || a === 44 || a === 49 || a === 45 || a === 54 || a === 55 || a === 56) return 'LGA1151';
    if (a === 59 || a === 64 || a === 65 || a === 66 || a === 69) return 'LGA1200';
    if (a >= 70) return 'LGA1700';
    if (n[0] === '1' && Number(n.slice(0, 2)) >= 18) return 'LGA1150';
    if (n[0] === '1' || n[0] === '2') return 'LGA1155';
    if (n[0] === '3') return 'LGA1150';
  }

  // Core 2 / Pentium Dual-Core / Celeron antiguos (E5300, E7500, E8400, Q6600, Q9550).
  if (/\b(core\(?tm\)?\s?2|core\s?2|pentium|celeron)\b/i.test(t) && /\b(E[2-8]\d{3}|Q[6-9]\d{3})\b/.test(t)) return 'LGA775';
  if (/\bCore\s?2\b/i.test(t) && /\b(E[2-8]\d{2}|Q[6-9]\d{3})\b/.test(t)) return 'LGA775';

  // AMD Ryzen / Athlon (AM4, AM5) y FX / Phenom / Athlon II (AM3+, AM3).
  const ryzen = /\bRyzen\s+(?:Threadripper\s+)?[3579]\s+(?:PRO\s+)?(\d{4})([A-Z0-9]{0,3})\b/i.exec(t);
  if (ryzen) {
    const suf = ryzen[2].toUpperCase();
    if (/^(U|H|HS|HX|HX3D|C)$/.test(suf)) return '';
    const serie = Number(ryzen[1][0]);
    if (/threadripper/i.test(t)) return serie >= 5 ? 'sTRX4' : 'TR4';
    if (serie >= 1 && serie <= 5) return 'AM4';
    if (serie >= 7 && serie <= 9) return 'AM5';
  }
  if (/\bAthlon\b.*\b(200GE|220GE|240GE|300GE|3000G|PRO\s?[234]\d{2}GE?)\b/i.test(t)) return 'AM4';
  if (/\bFX\s*-?\s*\d{4}/i.test(t)) return 'AM3+';
  if (/\b(Phenom\s?II|Athlon\s?II|Sempron)\b/i.test(t)) return 'AM3';
  const apu = /\bA(\d{1,2})-(\d{4})/i.exec(t);
  if (apu) return Number(apu[2][0]) >= 7 ? 'FM2+' : Number(apu[2][0]) >= 5 ? 'FM2' : 'FM1';
  return '';
}

// Chipsets de placa: Intel (H61, B85, Z390...) y AMD (A320, B450, X570...). Sin el sufijo de formato ("M").
const CHIPSET_TEXTO = /\b((?:[ABHQWXZ]\d{2,3})|C\d{3}|TRX40|WRX80)(?:[A-Z]{0,2})\b/;

/** Chipset a partir del controlador LPC (Intel) o, si no sirve, del modelo de la placa. Estimación. */
export function chipset(lpc?: string, placaModelo?: string): string {
  const l = (lpc ?? '').replace(/\((R|TM)\)/gi, ' ');
  const delModelo = CHIPSET_TEXTO.exec((placaModelo ?? '').replace(/\((R|TM)\)/gi, ' '))?.[1] ?? '';
  // "7 Series/C216": el controlador solo dice la familia, no el modelo; el de la placa es más preciso.
  const familia = /\b(\d{1,3})\s+Series(?:\/(C\d{3}))?/i.exec(l);
  if (familia) {
    if (delModelo) return delModelo;
    return familia[2] ? `${familia[1]} Series (${familia[2].toUpperCase()})` : `${familia[1]} Series`;
  }
  return CHIPSET_TEXTO.exec(l)?.[1] ?? delModelo;
}

const RELLENO =
  /^(to be filled.*|default string|system (product name|manufacturer|version)|not (specified|applicable)|unknown|none|n\/a|na|o\.?e\.?m\.?|oem|type1.*|manufacturer)$/i;

/** Marca del equipo en su forma corta ("Dell Inc." → "Dell", "Hewlett-Packard" → "HP"). */
export function marcaEquipo(fabricante?: string): string {
  const f = (fabricante ?? '').trim();
  if (!f || RELLENO.test(f)) return '';
  const conocidas: [RegExp, string][] = [
    [/^dell/i, 'Dell'], [/^hp\b|hewlett|^hp inc/i, 'HP'], [/^lenovo/i, 'Lenovo'], [/^asus/i, 'Asus'],
    [/^acer/i, 'Acer'], [/^msi|micro-?star/i, 'MSI'], [/^gigabyte/i, 'Gigabyte'], [/^samsung/i, 'Samsung'],
    [/^toshiba/i, 'Toshiba'], [/^sony|^vaio/i, 'Sony'], [/^apple/i, 'Apple'], [/^positivo/i, 'Positivo'],
    [/^compaq/i, 'Compaq'], [/^fujitsu/i, 'Fujitsu'], [/^intel/i, 'Intel'], [/^huawei/i, 'Huawei'],
    [/^xiaomi/i, 'Xiaomi'], [/^lg\b/i, 'LG'], [/^jetway/i, 'Jetway'], [/^foxconn/i, 'Foxconn'],
    [/^ecs|elitegroup/i, 'ECS'], [/^biostar/i, 'Biostar'], [/^asrock/i, 'ASRock'], [/^clon|^generic|^gen[eé]ric/i, 'Genérico'],
  ];
  const c = conocidas.find(([re]) => re.test(f));
  if (c) return c[1];
  return f.replace(/[,.]?\s*(inc|corp|corporation|co|ltd|limited|computer|technology)\b\.?/gi, '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

export function modeloEquipo(modelo?: string): string {
  const m = (modelo ?? '').trim();
  return !m || RELLENO.test(m) ? '' : m.slice(0, 100);
}

export function serieEquipo(serie?: string): string {
  const s = (serie ?? '').trim();
  const alfanumerico = s.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (alfanumerico.length < 4 || RELLENO.test(s) || SERIAL_INVALIDO.test(s) || /^(.)\1+$/.test(alfanumerico)) return '';
  return s.slice(0, 100);
}

const CHASIS_ESCRITORIO = new Set([3, 4, 5, 6, 7, 15, 16, 35, 36]);
const CHASIS_LAPTOP = new Set([8, 9, 10, 14, 30, 31, 32]);
export function tipoEquipo(chasis?: number, texto?: string): (typeof TIPOS_EQUIPO)[number] | '' {
  const t = (texto ?? '').toLowerCase();
  if (/todo en uno|all.?in.?one|aio/.test(t)) return 'Todo en uno';
  if (/laptop|notebook|portátil|portatil/.test(t)) return 'Laptop';
  if (/escritorio|desktop/.test(t)) return 'Escritorio';
  if (chasis === 13) return 'Todo en uno';
  if (chasis !== undefined && CHASIS_ESCRITORIO.has(chasis)) return 'Escritorio';
  if (chasis !== undefined && CHASIS_LAPTOP.has(chasis)) return 'Laptop';
  return '';
}

/**
 * Conserva lo que se cargó a mano de un monitor (tipo, color) cuando el script lo vuelve a detectar,
 * y las pulgadas anteriores si ahora no se detectan.
 */
export function conservarMonitores(nuevos: Monitor[], previos: Monitor[]): Monitor[] {
  const clave = (m: Monitor) => `${m.marca}|${m.modelo}`.toLowerCase();
  const usados = new Set<number>();
  return nuevos.map((n) => {
    const i = previos.findIndex((p, j) => !usados.has(j) && clave(p) === clave(n) && (!p.serie || !n.serie || p.serie === n.serie));
    if (i < 0) return n;
    usados.add(i);
    const p = previos[i];
    return { ...n, tipo: n.tipo || p.tipo || '', color: n.color || p.color || '', pulgadas: n.pulgadas || p.pulgadas || 0, serie: n.serie || p.serie };
  });
}
