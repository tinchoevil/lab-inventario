import { fmtCapacidad, unir } from '../../lib/formato';
import { motivosAtencion } from '../../lib/diagnostico';
import type { FormatoExport } from '../../api';
import type { Equipo, Laboratorio, Periferico } from '../../types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ExportarMenu } from '../ui/ExportarMenu';
import { Modal } from '../ui/Modal';
import type { ReactNode } from 'react';

interface EquipoDetalleProps {
  equipo: Equipo;
  laboratorio?: Laboratorio;
  puedeEditar: boolean;
  onEditar: () => void;
  onCerrar: () => void;
  onExportar: (formato: FormatoExport) => Promise<void>;
}

const vacio = '—';

function periferico(p: Periferico): string {
  return [p.marca, p.codigo].filter(Boolean).join(' · ') || vacio;
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {titulo}
      </h3>
      <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">{children}</dl>
    </section>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4 px-3 py-2 text-sm">
      <dt className="text-slate-500">{etiqueta}</dt>
      <dd className="text-right font-medium text-slate-900">{valor || vacio}</dd>
    </div>
  );
}

export function EquipoDetalle({
  equipo: e,
  laboratorio,
  puedeEditar,
  onEditar,
  onCerrar,
  onExportar,
}: EquipoDetalleProps) {
  const motivos = motivosAtencion(e);
  return (
    <Modal
      titulo={`Equipo ${e.numero}`}
      descripcion={`${laboratorio?.nombre ?? 'Laboratorio'} · Registro ${e.origen.toLowerCase()}`}
      onCerrar={onCerrar}
      pie={
        <>
          <ExportarMenu objeto={`equipo ${e.numero}`} onExportar={onExportar} arriba />
          <Button variante="secundario" onClick={onCerrar}>
            Cerrar
          </Button>
          {puedeEditar && <Button onClick={onEditar}>Editar equipo</Button>}
        </>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        {motivos.length === 0 ? (
          <Badge tono="exito">Sin alertas</Badge>
        ) : (
          motivos.map((m) => (
            <Badge key={m} tono="aviso">
              {m}
            </Badge>
          ))
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Grupo titulo="Equipo y gestión">
          <Fila etiqueta="Equipo" valor={unir(e.equipo.marca, e.equipo.modelo) || vacio} />
          <Fila etiqueta="Tipo" valor={e.equipo.tipo || vacio} />
          <Fila etiqueta="N.º de serie" valor={e.equipo.serie || vacio} />
          <Fila etiqueta="Código de inventario" valor={e.codigoInventario || vacio} />
          <Fila etiqueta="Estado" valor={e.estado} />
          <Fila etiqueta="Ubicación" valor={e.ubicacion || vacio} />
          <Fila etiqueta="Observaciones" valor={e.observaciones || vacio} />
        </Grupo>
        <Grupo titulo="Procesador y placa">
          <Fila etiqueta="Procesador" valor={e.procesador} />
          <Fila etiqueta="Socket" valor={e.placa.socket} />
          <Fila etiqueta="Marca" valor={e.placa.marca} />
          <Fila etiqueta="Modelo" valor={e.placa.modelo} />
          <Fila etiqueta="Chipset" valor={e.placa.chipset} />
        </Grupo>
        <Grupo titulo="Memoria RAM">
          <Fila etiqueta="Tipo" valor={e.ram.tipo} />
          <Fila etiqueta="Tamaño actual" valor={`${e.ram.tamanoGb} GB`} />
          <Fila etiqueta="Ranuras totales" valor={String(e.ram.slotsTotal)} />
          <Fila etiqueta="Ranuras ocupadas" valor={String(e.ram.slotsOcupados)} />
          <Fila etiqueta="Ranuras libres" valor={String(e.ram.slotsTotal - e.ram.slotsOcupados)} />
          <Fila etiqueta="Capacidad máxima" valor={e.ram.maxGb > 0 ? `${e.ram.maxGb} GB` : vacio} />
        </Grupo>
        {e.modulosRam.length > 0 && (
          <Grupo titulo={`Módulos de RAM (${e.modulosRam.length})`}>
            {e.modulosRam.map((m, i) => (
              <Fila
                key={i}
                etiqueta={`Módulo ${i + 1}`}
                valor={unir(`${m.capacidadGb} GB`, m.tipo !== 'Desconocida' && m.tipo, m.mhz > 0 && `${m.mhz} MHz`, m.marca, m.modelo)}
              />
            ))}
          </Grupo>
        )}
        <Grupo titulo={`Gráficos (${Math.max(1, e.tarjetasGraficas.length)})`}>
          {e.tarjetasGraficas.length === 0 ? (
            <Fila etiqueta="Gráficos" valor={e.graficos.tipo} />
          ) : (
            e.tarjetasGraficas.map((t, i) => (
              <Fila
                key={i}
                etiqueta={`Tarjeta ${i + 1}`}
                valor={unir(t.tipo, t.marca, t.modelo, t.memoriaMb > 0 && `${t.memoriaMb} MB`)}
              />
            ))
          )}
        </Grupo>
        <Grupo titulo={`Almacenamiento (${e.discos.length})`}>
          {e.discos.length === 0 ? (
            <Fila etiqueta="Discos" valor="Sin discos registrados" />
          ) : (
            e.discos.map((d, i) => (
              <Fila
                key={i}
                etiqueta={`Disco ${i + 1}`}
                valor={unir(d.tipo, d.marca, d.modelo, fmtCapacidad(d.capacidadGb))}
              />
            ))
          )}
          <Fila etiqueta="Total HDD" valor={e.almacenamiento.hddGb > 0 ? fmtCapacidad(e.almacenamiento.hddGb) : vacio} />
          <Fila etiqueta="Total SSD / M.2" valor={e.almacenamiento.ssdGb > 0 ? fmtCapacidad(e.almacenamiento.ssdGb) : vacio} />
        </Grupo>
        <Grupo titulo="Sistema y periféricos">
          <Fila etiqueta="Sistema operativo" valor={e.sistemaOperativo} />
          <Fila etiqueta="Teclado" valor={unir(periferico(e.teclado) === vacio ? '' : periferico(e.teclado), e.teclado.idioma, e.teclado.conexion) || vacio} />
          <Fila etiqueta="Mouse" valor={periferico(e.mouse)} />
          {e.monitores.length === 0 ? (
            <Fila etiqueta="Monitor" valor={periferico(e.monitor)} />
          ) : (
            e.monitores.map((m, i) => (
              <Fila
                key={i}
                etiqueta={e.monitores.length > 1 ? `Monitor ${i + 1}` : 'Monitor'}
                valor={unir(m.marca, m.modelo, m.pulgadas ? `${m.pulgadas}"` : '', m.tipo, m.color, m.serie && `S/N ${m.serie}`)}
              />
            ))
          )}
        </Grupo>
      </div>
    </Modal>
  );
}
