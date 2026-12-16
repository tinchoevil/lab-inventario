# LabInventario - registro automatico de equipos (Windows 7, 8, 10 y 11)
#
# Detecta el hardware de este equipo y lo registra en el inventario del laboratorio.
# Escrito para PowerShell 2.0 (el que trae Windows 7): no usa ConvertTo-Json,
# Invoke-RestMethod ni Get-CimInstance.
#
# Los tres valores siguientes los completa la pagina "Registro automatico" al descargar el archivo.
$Servidor    = '__SERVIDOR__'
$Token       = '__TOKEN__'
$SoloArchivo = '__SOLO_ARCHIVO__'   # 'si' = no envia nada, solo guarda un archivo .json para importarlo en la web

$ErrorActionPreference = 'Stop'

function Escribir($texto, $color) {
    if ($color) { Write-Host $texto -ForegroundColor $color } else { Write-Host $texto }
}

function Texto($valor, $max) {
    if ($valor -eq $null) { return '' }
    $t = ([string]$valor).Trim()
    $t = [regex]::Replace($t, '\s+', ' ')
    if ($max -and $t.Length -gt $max) { $t = $t.Substring(0, $max) }
    return $t
}

# Consulta WMI sin que un fallo detenga el script: lo que no se pueda leer queda vacio.
function Wmi($clase, $espacio) {
    try {
        if ($espacio) { return @(Get-WmiObject -Class $clase -Namespace $espacio -ErrorAction Stop) }
        return @(Get-WmiObject -Class $clase -ErrorAction Stop)
    } catch {
        return @()
    }
}

# Un resultado unico llega aqui como objeto suelto, no como arreglo (PowerShell 2.0 no le da .Count).
function Primero($lista) {
    $lista = @($lista)
    if ($lista.Count -gt 0) { return $lista[0] }
    return $null
}

# El monitor informa su fabricante y modelo como arreglos de codigos de caracter.
function DeCodigos($arreglo) {
    if ($arreglo -eq $null) { return '' }
    $s = ''
    foreach ($c in $arreglo) { if ($c -ne 0) { $s += [string][char][int]$c } }
    return $s.Trim()
}

# JSON escrito a mano. JavaScriptSerializer falla ("referencia circular ... PSParameterizedProperty")
# cuando recibe objetos envueltos por PowerShell, como el ArrayList creado con New-Object.
function JsonTexto($texto) {
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.Append('"')
    foreach ($ch in $texto.ToCharArray()) {
        $c = [int]$ch
        if ($c -eq 34) { [void]$sb.Append('\"') }
        elseif ($c -eq 92) { [void]$sb.Append('\\') }
        elseif ($c -lt 32 -or $c -gt 126) { [void]$sb.Append('\u' + $c.ToString('x4')) }
        else { [void]$sb.Append([string][char]$c) }
    }
    [void]$sb.Append('"')
    return $sb.ToString()
}

function ToJson($v) {
    if ($v -is [PSObject]) { $v = $v.PSObject.BaseObject }
    if ($null -eq $v) { return 'null' }
    if ($v -is [string]) { return (JsonTexto $v) }
    if ($v -is [bool]) { if ($v) { return 'true' } else { return 'false' } }
    if (($v -is [int]) -or ($v -is [long]) -or ($v -is [double]) -or ($v -is [decimal])) {
        return [string]::Format([Globalization.CultureInfo]::InvariantCulture, '{0}', $v)
    }
    $partes = New-Object System.Collections.ArrayList
    if ($v -is [System.Collections.IDictionary]) {
        foreach ($k in @($v.Keys)) {
            [void]$partes.Add((JsonTexto ([string]$k)) + ':' + (ToJson $v[$k]))
        }
        return '{' + [string]::Join(',', [string[]]$partes.ToArray()) + '}'
    }
    if ($v -is [System.Collections.IEnumerable]) {
        foreach ($item in $v) { [void]$partes.Add((ToJson $item)) }
        return '[' + [string]::Join(',', [string[]]$partes.ToArray()) + ']'
    }
    return (JsonTexto ([string]$v))
}

Escribir ''
Escribir '=== LabInventario: registro automatico de equipo ===' 'Cyan'
Escribir ''

$sinConfigurar = ($Token -like '__*') -or ($Servidor -like '__*')
if ($sinConfigurar) {
    Escribir 'Este archivo no trae el servidor y el token (no se descargo desde la web).' 'Yellow'
    Escribir 'Se guardara un archivo .json que puedes importar en la pagina Registro automatico.' 'Yellow'
    $SoloArchivo = 'si'
}

Escribir 'Leyendo el hardware, un momento...'

# --- Lectura del equipo ---
$cpu     = Primero (Wmi 'Win32_Processor')
$placa   = Primero (Wmi 'Win32_BaseBoard')
$bios    = Primero (Wmi 'Win32_BIOS')
$producto = Primero (Wmi 'Win32_ComputerSystemProduct')
$so      = Primero (Wmi 'Win32_OperatingSystem')
$sistema = Primero (Wmi 'Win32_ComputerSystem')
$gabinete = Primero (Wmi 'Win32_SystemEnclosure')
$codigoChasis = 0
if ($gabinete -and $gabinete.ChassisTypes) { $codigoChasis = [int](@($gabinete.ChassisTypes)[0]) }

# El controlador LPC de las placas Intel suele llevar el nombre del chipset (H61, B85...).
$lpc = ''
try {
    foreach ($pnp in @(Get-WmiObject -Class Win32_PnPEntity -Filter "Name LIKE '%LPC%' OR Name LIKE '%ISA Bridge%'" -ErrorAction Stop)) {
        if ($pnp.Name) { $lpc = [string]$pnp.Name; break }
    }
} catch { }
$modulos = Wmi 'Win32_PhysicalMemory'
$arreglos = Wmi 'Win32_PhysicalMemoryArray'
$video   = Wmi 'Win32_VideoController'
$discosWmi = Wmi 'Win32_DiskDrive'
$monitoresWmi = Wmi 'WmiMonitorID' 'root\wmi'
$tamanosWmi = Wmi 'WmiMonitorBasicDisplayParams' 'root\wmi'
$monitorId = Primero $monitoresWmi

# Memoria RAM
$ramBytes = 0
$tipoCodigo = 0
$mhz = 0
$detalleRam = New-Object System.Collections.ArrayList
foreach ($m in $modulos) {
    $ramBytes += [double]$m.Capacity
    $codigoModulo = 0
    foreach ($c in @($m.SMBIOSMemoryType, $m.MemoryType)) {
        if ($c -ne $null -and (20, 21, 22, 24, 26, 28, 29, 30, 34, 35) -contains [int]$c) { $codigoModulo = [int]$c; break }
    }
    if ($tipoCodigo -eq 0) { $tipoCodigo = $codigoModulo }
    $mhzModulo = 0
    if ($m.ConfiguredClockSpeed) { $mhzModulo = [int]$m.ConfiguredClockSpeed }
    elseif ($m.Speed) { $mhzModulo = [int]$m.Speed }
    if ($mhz -eq 0) { $mhz = $mhzModulo }
    [void]$detalleRam.Add(@{
        fabricante     = (Texto $m.Manufacturer 60)
        parte          = (Texto $m.PartNumber 100)
        capacidadBytes = [double]$m.Capacity
        mhz            = [int]$mhzModulo
        tipoCodigo     = [int]$codigoModulo
    })
}
$ramGb = [math]::Round($ramBytes / 1GB, 2)

$slots = 0
$maxKb = 0
foreach ($a in $arreglos) {
    $slots += [int]$a.MemoryDevices
    if ([double]$a.MaxCapacity -eq 2147483648 -and $a.ExtendedMaxCapacity) {
        $maxKb += [double]$a.ExtendedMaxCapacity / 1KB
    } else {
        $maxKb += [double]$a.MaxCapacity
    }
}
$maxGb = [math]::Round($maxKb / 1MB, 0)
if ($maxGb -gt 16384) { $maxGb = 0 }
if ($slots -gt 64) { $slots = 0 }

# Graficos (se ignoran los adaptadores virtuales de escritorio remoto)
$graficos = New-Object System.Collections.ArrayList
foreach ($v in $video) {
    $nombre = Texto $v.Name 200
    if (-not $nombre) { continue }
    if ($nombre -match 'Remote|Mirror|Virtual Desktop') { continue }
    $mb = 0
    if ($v.AdapterRAM) { $mb = [math]::Round([double]$v.AdapterRAM / 1MB, 0) }
    if ($mb -lt 0) { $mb = 0 }
    [void]$graficos.Add(@{ nombre = $nombre; fabricante = (Texto $v.AdapterCompatibility 60); memoriaMb = [double]$mb })
}

# Discos: Windows 8 o mas nuevo dice si es SSD o HDD; Windows 7 no, y el servidor lo deduce del modelo.
$tiposDisco = @{}
try {
    foreach ($p in @(Get-PhysicalDisk -ErrorAction Stop)) {
        $dicho = [string]$p.MediaType
        # Un disco NVMe es un M.2: se informa como tal.
        if ([string]$p.BusType -eq 'NVMe') { $dicho = 'NVMe' }
        $tiposDisco[[string]$p.DeviceId] = $dicho
    }
} catch { }

$discos = New-Object System.Collections.ArrayList
foreach ($d in $discosWmi) {
    if ($d.InterfaceType -eq 'USB') { continue }   # memorias y discos externos no cuentan
    if (-not $d.Size) { continue }
    $tipo = ''
    $clave = [string]$d.Index
    if ($tiposDisco.ContainsKey($clave) -and (($tiposDisco[$clave] -eq 'SSD') -or ($tiposDisco[$clave] -eq 'HDD') -or ($tiposDisco[$clave] -eq 'NVMe'))) { $tipo = $tiposDisco[$clave] }
    [void]$discos.Add(@{ modelo = (Texto $d.Model 200); marca = (Texto $d.Manufacturer 60); tamanoBytes = [double]$d.Size; tipo = $tipo })
}

# Monitor: fabricante y modelo vienen del EDID de la pantalla.
$monFab = ''
$monModelo = ''
if ($monitorId -ne $null) {
    $monFab = Texto (DeCodigos $monitorId.ManufacturerName) 100
    $monModelo = Texto (DeCodigos $monitorId.UserFriendlyName) 100
    if (-not $monModelo) { $monModelo = Texto (DeCodigos $monitorId.ProductCodeID) 100 }
}

# Todas las pantallas conectadas (no solo la primera).
$monitores = New-Object System.Collections.ArrayList
foreach ($mi in $monitoresWmi) {
    $f = Texto (DeCodigos $mi.ManufacturerName) 100
    $mo = Texto (DeCodigos $mi.UserFriendlyName) 100
    if (-not $mo) { $mo = Texto (DeCodigos $mi.ProductCodeID) 100 }
    $se = Texto (DeCodigos $mi.SerialNumberID) 100
    # Diagonal en pulgadas a partir del tamano fisico (cm) que informa la pantalla.
    $pulg = 0.0
    foreach ($tm in $tamanosWmi) {
        if ($tm.InstanceName -eq $mi.InstanceName -and $tm.MaxHorizontalImageSize -gt 0 -and $tm.MaxVerticalImageSize -gt 0) {
            $pulg = [math]::Sqrt([math]::Pow([double]$tm.MaxHorizontalImageSize, 2) + [math]::Pow([double]$tm.MaxVerticalImageSize, 2)) / 2.54
        }
    }
    if ($f -or $mo) { [void]$monitores.Add(@{ fabricante = $f; modelo = $mo; serie = $se; pulgadas = [double]$pulg }) }
}

# --- Numero del equipo ---
$numero = $null
$respuesta = Read-Host 'Numero de este equipo en el laboratorio (el de la etiqueta; Enter = automatico)'
if ($respuesta -eq $null) { $respuesta = '' }
if ($respuesta -match '^\s*\d{1,4}\s*$') {
    $n = [int]$respuesta
    if ($n -ge 1) { $numero = $n }
} elseif ($respuesta.Trim() -ne '') {
    Escribir 'No es un numero valido; se asignara automaticamente.' 'Yellow'
}

# --- Reporte ---
$reporte = @{
    plataforma = 'windows'
    huella = @{
        uuid         = (Texto $producto.UUID 120)
        serialEquipo = (Texto $bios.SerialNumber 120)
        serialPlaca  = (Texto $placa.SerialNumber 120)
        nombreEquipo = (Texto $env:COMPUTERNAME 120)
    }
    procesador = (Texto $cpu.Name 200)
    placa = @{
        marca  = (Texto $placa.Manufacturer 120)
        modelo = (Texto $placa.Product 120)
        socket = (Texto $cpu.SocketDesignation 120)
        lpc    = (Texto $lpc 200)
    }
    ram = @{
        tamanoGb   = [double]$ramGb
        modulos    = [int]@($modulos).Count
        slotsTotal = [int]$slots
        maxGb      = [double]$maxGb
        tipoCodigo = [int]$tipoCodigo
        mhz        = [int]$mhz
        detalle    = $detalleRam
    }
    graficos = $graficos
    discos   = $discos
    so = @{
        nombre  = (Texto $so.Caption 200)
        version = (Texto $so.Version 60)
        build   = (Texto $so.BuildNumber 30)
    }
    monitor = @{ fabricante = $monFab; modelo = $monModelo }
    monitores = $monitores
    equipo = @{
        fabricante = (Texto $sistema.Manufacturer 100)
        modelo     = (Texto $sistema.Model 100)
        serie      = (Texto $bios.SerialNumber 100)
        chasis     = [int]$codigoChasis
    }
}
if ($numero) { $reporte.numero = $numero }

Add-Type -AssemblyName System.Web.Extensions
$serializador = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$json = ToJson $reporte

# --- Resumen de lo detectado ---
Escribir ''
Escribir 'Detectado:' 'Green'
Escribir ('  Procesador:   ' + $reporte.procesador)
Escribir ('  Equipo:       ' + $reporte.equipo.fabricante + ' ' + $reporte.equipo.modelo + '  (serie: ' + $reporte.equipo.serie + ')')
Escribir ('  Placa:        ' + $reporte.placa.marca + ' ' + $reporte.placa.modelo + '  (socket: ' + $reporte.placa.socket + ')')
Escribir ('  RAM:          ' + $ramGb + ' GB en ' + $reporte.ram.modulos + ' de ' + $slots + ' ranuras')
foreach ($g in $graficos) { Escribir ('  Graficos:     ' + $g.nombre) }
foreach ($d in $discos) { Escribir ('  Disco:        ' + $d.marca + ' ' + $d.modelo + '  ' + [math]::Round($d.tamanoBytes / 1e9, 0) + ' GB  ' + $d.tipo) }
foreach ($d in $detalleRam) { Escribir ('  Modulo RAM:   ' + $d.fabricante + ' ' + $d.parte + '  ' + [math]::Round($d.capacidadBytes / 1GB, 0) + ' GB') }
Escribir ('  Sistema:      ' + $reporte.so.nombre)
foreach ($mm in $monitores) { Escribir ('  Monitor:      ' + $mm.fabricante + ' ' + $mm.modelo) }
if ($monitores.Count -eq 0) { Escribir '  Monitor:      (no detectado)' }
Escribir '  (Teclado, mouse y chipset no se pueden leer: completalos a mano en la web.)'
Escribir ''

function GuardarArchivo($contenido) {
    $carpeta = [Environment]::GetFolderPath('Desktop')
    if (-not $carpeta -or -not (Test-Path $carpeta)) { $carpeta = $env:TEMP }
    $ruta = Join-Path $carpeta ('inventario-' + $env:COMPUTERNAME + '.json')
    $texto = '{"equipos":[' + $contenido + ']}'
    # UTF-8 sin BOM, para que el navegador lo lea sin problemas.
    [IO.File]::WriteAllText($ruta, $texto, (New-Object System.Text.UTF8Encoding($false)))
    return $ruta
}

function Enviar($url, $token, $cuerpo) {
    try { [Net.ServicePointManager]::SecurityProtocol = [Enum]::ToObject([Net.SecurityProtocolType], 3072) } catch { }
    $bytes = [Text.Encoding]::UTF8.GetBytes($cuerpo)
    $req = [Net.HttpWebRequest]::Create($url)
    $req.Method = 'POST'
    $req.ContentType = 'application/json; charset=utf-8'
    $req.Headers.Add('Authorization', 'Bearer ' + $token)
    $req.Timeout = 90000          # el servidor gratuito puede tardar en despertar
    $req.ContentLength = $bytes.Length
    $flujo = $req.GetRequestStream()
    $flujo.Write($bytes, 0, $bytes.Length)
    $flujo.Close()
    try {
        $res = $req.GetResponse()
    } catch [Net.WebException] {
        $res = $_.Exception.Response
        if ($res -eq $null) { throw }      # sin respuesta: no hubo conexion
    }
    $lector = New-Object IO.StreamReader($res.GetResponseStream(), [Text.Encoding]::UTF8)
    $texto = $lector.ReadToEnd()
    $lector.Close()
    return @{ Codigo = [int]$res.StatusCode; Cuerpo = $texto }
}

if ($SoloArchivo -eq 'si') {
    $ruta = GuardarArchivo $json
    Escribir 'Listo. Se guardo este archivo:' 'Green'
    Escribir ('  ' + $ruta)
    Escribir 'Reune los archivos de todos los equipos e importalos en la pagina "Registro automatico".'
    exit 0
}

Escribir 'Enviando al servidor (si estaba dormido puede tardar hasta un minuto)...'
$url = $Servidor.TrimEnd('/') + '/agente/equipos'
$resultado = $null
try {
    $resultado = Enviar $url $Token $json
} catch {
    $ruta = GuardarArchivo $json
    Escribir ''
    Escribir 'No se pudo conectar con el servidor.' 'Yellow'
    Escribir ('  Detalle: ' + $_.Exception.Message)
    Escribir 'Para no perder la lectura se guardo un archivo; importalo desde la web (Registro automatico):'
    Escribir ('  ' + $ruta)
    Escribir '(En Windows 7 es normal: no soporta el cifrado actual de los sitios web.)'
    exit 2
}

$datos = $null
try { $datos = $serializador.DeserializeObject($resultado.Cuerpo) } catch { }

if ($resultado.Codigo -eq 200 -and $datos -ne $null) {
    $verbo = 'registrado'
    if ($datos['accion'] -eq 'actualizado') { $verbo = 'actualizado' }
    Escribir ('LISTO: equipo ' + $datos['numero'] + ' ' + $verbo + ' en el inventario.') 'Green'
    $avisos = $datos['advertencias']
    if ($avisos -ne $null -and $avisos.Count -gt 0) {
        Escribir ''
        Escribir 'Revisa estos puntos en la web:' 'Yellow'
        foreach ($a in $avisos) { Escribir ('  - ' + $a) }
    }
    exit 0
}

$mensaje = $resultado.Cuerpo
if ($datos -ne $null -and $datos['message'] -ne $null) {
    if ($datos['message'] -is [System.Array] -or $datos['message'] -is [System.Collections.ArrayList]) {
        $mensaje = [string]::Join('; ', @($datos['message']))
    } else { $mensaje = [string]$datos['message'] }
}
Escribir ''
if ($resultado.Codigo -eq 401) {
    Escribir 'El token no es valido o fue revocado. Genera uno nuevo en la web y descarga el script otra vez.' 'Red'
} else {
    Escribir ('El servidor rechazo el registro (' + $resultado.Codigo + '): ' + $mensaje) 'Red'
}
exit 1
