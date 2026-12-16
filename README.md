# Inventario de Laboratorios

Sistema web para que instituciones registren sus laboratorios y el hardware de cada equipo.

**Stack:** React (Vite) · NestJS · Drizzle ORM · Turso (libSQL) · pnpm

## Estado: Fase 5.2 (socket/chipset mejorados, datos del equipo, teclado y monitor completos)

- Cada equipo guarda **listas** con marca y modelo: **discos** (tipo HDD / SSD / M.2 / Sin identificar, marca, modelo, capacidad), **módulos de RAM** (marca, n.º de parte, GB, tipo, MHz), **tarjetas gráficas** (integrada/externa, marca, modelo, memoria) y **monitores** (marca, modelo, serie).
- Los totales (HDD, SSD + M.2, RAM, ranuras ocupadas, tipo de gráficos, monitor principal) se **calculan en el servidor** a partir de las listas; con módulos cargados, el tamaño y las ranuras ocupadas salen de ellos.
- El formulario permite agregar y quitar discos, módulos, tarjetas y monitores. Detalle, tabla, búsqueda, Excel y PDF muestran todo.
- Los scripts de registro envían cada disco, cada módulo de RAM, cada tarjeta gráfica y cada pantalla. La marca se toma del sistema o se deduce del modelo (p. ej. `ST500DM002` → Seagate, `859B` → Crucial). Si no se puede saber si un disco es HDD o SSD queda **Sin identificar** (aviso en la web). Si corriges tipo o marca a mano, volver a ejecutar el script no los pisa.
- Migración **0004** (`pnpm db:migrate` en `apps/api`): agrega las listas y convierte los equipos existentes (su HDD/SSD pasan a ser discos; cada equipo recibe una tarjeta gráfica y su monitor). Los módulos de RAM de equipos viejos quedan vacíos hasta que se vuelva a ejecutar el script o se carguen a mano.
- Compatible hacia atrás: la API sigue aceptando `almacenamiento`, `graficos` y `monitor` si no se envían las listas.
- **Vuelve a descargar los scripts** (`.bat` / `.sh`) desde la web: los anteriores no envían el detalle.
- Límites conocidos: en Mac con Apple Silicon la RAM es unificada (sin módulos); en Mac se lee una sola tarjeta gráfica y un monitor; la marca de RAM a veces llega como código que no se reconoce y se completa a mano.

## Fase 5 (registro automático)

- Página **Registro automático** (admin y encargado): el sistema detecta el hardware de cada PC con un script y lo carga en el inventario.
  1. **Token del laboratorio**: se crea en la página (se muestra completo una sola vez; en la base solo se guarda su hash). Máximo 10 activos por laboratorio; se pueden revocar.
  2. **Script**: se descarga ya configurado. Windows 7/8/10/11 → `.bat` (PowerShell 2.0 compatible); macOS Monterey → `.sh`. Cada script pide el número de etiqueta del equipo y lo envía con el token, o (modo archivo) guarda `inventario-<PC>.json` en el escritorio.
  3. **Importar .json**: para PCs sin internet o con Windows 7 (que suele no soportar el TLS actual). Hasta 200 equipos por importación.
- Si se indica el número de un equipo que ya existe, se actualiza con lo detectado (lo que el script no lee, como teclado y mouse, se conserva). Una misma máquina (huella) no se registra dos veces: responde con el número que ya tiene.
- API: `POST /agente/equipos` (token del laboratorio), `GET /agente/scripts/:so`, y `GET/POST /laboratorios/:id/tokens`, `DELETE /laboratorios/:id/tokens/:tokenId`, `POST /laboratorios/:id/importar`. Los scripts viven en `apps/api/scripts/` y deben desplegarse junto con la API.
- Tras actualizar: `pnpm db:migrate` (migración 0003: `equipos.identificador` y tabla `lab_tokens`) y reinicia la API.
- Límites conocidos: socket, chipset, teclado y mouse a menudo no se detectan y se completan a mano. El script descargado contiene el token: revócalo al terminar.

## Fase 4 (exportación)

- **Exportar a Excel y PDF**, desde el botón *Exportar* de cada laboratorio (pantalla Laboratorios), de la pantalla Equipos (el laboratorio filtrado) y del detalle de un equipo.
  - Excel del laboratorio: hoja *Inventario* con el mismo orden y agrupación de la planilla en papel (procesador, tarjeta madre, RAM, gráficos, almacenamiento, sistema, teclado, mouse, monitor), filtros, primera fila y columna fijas, y la hoja *Resumen*. Los slots libres son fórmula.
  - PDF del laboratorio: tabla horizontal con totales y alertas. PDF/Excel de un equipo: ficha completa.
  - Los archivos se generan en la API (`exceljs`, `pdfmake`); `GET /exportar/laboratorio/:id?formato=xlsx|pdf` y `GET /exportar/equipo/:id?formato=xlsx|pdf`. Cualquier rol puede exportar lo que puede ver (el encargado, solo su laboratorio); lo ajeno responde 404. Límite: 20 por minuto.
- Tras actualizar: `pnpm install` (nuevas dependencias) y reinicia la API. No hay migración nueva.

## Fase 5.2 (socket/chipset, datos del equipo y periféricos)

**Al actualizar:** en `apps/api` ejecuta `pnpm db:migrate` (migración `0005`, solo agrega columnas con valores por defecto), reinicia la API y **vuelve a descargar los scripts `.bat` / `.sh`** desde «Registro automático».

- **Socket y chipset:** el script ahora lee el controlador LPC de la placa. Si Windows no informa el socket, se deduce del modelo del procesador (Intel Core, Ryzen, FX, Pentium/Celeron, Core 2...) y el chipset del LPC o del modelo de la placa. Son **estimaciones**: se marcan con una advertencia, nunca pisan un valor ya corregido a mano y conviene compararlos con CPU-Z. En portátiles (CPU móvil) el socket queda vacío.
- **Sugerencia de marca:** todos los campos «Marca» sugieren marcas comunes y avisan «Si no la conoces, escribe «Genérico»».
- **Teclado:** idioma (Español con ñ / Inglés sin ñ / Otro) y conexión (USB, PS/2, Inalámbrico). Es un solo teclado por equipo.
- **Monitor:** pulgadas (se detectan del EDID, redondeadas a 0,5), tipo (LCD/LED/CRT) y color (Negro/Plomo/Blanco). Tipo y color son manuales; se conservan al volver a registrar.
- **Equipo y gestión:** marca, modelo, tipo y número de serie del equipo (detectados), más código de inventario, estado (Operativo / En reparación / Dado de baja), ubicación y observaciones (manuales). Los equipos que no están operativos aparecen como alerta.
- Todo se incluye en las exportaciones a Excel y PDF y en el modo demo.

**Limitaciones:** la lectura del LPC, la marca/serie del equipo y las pulgadas del script de Windows no se probaron en un equipo real (solo con datos simulados); el script de macOS se probó con salidas simuladas. Si algún dato sale mal, revisa el resumen que imprime el script.

**Para después:** red (MAC/IP), salud de discos (SMART), edición masiva, etiquetas QR, cobro por laboratorios adicionales.

## Fase 3 (modo demo)

- **Probar demo:** el botón en la pantalla de login (`POST /auth/demo`) crea al instante una institución de ejemplo ("Colegio Demo": 2 laboratorios, 20 equipos con Windows 7/10/11 y macOS Monterey, 3 usuarios) y entra como administrador, sin registro. Cada visitante recibe su propia copia aislada y puede modificarla.
- Las demos se borran solas a las 24 h, y nunca hay más de 100 a la vez (se borran las más antiguas). El plan de la demo permite 3 laboratorios para poder probar el límite.
- Las cuentas demo no tienen contraseña conocida: solo se entra con el botón. En la app se muestra un aviso con "Crear mi cuenta".
- Tras actualizar, ejecuta `pnpm db:migrate` (agrega la columna `es_demo`).

## Fase 2

- Registro de institución (crea la institución y su administrador) y login con JWT.
- **Laboratorios, equipos y usuarios guardados en la base de datos** (ya no hay datos de demostración).
- **Límite del plan en el servidor:** cada institución tiene `max_laboratorios` (1 por defecto). Crear uno más devuelve 403, incluso con peticiones simultáneas. Para ampliar un plan a mano (todavía no hay cobro): `UPDATE instituciones SET max_laboratorios = 3 WHERE id = '...'`.
- Cada institución solo ve sus propios datos; un recurso de otra institución responde 404.
- Un usuario desactivado pierde acceso de inmediato.

### Permisos por rol

| Acción | admin | encargado | lector |
|---|---|---|---|
| Ver laboratorios y equipos | todos | solo el laboratorio asignado | todos |
| Crear / editar / eliminar laboratorios | sí | no | no |
| Registrar / editar / eliminar equipos | sí | solo en su laboratorio | no |
| Gestionar usuarios | sí | no | no |

### Endpoints

`POST /auth/register`, `POST /auth/login`, `GET /auth/me` · `GET/POST /laboratorios`, `PATCH/DELETE /laboratorios/:id` · `GET /equipos?laboratorioId=`, `POST /equipos`, `PUT/DELETE /equipos/:id` · `GET/POST /usuarios`, `PATCH /usuarios/:id` · `GET /health`

### Frontend

React + TypeScript + Tailwind CSS + `lucide-react`. Estructura: `components/ui`, `components/layout`, `components/equipos`, `pages`, `lib`. El estado del servidor vive en `apps/web/src/inventario.tsx` y la sesión en `auth.tsx`.

### Pendiente

Scripts de detección automática (Windows y macOS), exportación a PDF/Excel, modo demo con datos de ejemplo y cobro.

## Requisitos

Node 22+ y pnpm 10.

## Desarrollo local

```bash
pnpm install

# API
cd apps/api
cp .env.example .env        # edita JWT_SECRET (mínimo 32 caracteres aleatorios)
pnpm db:migrate             # crea local.db (SQLite) con las tablas
cd ../..
pnpm dev:api                # http://localhost:3000

# Web (otra terminal)
cp apps/web/.env.example apps/web/.env
pnpm dev:web                # http://localhost:5173
```

## Actualizar desde una versión anterior

Después de reemplazar los archivos: `pnpm install`, `pnpm db:migrate` (en `apps/api`) y reinicia ambos servidores.

## Cambios en la base de datos

1. Edita `apps/api/src/db/schema.ts`.
2. `pnpm db:generate` crea una migración en `apps/api/drizzle/`.
3. `pnpm db:migrate` la aplica (a `DATABASE_URL`).

## Despliegue gratuito

### 1. Base de datos (Turso)

```bash
turso db create lab-inventario
turso db show lab-inventario --url          # → DATABASE_URL (libsql://...)
turso db tokens create lab-inventario       # → DATABASE_AUTH_TOKEN
```

Aplica las migraciones desde tu computadora, apuntando a Turso:

```bash
cd apps/api
DATABASE_URL="libsql://..." DATABASE_AUTH_TOKEN="..." pnpm db:migrate
```

### 2. API (Render, Web Service gratuito)

- Build command: `pnpm install --frozen-lockfile && pnpm --filter api build`
- Start command: `pnpm --filter api start`
- Health check path: `/health`
- Variables: `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `JWT_SECRET`, `CORS_ORIGIN` (la URL de Vercel).

El plan gratuito de Render se apaga tras 15 minutos sin tráfico y tarda cerca de un minuto en despertar. El frontend ya muestra un aviso si la respuesta tarda.

### 3. Web (Vercel)

- Root directory: `apps/web`
- Variable: `VITE_API_URL` (la URL de Render).
- `vercel.json` ya redirige todas las rutas a `index.html`.

## Notas de seguridad

- El token JWT se guarda en `localStorage`. Es práctico para un demo, pero un XSS podría leerlo; si el sistema maneja datos sensibles conviene pasar a cookies `httpOnly`.
- Los endpoints de login y registro permiten 10 peticiones por minuto por IP; el resto, 100 (configurable con `THROTTLE_LIMIT`).
- Un usuario desactivado pierde acceso de inmediato (el token se valida contra la base en cada petición).
