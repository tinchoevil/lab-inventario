import { Apple, Download, MonitorSmartphone, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { api, BASE } from '../../api';
import { guardarBlob } from '../../lib/descarga';
import { mensajeError } from '../../lib/errores';
import { prepararScript, TOKEN_VALIDO, urlServidor } from '../../lib/scripts';
import type { Plataforma } from '../../types';
import { Button } from '../ui/Button';
import { TextField } from '../ui/Field';
import { useToast } from '../ui/Toast';
import { Seccion } from './Seccion';

type Modo = 'directo' | 'archivo';

const PLATAFORMAS: { valor: Plataforma; texto: string; Icono: typeof Apple }[] = [
  { valor: 'windows', texto: 'Windows 7 / 8 / 10 / 11', Icono: MonitorSmartphone },
  { valor: 'macos', texto: 'macOS Monterey', Icono: Apple },
];

function Opcion({
  activa,
  onClick,
  titulo,
  detalle,
  children,
}: {
  activa: boolean;
  onClick: () => void;
  titulo: string;
  detalle?: string;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activa}
      onClick={onClick}
      className={`flex flex-1 items-start gap-2.5 rounded-lg border p-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
        activa ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500' : 'border-slate-300 bg-white hover:bg-slate-50'
      }`}
    >
      {children}
      <span>
        <span className="block font-medium text-slate-900">{titulo}</span>
        {detalle && <span className="mt-0.5 block text-xs text-slate-500">{detalle}</span>}
      </span>
    </button>
  );
}

interface ScriptPanelProps {
  /** Token recién creado en esta página, si lo hay. */
  tokenReciente?: string;
}

export function ScriptPanel({ tokenReciente }: ScriptPanelProps) {
  const { avisar } = useToast();
  const [plataforma, setPlataforma] = useState<Plataforma>('windows');
  const [modo, setModo] = useState<Modo>('directo');
  const [tokenManual, setTokenManual] = useState('');
  const [errorToken, setErrorToken] = useState('');
  const [descargando, setDescargando] = useState(false);

  const token = (tokenManual.trim() || tokenReciente) ?? '';

  async function descargar() {
    if (modo === 'directo' && !TOKEN_VALIDO.test(token)) {
      setErrorToken(
        token
          ? 'Ese token no tiene el formato correcto (empieza con lab_).'
          : 'Crea un token en el paso 1 o pega aquí uno que ya tengas.',
      );
      return;
    }
    setDescargando(true);
    try {
      const plantilla = await api.registro.script(plataforma);
      const listo = prepararScript(plantilla, plataforma, {
        servidor: urlServidor(BASE),
        token,
        soloArchivo: modo === 'archivo',
      });
      guardarBlob(new Blob([listo.contenido], { type: listo.tipo }), listo.nombre);
      avisar(`Descargado ${listo.nombre}.`);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setDescargando(false);
    }
  }

  return (
    <Seccion
      titulo="2. Descarga el script"
      descripcion="Detecta procesador, placa, RAM, gráficos, discos, sistema y monitor. Lo que no pueda leer lo completas a mano."
    >
      <div className="grid gap-5">
        <div role="radiogroup" aria-label="Sistema operativo del equipo" className="flex flex-col gap-2 sm:flex-row">
          {PLATAFORMAS.map(({ valor, texto, Icono }) => (
            <Opcion key={valor} activa={plataforma === valor} onClick={() => setPlataforma(valor)} titulo={texto}>
              <Icono className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
            </Opcion>
          ))}
        </div>

        <div role="radiogroup" aria-label="Cómo se entregan los datos" className="flex flex-col gap-2 sm:flex-row">
          <Opcion
            activa={modo === 'directo'}
            onClick={() => setModo('directo')}
            titulo="Enviar directo"
            detalle="Para equipos con internet. El script manda los datos y el equipo aparece solo."
          />
          <Opcion
            activa={modo === 'archivo'}
            onClick={() => setModo('archivo')}
            titulo="Guardar un archivo"
            detalle="Sin internet, o Windows 7. Guarda un .json en el escritorio que importas en el paso 3."
          />
        </div>

        {modo === 'directo' && (
          <TextField
            label="Token del laboratorio"
            placeholder="lab_…"
            autoComplete="off"
            spellCheck={false}
            value={tokenManual || tokenReciente || ''}
            error={errorToken}
            hint={
              tokenReciente && !tokenManual
                ? 'Se usa el token que acabas de crear.'
                : 'Pega un token del paso 1 (el completo, que solo se ve al crearlo).'
            }
            onChange={(e) => {
              setTokenManual(e.target.value);
              setErrorToken('');
            }}
          />
        )}

        <div>
          <Button
            icono={<Download className="size-4" aria-hidden="true" />}
            cargando={descargando}
            onClick={descargar}
          >
            Descargar para {plataforma === 'windows' ? 'Windows' : 'macOS'}
          </Button>
        </div>

        <ol className="grid gap-2 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
          {plataforma === 'windows' ? (
            <>
              <li>1. Copia el archivo <code className="rounded bg-white px-1">.bat</code> a un USB o carpeta compartida.</li>
              <li>2. En cada PC, haz doble clic, escribe el número de su etiqueta y espera el mensaje <strong>LISTO</strong>.</li>
              <li>3. Si Windows muestra un aviso de seguridad, elige «Más información» y «Ejecutar de todas formas».</li>
              <li>
                4. En <strong>Windows 7</strong> el envío directo suele fallar (no soporta el cifrado actual): el script
                guarda solo el archivo <code className="rounded bg-white px-1">.json</code> en el escritorio.
              </li>
            </>
          ) : (
            <>
              <li>1. Copia el archivo a cada Mac.</li>
              <li>
                2. Abre <strong>Terminal</strong> y ejecuta:{' '}
                <code className="rounded bg-white px-1">bash ~/Downloads/registrar-equipo.sh</code>
              </li>
              <li>3. Escribe el número de la etiqueta y espera el mensaje <strong>LISTO</strong>.</li>
            </>
          )}
        </ol>

        {modo === 'directo' && (
          <p className="flex items-start gap-2 text-xs text-amber-800">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            El archivo descargado incluye el token del laboratorio: no lo compartas fuera de tu institución y revoca el
            token cuando termines.
          </p>
        )}
        <p className="text-xs text-slate-500">
          Si indicas el número de un equipo que ya existe, ese equipo se actualiza con lo detectado (lo que el script
          no puede leer, como teclado y mouse, se conserva).
        </p>
      </div>
    </Seccion>
  );
}
