import { ApiError } from '../api';

export function mensajeError(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Ocurrió un error inesperado.';
}
