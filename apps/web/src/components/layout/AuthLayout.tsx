import { BellRing, FlaskConical, Monitor, Layers } from 'lucide-react';
import type { ReactNode } from 'react';

const BENEFICIOS = [
  { icono: Layers, texto: 'Todos tus laboratorios en un solo lugar' },
  { icono: Monitor, texto: 'Especificaciones completas de cada equipo' },
  { icono: BellRing, texto: 'Alertas de equipos que necesitan atención' },
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-linear-to-br from-indigo-700 via-indigo-600 to-indigo-800 p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-lg bg-white/15">
            <FlaskConical className="size-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold">LabInventario</span>
        </div>
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
            El inventario de tus laboratorios, claro y siempre al día.
          </h2>
          <ul className="mt-8 grid gap-4">
            {BENEFICIOS.map(({ icono: Icono, texto }) => (
              <li key={texto} className="flex items-center gap-3 text-indigo-50">
                <span className="flex size-9 items-center justify-center rounded-lg bg-white/10">
                  <Icono className="size-5" aria-hidden="true" />
                </span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-indigo-200">Plan gratuito con 1 laboratorio incluido.</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FlaskConical className="size-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold text-slate-900">LabInventario</span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
