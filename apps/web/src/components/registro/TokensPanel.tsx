import { Check, Copy, KeyRound, Plus, ShieldOff } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { useInventario } from '../../inventario';
import { fmtFecha } from '../../lib/formato';
import { mensajeError } from '../../lib/errores';
import type { TokenCreado, TokenLab } from '../../types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { TextField } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { useToast } from '../ui/Toast';
import { Seccion } from './Seccion';

interface TokensPanelProps {
  laboratorioId: string;
  laboratorioNombre: string;
  /** Avisa del token recién creado para que el script pueda usarlo sin pegarlo a mano. */
  onCreado: (token: TokenCreado) => void;
}

export function TokensPanel({ laboratorioId, laboratorioNombre, onCreado }: TokensPanelProps) {
  const { llamar } = useInventario();
  const { avisar } = useToast();
  const [tokens, setTokens] = useState<TokenLab[] | null>(null);
  const [error, setError] = useState('');
  const [creando, setCreando] = useState(false);
  const [nombre, setNombre] = useState('');
  const [errorNombre, setErrorNombre] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [nuevo, setNuevo] = useState<TokenCreado | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [porRevocar, setPorRevocar] = useState<TokenLab | null>(null);

  const cargar = useCallback(async () => {
    setError('');
    setTokens(null);
    try {
      setTokens(await llamar((t) => api.registro.tokens.listar(t, laboratorioId)));
    } catch (e) {
      setError(mensajeError(e));
    }
  }, [llamar, laboratorioId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    const limpio = nombre.trim();
    if (!limpio) {
      setErrorNombre('Escribe un nombre para reconocer el token.');
      return;
    }
    setEnviando(true);
    try {
      const creado = await llamar((t) => api.registro.tokens.crear(t, laboratorioId, limpio));
      setTokens((prev) => [{ ...creado }, ...(prev ?? [])]);
      setCreando(false);
      setNombre('');
      setNuevo(creado);
      setCopiado(false);
      onCreado(creado);
    } catch (err) {
      setErrorNombre(mensajeError(err));
    } finally {
      setEnviando(false);
    }
  }

  async function revocar() {
    if (!porRevocar) return;
    setEnviando(true);
    try {
      await llamar((t) => api.registro.tokens.revocar(t, laboratorioId, porRevocar.id));
      setTokens((prev) => prev?.map((x) => (x.id === porRevocar.id ? { ...x, revocado: true } : x)) ?? null);
      avisar(`Token "${porRevocar.nombre}" revocado.`);
      setPorRevocar(null);
    } catch (err) {
      avisar(mensajeError(err), 'error');
    } finally {
      setEnviando(false);
    }
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      avisar('No se pudo copiar; selecciónalo y cópialo a mano.', 'error');
    }
  }

  const activos = tokens?.filter((t) => !t.revocado).length ?? 0;

  return (
    <Seccion
      titulo="1. Tokens del laboratorio"
      descripcion="Un token es la llave que usan los scripts para registrar equipos en este laboratorio. Puedes revocarlo cuando quieras."
      accion={
        <Button icono={<Plus className="size-4" aria-hidden="true" />} onClick={() => setCreando(true)}>
          Nuevo token
        </Button>
      }
    >
      {error ? (
        <div role="alert" className="flex items-center justify-between gap-3 text-sm text-rose-700">
          <p>{error}</p>
          <Button variante="secundario" onClick={cargar}>
            Reintentar
          </Button>
        </div>
      ) : tokens === null ? (
        <div className="grid gap-2" aria-hidden="true">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : tokens.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <KeyRound className="size-4" aria-hidden="true" />
          Aún no hay tokens en {laboratorioNombre}. Crea uno para descargar el script con envío directo.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100">
            {tokens.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
                    {t.nombre}
                    {t.revocado ? <Badge tono="peligro">Revocado</Badge> : <Badge tono="exito">Activo</Badge>}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    <code className="rounded bg-slate-100 px-1 py-0.5">{t.prefijo}…</code> · creado{' '}
                    {fmtFecha(t.creadoEn)} ·{' '}
                    {t.ultimoUso ? `último uso ${fmtFecha(t.ultimoUso)}` : 'sin usar todavía'}
                  </p>
                </div>
                {!t.revocado && (
                  <Button
                    variante="secundario"
                    icono={<ShieldOff className="size-4" aria-hidden="true" />}
                    aria-label={`Revocar token ${t.nombre}`}
                    onClick={() => setPorRevocar(t)}
                  >
                    Revocar
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate-500">{activos} de 10 tokens activos.</p>
        </>
      )}

      {creando && (
        <Modal
          titulo="Nuevo token"
          descripcion={`Para registrar equipos en ${laboratorioNombre}.`}
          ancho="md"
          onCerrar={() => (enviando ? undefined : setCreando(false))}
          pie={
            <>
              <Button variante="secundario" onClick={() => setCreando(false)} disabled={enviando}>
                Cancelar
              </Button>
              <Button type="submit" form="form-token" cargando={enviando}>
                Crear token
              </Button>
            </>
          }
        >
          <form id="form-token" onSubmit={crear} noValidate>
            <TextField
              label="Nombre"
              required
              autoFocus
              maxLength={60}
              placeholder="Ej.: PCs del aula, USB del técnico"
              hint="Solo para que tú lo reconozcas en la lista."
              value={nombre}
              error={errorNombre}
              onChange={(e) => {
                setNombre(e.target.value);
                setErrorNombre('');
              }}
            />
          </form>
        </Modal>
      )}

      {nuevo && (
        <Modal
          titulo="Token creado"
          ancho="lg"
          onCerrar={() => setNuevo(null)}
          pie={<Button onClick={() => setNuevo(null)}>Listo, ya lo guardé</Button>}
        >
          <p className="text-sm text-slate-700">
            Cópialo ahora: <strong>al salir de esta página no se puede volver a ver</strong> (el servidor solo guarda
            una huella). Si lo pierdes, crea otro y revoca este.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <code
              className="min-w-0 flex-1 select-all break-all rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-900"
              aria-label="Token"
            >
              {nuevo.token}
            </code>
            <Button
              variante="secundario"
              icono={copiado ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              onClick={() => copiar(nuevo.token)}
            >
              {copiado ? 'Copiado' : 'Copiar'}
            </Button>
          </div>
          <p className="mt-3 text-sm text-slate-500">
            Mientras sigas en esta página, el paso 2 descarga el script con este token ya puesto.
          </p>
        </Modal>
      )}

      {porRevocar && (
        <ConfirmDialog
          titulo="Revocar token"
          mensaje={
            <>
              Los scripts que usen <strong>{porRevocar.nombre}</strong> dejarán de funcionar de inmediato. Los equipos
              ya registrados no se borran.
            </>
          }
          textoConfirmar="Revocar"
          onConfirmar={revocar}
          onCancelar={() => setPorRevocar(null)}
          cargando={enviando}
        />
      )}
    </Seccion>
  );
}
