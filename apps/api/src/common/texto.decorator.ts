import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

// Texto recortado (sin espacios al inicio ni al final) con longitud acotada.
export function Texto(max: number, min = 0) {
  const validadores = [IsString(), MaxLength(max)];
  if (min > 0) validadores.push(MinLength(min));
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? value.trim() : value,
    ),
    ...validadores,
  );
}

export function esViolacionUnica(e: unknown): boolean {
  // libSQL / SQLite informa "UNIQUE constraint failed"; a veces dentro de `cause`.
  const texto = `${String(e)} ${String((e as { cause?: unknown })?.cause ?? '')}`;
  return texto.includes('UNIQUE');
}
