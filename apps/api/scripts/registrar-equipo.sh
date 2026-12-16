#!/bin/bash
# LabInventario - registro automatico de equipos (macOS Monterey)
#
# Detecta el hardware de este Mac y lo registra en el inventario del laboratorio.
# Usa solo herramientas que trae macOS (system_profiler, sysctl, diskutil, curl) y es
# compatible con bash 3.2, el que viene con el sistema.
#
# Uso: abre Terminal y ejecuta   bash registrar-equipo.sh
#
# Los tres valores siguientes los completa la pagina "Registro automatico" al descargar el archivo.
SERVIDOR='__SERVIDOR__'
TOKEN='__TOKEN__'
SOLO_ARCHIVO='__SOLO_ARCHIVO__'   # 'si' = no envia nada, solo guarda un archivo .json para importarlo en la web

verde() { printf '\033[32m%s\033[0m\n' "$1"; }
amarillo() { printf '\033[33m%s\033[0m\n' "$1"; }
rojo() { printf '\033[31m%s\033[0m\n' "$1"; }

# Texto seguro para JSON: escapa barras y comillas y quita caracteres de control.
js() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | tr -d '\000-\037'; }
# Solo digitos y punto; si no es un numero, 0.
num() { case "$1" in ''|*[!0-9.]*) printf '0' ;; *) printf '%s' "$1" ;; esac; }
# Valor (texto) de una clave del JSON de system_profiler; sirve con una clave por linea o todas juntas.
clave() { printf '%s\n' "$2" | grep -o "\"$1\" *: *\"[^\"]*\"" | head -1 | sed -e 's/^[^:]*: *"//' -e 's/"$//'; }

echo
echo "=== LabInventario: registro automatico de equipo ==="
echo

case "$TOKEN$SERVIDOR" in
  *__*)
    amarillo "Este archivo no trae el servidor y el token (no se descargo desde la web)."
    amarillo "Se guardara un archivo .json que puedes importar en la pagina Registro automatico."
    SOLO_ARCHIVO='si'
    ;;
esac

if [ "$(uname -s)" != "Darwin" ]; then
  rojo "Este script es para macOS. En Windows usa el de PowerShell."
  exit 1
fi

echo "Leyendo el hardware, un momento..."

HW=$(system_profiler -json SPHardwareDataType 2>/dev/null)
MEM=$(system_profiler -json SPMemoryDataType 2>/dev/null)
GPU=$(system_profiler -json SPDisplaysDataType 2>/dev/null)

MODELO=$(clave machine_model "$HW")
NOMBRE_MAQUINA=$(clave machine_name "$HW")
SERIAL=$(clave serial_number "$HW")
UUID=$(clave platform_UUID "$HW")
CHIP=$(clave chip_type "$HW")
FISICA=$(clave physical_memory "$HW")
PROCESADOR=$(sysctl -n machdep.cpu.brand_string 2>/dev/null)
[ -z "$PROCESADOR" ] && PROCESADOR="$CHIP"
VERSION_SO=$(sw_vers -productVersion 2>/dev/null)
BUILD_SO=$(sw_vers -buildVersion 2>/dev/null)

# Memoria: los Apple Silicon traen la RAM unificada (sin ranuras); los Intel, modulos.
UNIFICADA=false
SLOTS=0
OCUPADOS=0
RAM_GB=0
DETALLE_RAM=""
TIPO_RAM=""
MHZ=0
if [ -n "$CHIP" ]; then
  UNIFICADA=true
  RAM_GB=$(num "$(printf '%s' "$FISICA" | sed 's/[^0-9.].*//')")
else
  MODULOS=$(printf '%s\n' "$MEM" | grep -o '"dimm_size" *: *"[^"]*"' | sed -e 's/^[^:]*: *"//' -e 's/"$//')
  SLOTS=$(printf '%s\n' "$MODULOS" | grep -c .)
  # Solo los modulos con tamano ("8 GB", "4096 MB"); las ranuras vacias dicen "empty".
  TAMANOS=$(printf '%s\n' "$MODULOS" | awk '$2 == "GB" {print $1} $2 == "MB" {print $1/1024}')
  if [ -n "$TAMANOS" ]; then
    OCUPADOS=$(printf '%s\n' "$TAMANOS" | grep -c .)
    RAM_GB=$(printf '%s\n' "$TAMANOS" | awk '{s+=$1} END{print s+0}')
  fi
  # Un elemento por modulo: se parte el JSON en cada "_name" y se leen las claves de cada trozo.
  TROZOS=$(printf '%s' "$MEM" | tr '\n' ' ' | sed 's/"_name"/\
"_name"/g' | grep '"dimm_size"')
  while IFS= read -r TROZO; do
    [ -z "$TROZO" ] && continue
    TAM=$(clave dimm_size "$TROZO")
    case "$TAM" in
      *GB) BYTES_M=$(awk -v v="$(num "${TAM% GB}")" 'BEGIN{printf "%.0f", v*1073741824}') ;;
      *MB) BYTES_M=$(awk -v v="$(num "${TAM% MB}")" 'BEGIN{printf "%.0f", v*1048576}') ;;
      *) continue ;;
    esac
    [ -n "$DETALLE_RAM" ] && DETALLE_RAM="$DETALLE_RAM,"
    DETALLE_RAM="$DETALLE_RAM{\"fabricante\":\"$(js "$(clave dimm_manufacturer "$TROZO")")\",\"parte\":\"$(js "$(clave dimm_part_number "$TROZO")")\",\"capacidadBytes\":$(num "$BYTES_M"),\"mhz\":$(num "$(clave dimm_speed "$TROZO" | sed 's/[^0-9].*//')"),\"tipoTexto\":\"$(js "$(clave dimm_type "$TROZO")")\"}"
  done <<EOF_MODULOS
$TROZOS
EOF_MODULOS
  TIPO_RAM=$(clave dimm_type "$MEM")
  MHZ=$(num "$(clave dimm_speed "$MEM" | sed 's/[^0-9].*//')")
  [ "$RAM_GB" = "0" ] && RAM_GB=$(num "$(printf '%s' "$FISICA" | sed 's/[^0-9.].*//')")
fi

# Graficos
GPU_NOMBRE=$(clave sppci_model "$GPU")
[ -z "$GPU_NOMBRE" ] && GPU_NOMBRE="$CHIP"
GPU_MB=0
VRAM=$(clave spdisplays_vram "$GPU")
[ -z "$VRAM" ] && VRAM=$(clave spdisplays_vram_shared "$GPU")
case "$VRAM" in
  *GB*) GPU_MB=$(awk -v v="$(num "$(printf '%s' "$VRAM" | sed 's/[^0-9.].*//')")" 'BEGIN{print v*1024}') ;;
  *MB*) GPU_MB=$(num "$(printf '%s' "$VRAM" | sed 's/[^0-9.].*//')") ;;
esac

# Discos internos: tamano en bytes y si es de estado solido (un Fusion Drive trae dos).
DISCOS=""
for D in $(diskutil list internal physical 2>/dev/null | awk '/^\/dev\/disk/ {print $1}'); do
  INFO=$(diskutil info "$D" 2>/dev/null)
  BYTES=$(printf '%s\n' "$INFO" | grep -m1 -E '^ *(Disk|Total) Size:' | sed -n 's/.*(\([0-9]*\) Bytes).*/\1/p')
  [ -z "$BYTES" ] && continue
  NOMBRE_DISCO=$(printf '%s\n' "$INFO" | grep -m1 'Media Name:' | sed 's/^[^:]*: *//')
  if printf '%s\n' "$INFO" | grep -q 'Solid State: *Yes'; then TIPO_DISCO=SSD; else TIPO_DISCO=HDD; fi
  [ -n "$DISCOS" ] && DISCOS="$DISCOS,"
  DISCOS="$DISCOS{\"modelo\":\"$(js "$NOMBRE_DISCO")\",\"tamanoBytes\":$BYTES,\"tipo\":\"$TIPO_DISCO\"}"
done

# Monitor: solo en los todo en uno, donde la pantalla es parte del equipo.
MON_FAB=""
MON_MODELO=""
case "$NOMBRE_MAQUINA" in
  iMac*|MacBook*) MON_FAB="Apple"; MON_MODELO="$NOMBRE_MAQUINA" ;;
esac

# Numero del equipo
NUMERO=""
printf 'Numero de este equipo en el laboratorio (el de la etiqueta; Enter = automatico): '
read -r RESPUESTA
case "$RESPUESTA" in
  '') ;;
  *[!0-9]*) amarillo "No es un numero valido; se asignara automaticamente." ;;
  *) if [ "${#RESPUESTA}" -le 4 ] && [ "$RESPUESTA" -ge 1 ]; then NUMERO=$((10#$RESPUESTA)); fi ;;
esac

# Reporte en JSON
CAMPO_NUMERO=""
[ -n "$NUMERO" ] && CAMPO_NUMERO="\"numero\":$NUMERO,"
REPORTE="{\"plataforma\":\"macos\",$CAMPO_NUMERO"
REPORTE="$REPORTE\"huella\":{\"uuid\":\"$(js "$UUID")\",\"serialEquipo\":\"$(js "$SERIAL")\",\"nombreEquipo\":\"$(js "$(scutil --get ComputerName 2>/dev/null)")\"},"
REPORTE="$REPORTE\"procesador\":\"$(js "$PROCESADOR")\","
REPORTE="$REPORTE\"placa\":{\"marca\":\"Apple\",\"modelo\":\"$(js "$MODELO")\"},"
REPORTE="$REPORTE\"ram\":{\"tamanoGb\":$(num "$RAM_GB"),\"modulos\":$OCUPADOS,\"slotsTotal\":$SLOTS,\"tipoTexto\":\"$(js "$TIPO_RAM")\",\"mhz\":$MHZ,\"unificada\":$UNIFICADA,\"detalle\":[$DETALLE_RAM]},"
REPORTE="$REPORTE\"graficos\":[{\"nombre\":\"$(js "$GPU_NOMBRE")\",\"memoriaMb\":$(num "$GPU_MB")}],"
REPORTE="$REPORTE\"discos\":[$DISCOS],"
REPORTE="$REPORTE\"so\":{\"nombre\":\"macOS\",\"version\":\"$(js "$VERSION_SO")\",\"build\":\"$(js "$BUILD_SO")\"},"
EQ_NOMBRE=$(clave machine_name "$HW")
EQ_MODELO=$(clave machine_model "$HW")
EQ_SERIE=$(clave serial_number "$HW")
case "$EQ_NOMBRE" in
  *MacBook*) EQ_TIPO="Laptop" ;;
  *iMac*) EQ_TIPO="Todo en uno" ;;
  *) EQ_TIPO="Escritorio" ;;
esac
REPORTE="$REPORTE\"equipo\":{\"fabricante\":\"Apple\",\"modelo\":\"$(js "$EQ_NOMBRE ($EQ_MODELO)")\",\"serie\":\"$(js "$EQ_SERIE")\",\"tipoTexto\":\"$EQ_TIPO\"},"
REPORTE="$REPORTE\"monitor\":{\"fabricante\":\"$(js "$MON_FAB")\",\"modelo\":\"$(js "$MON_MODELO")\"}}"

echo
verde "Detectado:"
echo "  Procesador:   $PROCESADOR"
echo "  Modelo:       $MODELO"
if [ "$UNIFICADA" = "true" ]; then
  echo "  RAM:          $RAM_GB GB (unificada)"
else
  echo "  RAM:          $RAM_GB GB en $OCUPADOS de $SLOTS ranuras ($TIPO_RAM $MHZ MHz)"
fi
if [ -n "$DETALLE_RAM" ]; then
  printf '%s' "$DETALLE_RAM" | grep -o '"fabricante":"[^"]*","parte":"[^"]*"' | sed -e 's/"fabricante":"/  Modulo RAM:   /' -e 's/","parte":"/ /' -e 's/"$//'
fi
echo "  Graficos:     $GPU_NOMBRE"
echo "  Discos:       $(printf '%s' "$DISCOS" | grep -o '"tamanoBytes":[0-9]*,"tipo":"[A-Z]*"' | sed 's/"tamanoBytes"://; s/,"tipo":"/ bytes /; s/"//' | tr '\n' ';')"
echo "  Sistema:      macOS $VERSION_SO"
echo "  (Teclado, mouse y chipset no se pueden leer: completalos a mano en la web.)"
echo

guardar_archivo() {
  local carpeta="$HOME/Desktop"
  [ -d "$carpeta" ] && [ -w "$carpeta" ] || carpeta="$HOME"
  RUTA="$carpeta/inventario-$(hostname -s).json"
  printf '{"equipos":[%s]}' "$REPORTE" > "$RUTA"
}

if [ "$SOLO_ARCHIVO" = "si" ]; then
  guardar_archivo
  verde "Listo. Se guardo este archivo:"
  echo "  $RUTA"
  echo 'Reune los archivos de todos los equipos e importalos en la pagina "Registro automatico".'
  exit 0
fi

echo "Enviando al servidor (si estaba dormido puede tardar hasta un minuto)..."
CUERPO_TMP=$(mktemp "${TMPDIR:-/tmp}/labinventario.XXXXXX")
printf '%s' "$REPORTE" > "$CUERPO_TMP"
RESPUESTA_HTTP=$(curl -sS --max-time 90 -w '\n%{http_code}' -X POST \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  --data-binary @"$CUERPO_TMP" "${SERVIDOR%/}/agente/equipos" 2>&1)
ESTADO_CURL=$?
rm -f "$CUERPO_TMP"

if [ $ESTADO_CURL -ne 0 ]; then
  guardar_archivo
  echo
  amarillo "No se pudo conectar con el servidor."
  echo "  Detalle: ${RESPUESTA_HTTP%$'\n'*}"
  echo "Para no perder la lectura se guardo un archivo; importalo desde la web (Registro automatico):"
  echo "  $RUTA"
  exit 2
fi

CODIGO=${RESPUESTA_HTTP##*$'\n'}
CUERPO=${RESPUESTA_HTTP%$'\n'*}

if [ "$CODIGO" = "200" ]; then
  ACCION=$(printf '%s' "$CUERPO" | sed -n 's/.*"accion":"\([a-z]*\)".*/\1/p')
  NUM=$(printf '%s' "$CUERPO" | sed -n 's/.*"numero":\([0-9]*\).*/\1/p')
  if [ "$ACCION" = "actualizado" ]; then VERBO=actualizado; else VERBO=registrado; fi
  verde "LISTO: equipo $NUM $VERBO en el inventario."
  AVISOS=$(printf '%s' "$CUERPO" | sed -n 's/.*"advertencias":\[\(.*\)\].*/\1/p')
  if [ -n "$AVISOS" ]; then
    echo
    amarillo "Revisa estos puntos en la web:"
    printf '%s' "$AVISOS" | sed -e 's/","/\
/g' -e 's/^"//' -e 's/"$//' | sed 's/^/  - /'
  fi
  exit 0
fi

echo
if [ "$CODIGO" = "401" ]; then
  rojo "El token no es valido o fue revocado. Genera uno nuevo en la web y descarga el script otra vez."
else
  MENSAJE=$(printf '%s' "$CUERPO" | sed -n 's/.*"message":"\([^"]*\)".*/\1/p')
  [ -z "$MENSAJE" ] && MENSAJE="$CUERPO"
  rojo "El servidor rechazo el registro ($CODIGO): $MENSAJE"
fi
exit 1
