import type { Plataforma } from '../types';

export interface OpcionesScript {
  /** Dirección de la API a la que el script enviará los datos. */
  servidor: string;
  token: string;
  /** Sin enviar nada: el script solo guarda un archivo .json para importarlo aquí. */
  soloArchivo: boolean;
}

export interface ScriptListo {
  nombre: string;
  contenido: string;
  tipo: string;
}

// Tras la línea "#<PS>" va el script de PowerShell. El .bat lo lee de sí mismo y lo ejecuta,
// porque Windows no deja abrir un .ps1 con doble clic. El marcador se arma con "+" para que
// no aparezca escrito dos veces y IndexOf encuentre solo el de la línea de separación.
const CABECERA_BAT = [
  '@echo off',
  'title LabInventario - Registrar equipo',
  `powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText('%~f0'); $m='#'+'<PS>'; $i=$t.IndexOf($m); Invoke-Expression $t.Substring($i)"`,
  'echo.',
  'pause',
  'exit /b',
  '#<PS>',
];

/** Dirección absoluta de la API, sin barra final. */
export function urlServidor(base: string): string {
  return new URL(base || '/', window.location.href).toString().replace(/\/+$/, '');
}

export function prepararScript(
  plantilla: string,
  plataforma: Plataforma,
  { servidor, token, soloArchivo }: OpcionesScript,
): ScriptListo {
  // Con funciones, para que un "$" en el valor no se interprete como patrón de reemplazo.
  const texto = plantilla
    .replace('__SERVIDOR__', () => servidor)
    .replace('__TOKEN__', () => (soloArchivo ? '' : token))
    .replace('__SOLO_ARCHIVO__', () => (soloArchivo ? 'si' : 'no'));
  const sufijo = soloArchivo ? '-solo-archivo' : '';

  if (plataforma === 'macos') {
    return {
      nombre: `registrar-equipo${sufijo}.sh`,
      contenido: texto.replace(/\r\n/g, '\n'),
      tipo: 'text/x-shellscript;charset=utf-8',
    };
  }
  // cmd.exe necesita saltos de línea CRLF.
  const completo = [...CABECERA_BAT, ...texto.replace(/\r\n/g, '\n').split('\n')].join('\r\n');
  return {
    nombre: `registrar-equipo${sufijo}.bat`,
    contenido: completo,
    tipo: 'application/x-bat;charset=utf-8',
  };
}

export const TOKEN_VALIDO = /^lab_[A-Za-z0-9_-]{20,80}$/;
