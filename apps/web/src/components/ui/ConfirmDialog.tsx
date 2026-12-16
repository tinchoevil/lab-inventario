import type { ReactNode } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  titulo: string;
  mensaje: ReactNode;
  textoConfirmar: string;
  onConfirmar: () => void;
  onCancelar: () => void;
  cargando?: boolean;
}

export function ConfirmDialog({
  titulo,
  mensaje,
  textoConfirmar,
  onConfirmar,
  onCancelar,
  cargando = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      titulo={titulo}
      ancho="md"
      onCerrar={cargando ? () => undefined : onCancelar}
      pie={
        <>
          <Button variante="secundario" onClick={onCancelar} disabled={cargando}>
            Cancelar
          </Button>
          <Button variante="peligro" onClick={onConfirmar} cargando={cargando}>
            {textoConfirmar}
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-600">{mensaje}</p>
    </Modal>
  );
}
