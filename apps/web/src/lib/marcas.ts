// Sugerencias de marcas para completar los campos "Marca". No limitan lo que se puede escribir.
export const GENERICO = 'Genérico';
export const AYUDA_MARCA = `Si no la conoces, escribe «${GENERICO}».`;

const con = (l: string[]) => [...l, GENERICO];

export const MARCAS: Record<string, string[]> = {
  equipo: con(['Dell', 'HP', 'Lenovo', 'Acer', 'Asus', 'Apple', 'Compaq', 'Toshiba', 'Samsung', 'Positivo', 'Jetway', 'Intel']),
  placa: con(['ASUS', 'Gigabyte', 'MSI', 'ASRock', 'Biostar', 'Intel', 'ECS', 'Foxconn', 'Dell', 'HP', 'Lenovo']),
  disco: con(['Seagate', 'Western Digital', 'Kingston', 'Samsung', 'Crucial', 'Toshiba', 'ADATA', 'Hitachi / HGST', 'Intel', 'SanDisk', 'Maxtor', 'Netac', 'Lexar', 'PNY', 'Apple']),
  ram: con(['Kingston', 'Crucial', 'Samsung', 'SK hynix', 'Micron', 'Corsair', 'G.Skill', 'ADATA', 'TeamGroup', 'Patriot', 'Transcend', 'Nanya', 'HP', 'Dell']),
  grafico: con(['Intel', 'NVIDIA', 'AMD', 'Apple', 'ASUS', 'Gigabyte', 'MSI', 'Zotac']),
  monitor: con(['Dell', 'LG', 'Samsung', 'AOC', 'HP', 'Acer', 'Asus', 'BenQ', 'Lenovo', 'Philips', 'ViewSonic', 'Apple', 'Sony', 'Toshiba']),
  teclado: con(['Logitech', 'HP', 'Dell', 'Genius', 'Microsoft', 'Lenovo', 'A4Tech', 'Acer', 'Apple', 'Halion', 'Teros', 'Redragon']),
  mouse: con(['Logitech', 'HP', 'Dell', 'Genius', 'Microsoft', 'Lenovo', 'A4Tech', 'Acer', 'Apple', 'Halion', 'Teros', 'Redragon']),
};

export const IDIOMAS_TECLADO = [
  { valor: '', etiqueta: 'Sin indicar' },
  { valor: 'Español', etiqueta: 'Español (con ñ)' },
  { valor: 'Inglés', etiqueta: 'Inglés (sin ñ)' },
  { valor: 'Otro', etiqueta: 'Otro' },
] as const;
export const CONEXIONES_TECLADO = ['USB', 'PS/2', 'Inalámbrico'] as const;
export const TIPOS_EQUIPO = ['Escritorio', 'Laptop', 'Todo en uno', 'Otro'] as const;
export const ESTADOS_EQUIPO = ['Operativo', 'En reparación', 'Dado de baja'] as const;
export const TIPOS_MONITOR = ['LCD', 'LED', 'CRT', 'Otro'] as const;
export const COLORES = ['Negro', 'Plomo', 'Blanco', 'Otro'] as const;
