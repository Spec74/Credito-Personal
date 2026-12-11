# SSD-21 — Portal de Clientes PWA

**Estado:** as-built · 2026-12-09 · desplegado en Cloudflare Workers + Assets (`credito-portal-clientes`)  
**Código:** `Credito.Modern.PortalClientes/` (PWA React + Vite) · `Credito.Modern.Api/portalclientes/` · `Credito.Modern.Application/portalclientes/` · `Credito.Modern.Infrastructure/portalclientes/`  
**SQL:** `Credito/modern/deploy/sql/2026-12-09-portal-clientes.sql`  
**Fuente legacy:** módulo nuevo (no existía en MVC legado).

## 1. Propósito y actores

Permitir que cada cliente consulte desde su celular sus créditos vigentes e históricos, su cronograma de cuotas, su historial de pagos y descargue comprobantes/cronogramas en PDF sin consumir cuentas ni permisos del ERP interno.

| Rol | Uso |
|-----|-----|
| Cliente (`ClientePortal`) | Login con DNI/documento + clave temporal/personal, cambio obligatorio de clave, consulta de créditos, cronograma, pagos y PDF |
| Back-office (`ADMINISTRADOR` / `ENCARGADO` / gestor con permiso Clientes) | Habilitar acceso o resetear clave temporal desde `ClientesPage` (modal en ERP) |

## 2. Alcance

**Entra**

- PWA independiente y ultra-ligera (`Credito.Modern.PortalClientes`), mobile-first, sin dependencias del shell ERP ni de Ant Design pesado.
- Tabla `CREDITO.ClientePortalAcceso` (idempotente) con hash PBKDF2, indicador de cambio obligatorio de clave, intentos fallidos / bloqueo y auditoría.
- Autenticación JWT **totalmente aislada** del ERP (audience y claims propios de cliente; un token de cliente no puede invocar ningún endpoint `/api/v1/*` del ERP y viceversa).
- Vistas: Login, Cambio de clave obligatorio, Mis créditos, Detalle + Cronograma de cuotas, Historial de pagos y descarga de PDF.
- Modal en `ClientesPage` del ERP para habilitar acceso o emitir clave temporal.

**No entra**

- Pagos en línea / pasarela de pagos (consulta y seguimiento; el cobro sigue por caja/gestor en SSD-03).
- Edición de datos personales del cliente desde el portal.

## 3. Paridad MVC

Módulo 100% nuevo en `Credito.Modern`. No tiene contraparte en `Credito/Web`.

## 4. Contrato de datos

| Objeto SQL | Uso |
|------------|-----|
| `CREDITO.ClientePortalAcceso` | Credenciales PBKDF2, `DebeCambiarClave`, estado, bloqueo y auditoría por `PersonaId` |
| `CREDITO.Credito`, `CREDITO.PlanPago`, `CREDITO.MovimientoCaja` | Consultas de solo lectura estrictamente filtradas por el `PersonaId` del JWT del cliente |

## 5. API y SPA

| Pieza | Ruta / detalle |
|-------|----------------|
| Endpoints cliente | `/api/v1/portal-clientes/auth/login`, `/cambiar-clave`, `/mis-creditos`, `/creditos/{id}/cronograma`, `/creditos/{id}/pagos`, `/creditos/{id}/pdf` |
| Endpoints back-office | `/api/v1/clientes/{personaId}/portal-acceso` (habilitar / resetear clave temporal, protegido por política ERP) |
| Hosting PWA | Cloudflare Workers + Assets (`credito-portal-clientes`, `wrangler.toml`), `VITE_API_BASE_URL` → API Azure `/api/v1` |

## 6. Seguridad

- JWT aislado con audience propia (`Credito.Modern.PortalClientes`) y claim de `PersonaId`.
- Claves almacenadas exclusivamente con PBKDF2 (`$pbk2$`); clave temporal obliga cambio en el primer ingreso.
- Toda consulta filtra por `PersonaId` del token (sin IDOR por `creditoId` ajeno).
- CORS explícito en `api-credito-ocr` (`BrowserCors__AllowedOrigins__*`) incluyendo el dominio de la PWA de clientes.

## 7. Criterios de aceptación

- [x] Script `2026-12-09-portal-clientes.sql` idempotente aplicado en local y en Azure SQL `CREDITO`.
- [x] Habilitar/resetear clave temporal desde `ClientesPage` en ERP.
- [x] Login cliente → cambio obligatorio de clave → consulta de créditos, cronograma, pagos y PDF en móvil.
- [x] Token de cliente rechazado (401/403) en endpoints internos del ERP.
- [x] Build de `Credito.Modern.PortalClientes` + pruebas xUnit/Vitest en verde.

## 8. Desviaciones

Ver [BITACORA-DESVIACIONES.md](../migration/BITACORA-DESVIACIONES.md) (entrada 2026-12-09).

## 9. Pruebas y evidencia

- Pruebas xUnit en `Credito.Modern.Tests` (aislamiento JWT, flujo login/cambio clave, consultas por `PersonaId`).
- Build Vite PWA verificado en `Credito.Modern.PortalClientes`.

## 10. Estado de go-live

**Listo y en producción** (API en `api-credito-ocr` + PWA en Cloudflare Workers + Assets).
