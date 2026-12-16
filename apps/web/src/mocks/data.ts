import type {
  Equipo,
  Laboratorio,
  OrigenRegistro,
  Periferico,
  SistemaOperativo,
} from '../types';

// Datos de demostración (no vienen de la API todavía).
export const LABORATORIOS_MOCK: Laboratorio[] = [
  {
    id: 'lab-3',
    nombre: 'Laboratorio 3',
    ubicacion: 'Bloque B · Planta baja',
    encargado: 'Lic. Marcela Quiroga',
  },
];

const SIN_DATO: Periferico = { marca: '', codigo: '' };
const tecladoDell: Periferico = { marca: 'Dell', codigo: 'KB216' };
const mouseDell: Periferico = { marca: 'Dell', codigo: 'MS116' };
const tecladoLogi: Periferico = { marca: 'Logitech', codigo: 'K120' };
const mouseLogi: Periferico = { marca: 'Logitech', codigo: 'M90' };
const tecladoApple: Periferico = { marca: 'Apple', codigo: 'A1843' };
const mouseApple: Periferico = { marca: 'Apple', codigo: 'A1657' };
const monDell: Periferico = { marca: 'Dell', codigo: 'E1914H' };
const monLg: Periferico = { marca: 'LG', codigo: '20M37A' };
const monHp: Periferico = { marca: 'HP', codigo: 'V194' };
const monApple: Periferico = { marca: 'Apple', codigo: 'Integrado' };

type Placa = Equipo['placa'];
type Ram = Equipo['ram'];

function pc(
  numero: number,
  procesador: string,
  placa: Placa,
  ram: Ram,
  graficos: Equipo['graficos'],
  almacenamiento: Equipo['almacenamiento'],
  sistemaOperativo: SistemaOperativo,
  origen: OrigenRegistro,
  perifericos: { teclado: Periferico; mouse: Periferico; monitor: Periferico },
): Equipo {
  return {
    id: `eq-${numero}`,
    laboratorioId: 'lab-3',
    numero,
    procesador,
    placa,
    ram,
    graficos,
    almacenamiento,
    sistemaOperativo,
    origen,
    ...perifericos,
  };
}

const dellH61: Placa = { socket: 'LGA1155', marca: 'Dell Inc.', modelo: '06D7TR', chipset: 'H61' };
const gigaH61: Placa = { socket: 'LGA1155', marca: 'Gigabyte', modelo: 'H61M-S1', chipset: 'H61' };
const asusH81: Placa = { socket: 'LGA1150', marca: 'ASUS', modelo: 'H81M-K', chipset: 'H81' };
const hp805b: Placa = { socket: 'LGA1151', marca: 'HP', modelo: '805B', chipset: 'Q150' };
const gigaB360: Placa = { socket: 'LGA1151', marca: 'Gigabyte', modelo: 'B360M-DS3H', chipset: 'B360' };
const asrH410: Placa = { socket: 'LGA1200', marca: 'ASRock', modelo: 'H410M-HDV', chipset: 'H410' };
const msiB450: Placa = { socket: 'AM4', marca: 'MSI', modelo: 'B450M PRO-VDH MAX', chipset: 'B450' };
const asusZ87: Placa = { socket: 'LGA1150', marca: 'ASUS', modelo: 'Z87-K', chipset: 'Z87' };
const imac: Placa = { socket: 'N/A', marca: 'Apple', modelo: 'iMac18,2', chipset: 'N/A' };

export const EQUIPOS_MOCK: Equipo[] = [
  pc(1, 'Intel Core i5-2400', dellH61,
    { slotsTotal: 2, slotsOcupados: 2, tamanoGb: 8, tipo: 'DDR3', maxGb: 16 },
    { tipo: 'Externa', memoriaMb: 2048 }, { hddGb: 500, ssdGb: 256 },
    'Windows 10', 'Automático', { teclado: tecladoDell, mouse: mouseDell, monitor: monDell }),
  pc(2, 'Intel Core i5-2400', dellH61,
    { slotsTotal: 2, slotsOcupados: 2, tamanoGb: 8, tipo: 'DDR3', maxGb: 16 },
    { tipo: 'Integrada', memoriaMb: 1024 }, { hddGb: 500, ssdGb: 0 },
    'Windows 7', 'Automático', { teclado: tecladoDell, mouse: mouseDell, monitor: monDell }),
  pc(3, 'Intel Core i5-2400', dellH61,
    { slotsTotal: 2, slotsOcupados: 1, tamanoGb: 4, tipo: 'DDR3', maxGb: 16 },
    { tipo: 'Integrada', memoriaMb: 1024 }, { hddGb: 500, ssdGb: 0 },
    'Windows 7', 'Automático', { teclado: SIN_DATO, mouse: SIN_DATO, monitor: monDell }),
  pc(4, 'Intel Core i3-3220', gigaH61,
    { slotsTotal: 2, slotsOcupados: 1, tamanoGb: 4, tipo: 'DDR3', maxGb: 16 },
    { tipo: 'Integrada', memoriaMb: 1024 }, { hddGb: 500, ssdGb: 0 },
    'Windows 7', 'Automático', { teclado: tecladoLogi, mouse: mouseLogi, monitor: monLg }),
  pc(5, 'Intel Core i3-3220', gigaH61,
    { slotsTotal: 2, slotsOcupados: 1, tamanoGb: 4, tipo: 'DDR3', maxGb: 16 },
    { tipo: 'Integrada', memoriaMb: 1024 }, { hddGb: 500, ssdGb: 0 },
    'Windows 8', 'Manual', { teclado: tecladoLogi, mouse: mouseLogi, monitor: monLg }),
  pc(6, 'Intel Core i5-4570', asusH81,
    { slotsTotal: 2, slotsOcupados: 2, tamanoGb: 8, tipo: 'DDR3', maxGb: 16 },
    { tipo: 'Integrada', memoriaMb: 1024 }, { hddGb: 1000, ssdGb: 0 },
    'Windows 10', 'Automático', { teclado: SIN_DATO, mouse: SIN_DATO, monitor: monHp }),
  pc(7, 'Intel Core i5-6500', hp805b,
    { slotsTotal: 2, slotsOcupados: 1, tamanoGb: 8, tipo: 'DDR4', maxGb: 32 },
    { tipo: 'Integrada', memoriaMb: 1024 }, { hddGb: 0, ssdGb: 256 },
    'Windows 10', 'Automático', { teclado: tecladoDell, mouse: mouseDell, monitor: monDell }),
  pc(8, 'Intel Core i5-8500', gigaB360,
    { slotsTotal: 2, slotsOcupados: 2, tamanoGb: 16, tipo: 'DDR4', maxGb: 64 },
    { tipo: 'Externa', memoriaMb: 4096 }, { hddGb: 0, ssdGb: 512 },
    'Windows 11', 'Automático', { teclado: tecladoLogi, mouse: mouseLogi, monitor: monLg }),
  pc(9, 'Intel Core i5-8500', gigaB360,
    { slotsTotal: 2, slotsOcupados: 2, tamanoGb: 16, tipo: 'DDR4', maxGb: 64 },
    { tipo: 'Externa', memoriaMb: 4096 }, { hddGb: 0, ssdGb: 512 },
    'Windows 11', 'Automático', { teclado: tecladoLogi, mouse: mouseLogi, monitor: monLg }),
  pc(10, 'Intel Core i3-10100', asrH410,
    { slotsTotal: 2, slotsOcupados: 1, tamanoGb: 8, tipo: 'DDR4', maxGb: 64 },
    { tipo: 'Integrada', memoriaMb: 1024 }, { hddGb: 0, ssdGb: 256 },
    'Windows 11', 'Manual', { teclado: tecladoDell, mouse: mouseDell, monitor: monHp }),
  pc(11, 'AMD Ryzen 5 5600G', msiB450,
    { slotsTotal: 4, slotsOcupados: 2, tamanoGb: 16, tipo: 'DDR4', maxGb: 128 },
    { tipo: 'Integrada', memoriaMb: 2048 }, { hddGb: 0, ssdGb: 512 },
    'Windows 11', 'Automático', { teclado: SIN_DATO, mouse: SIN_DATO, monitor: monLg }),
  pc(12, 'Intel Core i5-7400', imac,
    { slotsTotal: 2, slotsOcupados: 2, tamanoGb: 8, tipo: 'DDR4', maxGb: 32 },
    { tipo: 'Externa', memoriaMb: 2048 }, { hddGb: 1000, ssdGb: 0 },
    'macOS Monterey', 'Automático', { teclado: tecladoApple, mouse: mouseApple, monitor: monApple }),
  pc(13, 'Intel Core i5-7400', imac,
    { slotsTotal: 2, slotsOcupados: 2, tamanoGb: 8, tipo: 'DDR4', maxGb: 32 },
    { tipo: 'Externa', memoriaMb: 2048 }, { hddGb: 1000, ssdGb: 0 },
    'macOS Monterey', 'Automático', { teclado: tecladoApple, mouse: mouseApple, monitor: monApple }),
  pc(14, 'Intel Core i7-4770', asusZ87,
    { slotsTotal: 4, slotsOcupados: 2, tamanoGb: 16, tipo: 'DDR3', maxGb: 32 },
    { tipo: 'Externa', memoriaMb: 2048 }, { hddGb: 1000, ssdGb: 120 },
    'Windows 8', 'Manual', { teclado: tecladoDell, mouse: mouseLogi, monitor: monDell }),
];
