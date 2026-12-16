import { ScanSearch } from 'lucide-react';
import { useState } from 'react';
import { ImportarPanel } from '../components/registro/ImportarPanel';
import { ScriptPanel } from '../components/registro/ScriptPanel';
import { TokensPanel } from '../components/registro/TokensPanel';
import { EmptyState } from '../components/ui/EmptyState';
import { SelectField } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { Skeleton } from '../components/ui/Skeleton';
import { useInventario } from '../inventario';
import type { TokenCreado } from '../types';

export default function RegistroAutomatico() {
  const { cargando, laboratorios } = useInventario();
  const [elegido, setElegido] = useState('');
  // El token completo solo se conoce al crearlo; se recuerda mientras se está en la página.
  const [reciente, setReciente] = useState<{ laboratorioId: string; token: string } | null>(null);

  const lab = laboratorios.find((l) => l.id === elegido) ?? laboratorios[0];

  return (
    <>
      <PageHeader
        titulo="Registro automático"
        descripcion="Un script detecta el hardware de cada PC y lo carga en el inventario, sin escribirlo a mano."
      />

      {cargando && laboratorios.length === 0 ? (
        <div className="grid gap-6" aria-hidden="true">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : !lab ? (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <EmptyState
            icono={ScanSearch}
            titulo="Primero necesitas un laboratorio"
            descripcion="El registro automático carga los equipos en un laboratorio. Crea uno en la sección Laboratorios."
          />
        </div>
      ) : (
        <div className="grid gap-6">
          {laboratorios.length > 1 && (
            <div className="max-w-sm">
              <SelectField label="Laboratorio" value={lab.id} onChange={(e) => setElegido(e.target.value)}>
                {laboratorios.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre}
                  </option>
                ))}
              </SelectField>
            </div>
          )}
          {/* key: al cambiar de laboratorio, cada panel empieza limpio. */}
          <TokensPanel
            key={`t-${lab.id}`}
            laboratorioId={lab.id}
            laboratorioNombre={lab.nombre}
            onCreado={(t: TokenCreado) => setReciente({ laboratorioId: lab.id, token: t.token })}
          />
          <ScriptPanel
            key={`s-${lab.id}`}
            tokenReciente={reciente?.laboratorioId === lab.id ? reciente.token : undefined}
          />
          <ImportarPanel key={`i-${lab.id}`} laboratorioId={lab.id} />
        </div>
      )}
    </>
  );
}
