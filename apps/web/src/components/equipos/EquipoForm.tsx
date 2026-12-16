import { useRef, useState, type ChangeEvent, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import {
  SISTEMAS,
  TIPOS_DISCO,
  TIPOS_RAM,
  type Equipo,
  type EquipoInput,
  type Laboratorio,
  type SistemaOperativo,
  type MonitorEquipo,
  type TipoDisco,
  type TipoGrafico,
  type TipoRam,
} from '../../types';
import { Button } from '../ui/Button';
import { SelectField, TextField } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { ListaDispositivos } from './ListaDispositivos';
import {
  AYUDA_MARCA,
  COLORES,
  CONEXIONES_TECLADO,
  ESTADOS_EQUIPO,
  IDIOMAS_TECLADO,
  MARCAS,
  TIPOS_EQUIPO,
  TIPOS_MONITOR,
} from '../../lib/marcas';

// Los números se escriben en campos de texto: aquí se guardan como texto hasta validar.
interface DiscoForm { tipo: TipoDisco; marca: string; modelo: string; capacidad: string }
interface ModuloForm { marca: string; modelo: string; capacidad: string; tipo: TipoRam; mhz: string }
interface TarjetaForm { tipo: TipoGrafico; marca: string; modelo: string; memoria: string }
interface MonitorForm { marca: string; modelo: string; serie: string; pulgadas: string; tipo: string; color: string }

const MAX_DISCOS = 8;
const MAX_MODULOS = 16;
const MAX_TARJETAS = 4;
const MAX_MONITORES = 6;

interface FormState {
  laboratorioId: string;
  numero: string;
  procesador: string;
  socket: string;
  placaMarca: string;
  placaModelo: string;
  chipset: string;
  slotsTotal: string;
  slotsOcupados: string;
  tamanoGb: string;
  tipoRam: string;
  maxGb: string;
  discos: DiscoForm[];
  modulos: ModuloForm[];
  tarjetas: TarjetaForm[];
  monitores: MonitorForm[];
  sistema: string;
  tecladoMarca: string;
  tecladoCodigo: string;
  tecladoIdioma: string;
  tecladoConexion: string;
  mouseMarca: string;
  mouseCodigo: string;
  equipoMarca: string;
  equipoModelo: string;
  equipoSerie: string;
  tipoEquipo: string;
  codigoInventario: string;
  estado: string;
  ubicacion: string;
  observaciones: string;
}

type Errores = Partial<Record<Exclude<keyof FormState, 'discos' | 'modulos' | 'tarjetas' | 'monitores'>, string>>;
// Errores de los elementos de las listas, por clave: "discos.0.capacidad".
type ErroresLista = Record<string, string>;

const FORM_ID = 'form-equipo';

function aTexto(n: number, vacioSiCero = false): string {
  return vacioSiCero && n === 0 ? '' : String(n);
}

function estadoInicial(
  laboratorioId: string,
  numeroSugerido: number,
  e?: Equipo,
): FormState {
  if (!e) {
    return {
      laboratorioId,
      numero: String(numeroSugerido),
      procesador: '',
      socket: '',
      placaMarca: '',
      placaModelo: '',
      chipset: '',
      slotsTotal: '2',
      slotsOcupados: '1',
      tamanoGb: '',
      tipoRam: 'DDR4',
      maxGb: '',
      discos: [{ tipo: 'HDD', marca: '', modelo: '', capacidad: '' }],
      modulos: [],
      tarjetas: [{ tipo: 'Integrada', marca: '', modelo: '', memoria: '' }],
      monitores: [{ marca: '', modelo: '', serie: '', pulgadas: '', tipo: '', color: '' }],
      sistema: 'Windows 10',
      tecladoMarca: '',
      tecladoCodigo: '',
      tecladoIdioma: '',
      tecladoConexion: '',
      mouseMarca: '',
      mouseCodigo: '',
      equipoMarca: '',
      equipoModelo: '',
      equipoSerie: '',
      tipoEquipo: '',
      codigoInventario: '',
      estado: 'Operativo',
      ubicacion: '',
      observaciones: '',
    };
  }
  return {
    laboratorioId: e.laboratorioId,
    numero: String(e.numero),
    procesador: e.procesador,
    socket: e.placa.socket,
    placaMarca: e.placa.marca,
    placaModelo: e.placa.modelo,
    chipset: e.placa.chipset,
    slotsTotal: String(e.ram.slotsTotal),
    slotsOcupados: String(e.ram.slotsOcupados),
    tamanoGb: String(e.ram.tamanoGb),
    tipoRam: e.ram.tipo,
    maxGb: aTexto(e.ram.maxGb, true),
    discos: e.discos.map((d) => ({ tipo: d.tipo, marca: d.marca, modelo: d.modelo, capacidad: String(d.capacidadGb) })),
    modulos: e.modulosRam.map((m) => ({
      marca: m.marca,
      modelo: m.modelo,
      capacidad: String(m.capacidadGb),
      tipo: m.tipo,
      mhz: aTexto(m.mhz, true),
    })),
    tarjetas: e.tarjetasGraficas.map((t) => ({
      tipo: t.tipo,
      marca: t.marca,
      modelo: t.modelo,
      memoria: aTexto(t.memoriaMb, true),
    })),
    monitores: e.monitores.map((m) => ({
      marca: m.marca,
      modelo: m.modelo,
      serie: m.serie,
      pulgadas: aTexto(m.pulgadas, true),
      tipo: m.tipo,
      color: m.color,
    })),
    sistema: e.sistemaOperativo,
    tecladoMarca: e.teclado.marca,
    tecladoCodigo: e.teclado.codigo,
    tecladoIdioma: e.teclado.idioma,
    tecladoConexion: e.teclado.conexion,
    mouseMarca: e.mouse.marca,
    mouseCodigo: e.mouse.codigo,
    equipoMarca: e.equipo.marca,
    equipoModelo: e.equipo.modelo,
    equipoSerie: e.equipo.serie,
    tipoEquipo: e.equipo.tipo,
    codigoInventario: e.codigoInventario,
    estado: e.estado,
    ubicacion: e.ubicacion,
    observaciones: e.observaciones,
  };
}

// Con módulos cargados, el total de RAM y las ranuras ocupadas salen de ellos.
function tamanoDeModulos(f: FormState): number {
  return Math.round(f.modulos.reduce((s, m) => s + (Number(m.capacidad) || 0), 0) * 100) / 100;
}
function tipoDeModulos(f: FormState): TipoRam | null {
  const tipos = [...new Set(f.modulos.map((m) => m.tipo).filter((t) => t !== 'Desconocida'))];
  return tipos.length === 1 ? tipos[0] : null;
}

// Un campo vacío cuenta como "no informado" (NaN) para que la validación lo distinga de 0.
function numero(s: string): number {
  return s.trim() === '' ? NaN : Number(s);
}

// Para campos opcionales: vacío significa 0.
function opcional(s: string): number {
  return s.trim() === '' ? 0 : Number(s);
}

function validar(f: FormState, existentes: Equipo[], idActual?: string): { err: Errores; lista: ErroresLista } {
  const err: Errores = {};
  const lista: ErroresLista = {};
  const conModulos = f.modulos.length > 0;

  const n = numero(f.numero);
  if (!Number.isInteger(n) || n < 1) {
    err.numero = 'Ingresa un número entero mayor a 0.';
  } else if (
    existentes.some(
      (e) => e.id !== idActual && e.laboratorioId === f.laboratorioId && e.numero === n,
    )
  ) {
    err.numero = 'Ya existe un equipo con ese número en este laboratorio.';
  }

  if (!f.procesador.trim()) err.procesador = 'Indica el procesador.';

  const total = numero(f.slotsTotal);
  if (!Number.isInteger(total) || total < 1 || total > 16) {
    err.slotsTotal = 'Entre 1 y 16 ranuras.';
  }
  const ocupados = conModulos ? f.modulos.length : numero(f.slotsOcupados);
  if (!Number.isInteger(ocupados) || ocupados < 0) {
    err.slotsOcupados = 'Ingresa un número válido.';
  } else if (!err.slotsTotal && ocupados > total) {
    err.slotsOcupados = conModulos
      ? 'Hay más módulos que ranuras: aumenta las ranuras totales.'
      : 'No puede superar las ranuras totales.';
  }

  const tamano = conModulos ? tamanoDeModulos(f) : numero(f.tamanoGb);
  if (!Number.isFinite(tamano) || tamano <= 0) err.tamanoGb = 'Indica la RAM instalada.';

  const max = opcional(f.maxGb);
  if (!Number.isFinite(max) || max < 0) {
    err.maxGb = 'Ingresa un número válido.';
  } else if (max > 0 && Number.isFinite(tamano) && max < tamano) {
    err.maxGb = 'No puede ser menor que la RAM actual.';
  }

  f.modulos.forEach((m, i) => {
    const c = numero(m.capacidad);
    if (!Number.isFinite(c) || c <= 0) lista[`modulos.${i}.capacidad`] = 'Indica el tamaño.';
    const mhz = opcional(m.mhz);
    if (!Number.isInteger(mhz) || mhz < 0) lista[`modulos.${i}.mhz`] = 'Número entero.';
  });

  f.discos.forEach((d, i) => {
    const c = numero(d.capacidad);
    if (!Number.isFinite(c) || c < 1) lista[`discos.${i}.capacidad`] = 'Indica la capacidad (GB).';
  });
  f.monitores.forEach((m, i) => {
    const pulg = opcional(m.pulgadas);
    if (!Number.isFinite(pulg) || pulg < 0 || pulg > 200) lista[`monitores.${i}.pulgadas`] = 'Número válido.';
  });
  f.tarjetas.forEach((t, i) => {
    const mem = opcional(t.memoria);
    if (!Number.isFinite(mem) || mem < 0) lista[`tarjetas.${i}.memoria`] = 'Número válido.';
  });
  if (f.discos.length === 0) lista.discos = 'Agrega al menos un disco.';
  if (f.tarjetas.length === 0) lista.tarjetas = 'Agrega al menos una tarjeta gráfica.';

  return { err, lista };
}

function suma(discos: Equipo['discos'], tipos: string[]): number {
  return Math.round(discos.filter((d) => tipos.includes(d.tipo)).reduce((s, d) => s + d.capacidadGb, 0) * 100) / 100;
}

function aEquipo(f: FormState, origen: Equipo['origen']): EquipoInput {
  const t = (s: string) => s.trim();
  const conModulos = f.modulos.length > 0;
  const discos = f.discos.map((d) => ({ tipo: d.tipo, marca: t(d.marca), modelo: t(d.modelo), capacidadGb: Number(d.capacidad) }));
  const modulosRam = f.modulos.map((m) => ({
    marca: t(m.marca),
    modelo: t(m.modelo),
    capacidadGb: Number(m.capacidad),
    tipo: m.tipo,
    mhz: opcional(m.mhz),
  }));
  const tarjetasGraficas = f.tarjetas.map((g) => ({ tipo: g.tipo, marca: t(g.marca), modelo: t(g.modelo), memoriaMb: opcional(g.memoria) }));
  const monitores = f.monitores
    .map((m) => ({
      marca: t(m.marca),
      modelo: t(m.modelo),
      serie: t(m.serie),
      tipo: m.tipo as MonitorEquipo['tipo'],
      color: m.color as MonitorEquipo['color'],
      pulgadas: opcional(m.pulgadas),
    }))
    .filter((m) => m.marca || m.modelo || m.serie || m.pulgadas > 0);
  return {
    laboratorioId: f.laboratorioId,
    numero: Number(f.numero),
    procesador: t(f.procesador),
    placa: {
      socket: t(f.socket),
      marca: t(f.placaMarca),
      modelo: t(f.placaModelo),
      chipset: t(f.chipset),
    },
    ram: {
      slotsTotal: Number(f.slotsTotal),
      slotsOcupados: conModulos ? f.modulos.length : Number(f.slotsOcupados),
      tamanoGb: conModulos ? tamanoDeModulos(f) : Number(f.tamanoGb),
      tipo: (conModulos ? tipoDeModulos(f) : null) ?? (f.tipoRam as TipoRam),
      maxGb: opcional(f.maxGb),
    },
    discos,
    modulosRam,
    tarjetasGraficas,
    monitores,
    // Resumen: el servidor lo vuelve a calcular a partir de las listas.
    graficos: {
      tipo: (tarjetasGraficas.find((t) => t.tipo === 'Externa') ?? tarjetasGraficas[0]).tipo,
      memoriaMb: (tarjetasGraficas.find((t) => t.tipo === 'Externa') ?? tarjetasGraficas[0]).memoriaMb,
    },
    almacenamiento: {
      hddGb: suma(discos, ['HDD']),
      ssdGb: suma(discos, ['SSD', 'M.2']),
    },
    sistemaOperativo: f.sistema as SistemaOperativo,
    teclado: {
      marca: t(f.tecladoMarca),
      codigo: t(f.tecladoCodigo),
      idioma: f.tecladoIdioma as Equipo['teclado']['idioma'],
      conexion: f.tecladoConexion as Equipo['teclado']['conexion'],
    },
    equipo: {
      marca: t(f.equipoMarca),
      modelo: t(f.equipoModelo),
      serie: t(f.equipoSerie),
      tipo: f.tipoEquipo as Equipo['equipo']['tipo'],
    },
    codigoInventario: t(f.codigoInventario),
    estado: f.estado as Equipo['estado'],
    ubicacion: t(f.ubicacion),
    observaciones: t(f.observaciones),
    mouse: { marca: t(f.mouseMarca), codigo: t(f.mouseCodigo) },
    monitor: { marca: monitores[0]?.marca ?? '', codigo: monitores[0]?.modelo ?? '' },
    origen,
  };
}

// "Marca" con sugerencias y la indicación de qué escribir cuando no se conoce.
function CampoMarca({
  lista,
  label = 'Marca',
  ...props
}: { lista: keyof typeof MARCAS; label?: string } & Omit<ComponentProps<typeof TextField>, 'label'>) {
  return <TextField label={label} hint={AYUDA_MARCA} autoComplete="off" list={`marcas-${lista}`} {...props} />;
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-slate-200 p-4">
      <legend className="px-1 text-sm font-semibold text-slate-900">{titulo}</legend>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </fieldset>
  );
}

interface EquipoFormProps {
  inicial?: Equipo;
  laboratorios: Laboratorio[];
  laboratorioPorDefecto: string;
  equipos: Equipo[];
  // Quien lo usa se encarga de mostrar el error si falla y de cerrar el formulario si sale bien.
  onGuardar: (input: EquipoInput) => Promise<void>;
  onCancelar: () => void;
}

export function EquipoForm({
  inicial,
  laboratorios,
  laboratorioPorDefecto,
  equipos,
  onGuardar,
  onCancelar,
}: EquipoFormProps) {
  const sugerido = (labId: string) =>
    equipos.filter((e) => e.laboratorioId === labId).reduce((m, e) => Math.max(m, e.numero), 0) + 1;

  const [form, setForm] = useState<FormState>(() =>
    estadoInicial(inicial?.laboratorioId ?? laboratorioPorDefecto, sugerido(laboratorioPorDefecto), inicial),
  );
  const [errores, setErrores] = useState<Errores>({});
  const [erroresLista, setErroresLista] = useState<ErroresLista>({});
  const [enviando, setEnviando] = useState(false);
  const ref = useRef<HTMLFormElement>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  type Simple = Exclude<keyof FormState, 'discos' | 'modulos' | 'tarjetas' | 'monitores'>;
  const texto = (k: Simple) => ({
    value: form[k],
    onChange: (e: ChangeEvent<HTMLInputElement>) => set(k, e.target.value),
    error: errores[k],
  });

  const lista = (k: Simple) => ({
    value: form[k],
    onChange: (e: ChangeEvent<HTMLSelectElement>) => set(k, e.target.value),
    error: errores[k],
  });

  // Edición de un elemento de una lista (disco, módulo...).
  type Listas = Pick<FormState, 'discos' | 'modulos' | 'tarjetas' | 'monitores'>;
  function cambiar<K extends keyof Listas>(k: K, i: number, campo: keyof Listas[K][number], valor: string) {
    setForm((f) => ({
      ...f,
      [k]: (f[k] as Listas[K]).map((x, j) => (j === i ? { ...x, [campo]: valor } : x)),
    }));
  }
  function quitar(k: keyof Listas, i: number) {
    setForm((f) => ({ ...f, [k]: (f[k] as unknown[]).filter((_, j) => j !== i) }) as FormState);
  }
  const campoLista = (k: keyof Listas, i: number, campo: string) => ({
    value: (form[k][i] as unknown as Record<string, string>)[campo],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      cambiar(k, i, campo as never, e.target.value),
    error: erroresLista[`${k}.${i}.${campo}`],
  });

  function cambiarLaboratorio(id: string) {
    setForm((f) => ({
      ...f,
      laboratorioId: id,
      // Solo se re-sugiere el número al crear; al editar se respeta el existente.
      numero: inicial ? f.numero : String(sugerido(id)),
    }));
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    const { err, lista: errLista } = validar(form, equipos, inicial?.id);
    setErrores(err);
    setErroresLista(errLista);
    if (Object.keys(err).length + Object.keys(errLista).length > 0) {
      // Espera al render para que el campo ya tenga aria-invalid y llevarle el foco.
      setTimeout(() => ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    setEnviando(true);
    try {
      await onGuardar(aEquipo(form, inicial?.origen ?? 'Manual'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo={inicial ? `Editar equipo ${inicial.numero}` : 'Nuevo equipo'}
      descripcion="Completa lo que no se haya detectado automáticamente. Los campos con * son obligatorios."
      ancho="xl"
      onCerrar={onCancelar}
      pie={
        <>
          <Button variante="secundario" onClick={onCancelar} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} cargando={enviando}>
            {inicial ? 'Guardar cambios' : 'Registrar equipo'}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} ref={ref} onSubmit={enviar} noValidate className="grid gap-4">
        {Object.entries(MARCAS).map(([clave, marcas]) => (
          <datalist key={clave} id={`marcas-${clave}`}>
            {marcas.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        ))}
        <Seccion titulo="General">
          <SelectField
            label="Laboratorio"
            required
            value={form.laboratorioId}
            onChange={(e) => cambiarLaboratorio(e.target.value)}
            disabled={laboratorios.length < 2}
          >
            {laboratorios.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre}
              </option>
            ))}
          </SelectField>
          <TextField label="N.º de equipo" required type="number" inputMode="numeric" min={1} {...texto('numero')} />
          <SelectField label="Sistema operativo" required {...lista('sistema')}>
            {SISTEMAS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SelectField>
          <TextField label="Código de inventario" placeholder="LAB3-012" hint="La etiqueta de tu institución." {...texto('codigoInventario')} />
          <SelectField label="Estado" {...lista('estado')}>
            {ESTADOS_EQUIPO.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SelectField>
          <TextField label="Ubicación" placeholder="Fila 2, mesa 4" {...texto('ubicacion')} />
          <div className="sm:col-span-2 lg:col-span-3">
            <TextField label="Observaciones" maxLength={500} placeholder="Ej.: la pantalla tiene rayas" {...texto('observaciones')} />
          </div>
        </Seccion>

        <Seccion titulo="Equipo">
          <CampoMarca lista="equipo" placeholder="Dell" {...texto('equipoMarca')} />
          <TextField label="Modelo" placeholder="OptiPlex 790" {...texto('equipoModelo')} />
          <SelectField label="Tipo" {...lista('tipoEquipo')}>
            <option value="">Sin indicar</option>
            {TIPOS_EQUIPO.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </SelectField>
          <TextField label="N.º de serie" hint="Suele estar en la etiqueta del equipo." {...texto('equipoSerie')} />
        </Seccion>

        <Seccion titulo="Procesador y tarjeta madre">
          <TextField label="Procesador" required placeholder="Intel Core i5-2400" {...texto('procesador')} />
          <TextField label="Socket" placeholder="LGA1155" {...texto('socket')} />
          <TextField label="Chipset" placeholder="H61" hint="Si dudas, compáralo con CPU-Z." {...texto('chipset')} />
          <CampoMarca lista="placa" label="Marca de la placa" placeholder="Dell Inc." {...texto('placaMarca')} />
          <TextField label="Modelo de la placa" placeholder="06D7TR" {...texto('placaModelo')} />
        </Seccion>

        <Seccion titulo="Memoria RAM">
          <SelectField
            label="Tipo"
            required
            disabled={form.modulos.length > 0 && tipoDeModulos(form) !== null}
            hint={form.modulos.length > 0 ? 'Sale de los módulos.' : undefined}
            {...lista('tipoRam')}
            value={(form.modulos.length > 0 ? tipoDeModulos(form) : null) ?? form.tipoRam}
          >
            {TIPOS_RAM.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Tamaño actual (GB)"
            required
            type="number"
            inputMode="decimal"
            min={0}
            disabled={form.modulos.length > 0}
            hint={form.modulos.length > 0 ? 'Suma de los módulos.' : undefined}
            {...texto('tamanoGb')}
            value={form.modulos.length > 0 ? String(tamanoDeModulos(form)) : form.tamanoGb}
          />
          <TextField
            label="Capacidad máxima (GB)"
            type="number"
            inputMode="decimal"
            min={0}
            hint="Déjalo vacío si no se conoce."
            {...texto('maxGb')}
          />
          <TextField label="Ranuras totales" required type="number" inputMode="numeric" min={1} {...texto('slotsTotal')} />
          <TextField
            label="Ranuras ocupadas"
            required
            type="number"
            inputMode="numeric"
            min={0}
            disabled={form.modulos.length > 0}
            hint={form.modulos.length > 0 ? 'Cantidad de módulos.' : undefined}
            {...texto('slotsOcupados')}
            value={form.modulos.length > 0 ? String(form.modulos.length) : form.slotsOcupados}
          />
        </Seccion>

        <ListaDispositivos
          titulo="Módulos de RAM"
          elemento="módulo"
          items={form.modulos}
          max={MAX_MODULOS}
          vacio="Opcional: agrega cada módulo para registrar su marca y modelo. Si no, se usan el tamaño y las ranuras de arriba."
          onAgregar={() =>
            setForm((f) => ({
              ...f,
              modulos: [...f.modulos, { marca: '', modelo: '', capacidad: '', tipo: f.tipoRam as TipoRam, mhz: '' }],
            }))
          }
          onQuitar={(i) => quitar('modulos', i)}
        >
          {(_, i) => (
            <>
              <CampoMarca lista="ram" placeholder="Kingston" {...campoLista('modulos', i, 'marca')} />
              <TextField label="Modelo / n.º de parte" placeholder="KVR1333D3N9" {...campoLista('modulos', i, 'modelo')} />
              <TextField label="Tamaño (GB)" required type="number" inputMode="decimal" min={0} {...campoLista('modulos', i, 'capacidad')} />
              <SelectField label="Tipo" {...campoLista('modulos', i, 'tipo')}>
                {TIPOS_RAM.filter((t) => t !== 'Unificada').map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </SelectField>
              <TextField label="Velocidad (MHz)" type="number" inputMode="numeric" min={0} {...campoLista('modulos', i, 'mhz')} />
            </>
          )}
        </ListaDispositivos>

        <ListaDispositivos
          titulo="Almacenamiento"
          elemento="disco"
          items={form.discos}
          max={MAX_DISCOS}
          vacio="Agrega al menos un disco."
          ayuda="Un equipo puede tener varios: por ejemplo un SSD y un HDD, o un M.2 y un HDD."
          onAgregar={() =>
            setForm((f) => ({ ...f, discos: [...f.discos, { tipo: 'HDD', marca: '', modelo: '', capacidad: '' }] }))
          }
          onQuitar={(i) => quitar('discos', i)}
        >
          {(_, i) => (
            <>
              <SelectField label="Tipo" {...campoLista('discos', i, 'tipo')}>
                {TIPOS_DISCO.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </SelectField>
              <CampoMarca lista="disco" placeholder="Kingston" {...campoLista('discos', i, 'marca')} />
              <TextField label="Modelo" placeholder="SA400S37240G" {...campoLista('discos', i, 'modelo')} />
              <TextField label="Capacidad (GB)" required type="number" inputMode="decimal" min={0} {...campoLista('discos', i, 'capacidad')} />
            </>
          )}
        </ListaDispositivos>
        {erroresLista.discos && (
          <p role="alert" className="-mt-2 text-xs font-medium text-rose-600">
            {erroresLista.discos}
          </p>
        )}

        <ListaDispositivos
          titulo="Gráficos"
          elemento="tarjeta"
          items={form.tarjetas}
          max={MAX_TARJETAS}
          vacio="Agrega al menos una tarjeta gráfica (integrada o externa)."
          onAgregar={() =>
            setForm((f) => ({ ...f, tarjetas: [...f.tarjetas, { tipo: 'Externa', marca: '', modelo: '', memoria: '' }] }))
          }
          onQuitar={(i) => quitar('tarjetas', i)}
        >
          {(_, i) => (
            <>
              <SelectField label="Tipo" {...campoLista('tarjetas', i, 'tipo')}>
                <option value="Integrada">Integrada</option>
                <option value="Externa">Externa</option>
              </SelectField>
              <CampoMarca lista="grafico" placeholder="NVIDIA" {...campoLista('tarjetas', i, 'marca')} />
              <TextField label="Modelo" placeholder="GeForce GT 710" {...campoLista('tarjetas', i, 'modelo')} />
              <TextField label="Memoria (MB)" type="number" inputMode="numeric" min={0} {...campoLista('tarjetas', i, 'memoria')} />
            </>
          )}
        </ListaDispositivos>
        {erroresLista.tarjetas && (
          <p role="alert" className="-mt-2 text-xs font-medium text-rose-600">
            {erroresLista.tarjetas}
          </p>
        )}

        <ListaDispositivos
          titulo="Monitores"
          elemento="monitor"
          items={form.monitores}
          max={MAX_MONITORES}
          vacio="Sin monitor registrado."
          onAgregar={() =>
            setForm((f) => ({ ...f, monitores: [...f.monitores, { marca: '', modelo: '', serie: '', pulgadas: '', tipo: '', color: '' }] }))
          }
          onQuitar={(i) => quitar('monitores', i)}
        >
          {(_, i) => (
            <>
              <CampoMarca lista="monitor" placeholder="Dell" {...campoLista('monitores', i, 'marca')} />
              <TextField label="Modelo / código" placeholder="E1912H" {...campoLista('monitores', i, 'modelo')} />
              <TextField label="Serie" {...campoLista('monitores', i, 'serie')} />
              <TextField label="Pulgadas" type="number" inputMode="decimal" min={0} placeholder="19" {...campoLista('monitores', i, 'pulgadas')} />
              <SelectField label="Tipo" {...campoLista('monitores', i, 'tipo')}>
                <option value="">Sin indicar</option>
                {TIPOS_MONITOR.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </SelectField>
              <SelectField label="Color" {...campoLista('monitores', i, 'color')}>
                <option value="">Sin indicar</option>
                {COLORES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectField>
            </>
          )}
        </ListaDispositivos>

        <Seccion titulo="Teclado y mouse">
          <CampoMarca lista="teclado" label="Teclado · marca" {...texto('tecladoMarca')} />
          <TextField label="Teclado · código" {...texto('tecladoCodigo')} />
          <SelectField label="Teclado · idioma" hint="Con ñ = español; sin ñ = inglés." {...lista('tecladoIdioma')}>
            {IDIOMAS_TECLADO.map((i) => (
              <option key={i.valor} value={i.valor}>
                {i.etiqueta}
              </option>
            ))}
          </SelectField>
          <SelectField label="Teclado · conexión" {...lista('tecladoConexion')}>
            <option value="">Sin indicar</option>
            {CONEXIONES_TECLADO.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
          <CampoMarca lista="mouse" label="Mouse · marca" {...texto('mouseMarca')} />
          <TextField label="Mouse · código" {...texto('mouseCodigo')} />
        </Seccion>
      </form>
    </Modal>
  );
}
