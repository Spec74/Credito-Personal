# Deploy al subir servidores

Spec SSD: [SSD-00-cutover.md](../ssd/SSD-00-cutover.md).

## Pre-requisitos

- Publicar desde `D:\Ebers\GitHub\Credito\modern`.
- Definir `CreditoDatabase__ConnectionString`, `Jwt__SigningKey`, `Jwt__Issuer`, `Jwt__Audience` y `Jwt__RefreshAudience`.
- Configurar `BrowserCors:AllowedOrigins` para el origen real de la SPA.
- Configurar `VITE_API_BASE_URL` y `VITE_LEGACY_ORIGIN` antes del build SPA.

## Piloto Azure + SPA (gerente)

**Canónico actual (B1 + contenedor OCR, 2026-11):** [AZURE-PILOTO-BASIC.md](../AZURE-PILOTO-BASIC.md).  
**SPA Cloudflare Pages:** [CLOUDFLARE-PAGES.md](../CLOUDFLARE-PAGES.md) (prep; Vercel sigue activo).

Módulos SSD-01…09 pulidos para piloto (auth, crédito, caja, bóveda, clientes, prendario, informes, admin, maestros).

| Pieza | Acción |
|-------|--------|
| Azure SQL `CREDITO` | DTU **Basic**; bacpac desde local (semilla OK); firewall Azure services |
| App Service **contenedor** `api-credito-ocr` | Imagen `ghcr.io/spec74/credito-api:basic` (Tesseract); **no** usar solo ZIP/código si se necesita OCR Plin |
| App Settings | `CreditoDatabase__ConnectionString`, `Jwt__*` (≥32), CORS, `WEBSITES_PORT=8080`, `ApiPeru__Token`, `Hosting__DisableHttpsRedirection=true` |
| CORS | `…__0=https://credito-personal.vercel.app`; `…__1=https://<proyecto>.pages.dev` al publicar Cloudflare |
| API URL (SPA) | `https://api-credito-ocr-eug7aeh6dxcxcyh6.westcentralus-01.azurewebsites.net/api/v1` |
| Acceso IP (piloto) | `Auth__RequerirClienteAcceso=false` **o** IPs en `MAESTRO.Acceso` |
| Forwarded headers | `Hosting__ForwardedHeaders__Enabled=true` |
| Vercel | Root `Credito/modern/Credito.Modern.Web`; `vercel.json` + `.env.vercel.example`; Redeploy tras `VITE_*` |
| Cloudflare | Mismo root; `wrangler.toml` + `.env.cloudflare.example`; build `dist`; sin `_redirects` |
| BD | `ClaveUsuario nvarchar(256)`; wipe semilla: `2026-11-05-vaciar-semilla-producto.sql` |
| Imagen CI | `.github/workflows/publish-api-container.yml` |

Histórico (cuenta anterior): App Service `crediconfiable-api-…centralus…` — evidencia en [SMOKE-SIGN-OFF.md](../SMOKE-SIGN-OFF.md); **no** es el hostname del piloto B1 actual.

### Exportar / importar `.bacpac`

1. En SSMS local: clic derecho en `CREDITO` → **Tasks** → **Export Data-tier Application** → `.bacpac`.
2. En Azure Portal: SQL Database `CREDITO` → **Import** (o crear DB desde bacpac en el server `sql-credito-crediconfiable`).
3. Aplicar scripts pendientes de `deploy/sql/` si el bacpac / bak no los trae (ver tabla abajo).
4. Probar conexión desde App Service (firewall Azure SQL: Allow Azure services + IP del equipo si usas SSMS).

### Azure / producción — paquete único (2026-11-02)

**Un solo archivo:** `deploy/sql/2026-11-02-prod-deltas.sql`

Incluye el restore del 8-oct **más** condonación, cierre de caja por oficina, PLA/UIF, comunicados, índices, bóveda multisucursal, ciclo prendario (ficha/remate/renovar/liberar), menú (quitar caja chica y entrada almacén) y domingo→lunes en `usp_SimuladorCredito` / `usp_Credito_Ins`.

| Orden | Acción | ¿Obligatorio? |
|-------|--------|----------------|
| 1 | Restaurar bak (si nos pasan un `.bak`) o abrir la BD CREDITO | Sí |
| 2 | F5 `2026-11-02-prod-deltas.sql` **primero en Azure de prueba** | Sí |
| 3 | Revisar el result set final: todo en `1`, sobre todo `SimuladorSaltarDomingo` y `CreditoInsSaltarDomingo` | Sí |
| 4 | El mismo F5 en la base de producción que nos pasen | Sí, después del paso 3 |

Los scripts sueltos de `deploy/sql/2026-10-*.sql` quedan como piezas; no hace falta F5 uno por uno si corre el paquete.

**No** ejecutar `2026-11-02-vaciar-registros-azure-prueba.sql` en producción.  
**No** ejecutar `lab/*`, `local/*`, ni `2026-09-23-azure-cutover-modern-deltas.sql`.  
**No** reescribir a mano el cuerpo de `usp_Credito_Ins` (el paquete ya deja el de domingo→lunes).

Smoke mínimo: login → menú → tablero `/inicio` → caja diario → simulador (cuota en domingo debe ir al lunes, prendario no) → un informe PDF → (ACL) `/informes/morosos`.

### Post 2026-11-08 — scripts ordenados (06 → 11 → 12)

Detalle y comandos `sqlcmd`: [deploy/sql/README-2026-11-08-AZURE.md](../../deploy/sql/README-2026-11-08-AZURE.md). Aplicar **después** del paquete tesorería 11-08, en este orden:

| Orden | Script (`deploy/sql/`) | Qué asegura |
|-------|------------------------|-------------|
| 1 | `2026-11-06-caja-saldo-final-centimos.sql` | `usp_RecalcularCajaDiario` ROUND 2 |
| 2 | `2026-11-11-usp-cerrar-cajas-diarios-centimos.sql` | `usp_CerrarCajasDiarios` ROUND 2, sin TRE en cero |
| 3 | `2026-11-12-usp-central-riesgo-generar-por-sede.sql` | `usp_CentralRiesgoGenerar` por sede |
| 4 | `2026-11-13-usp-cerrar-boveda-temporal-centimos.sql` | `usp_CerrarBovedaTemporal` ROUND 2 al devolver a principal |
| 5 | `2026-11-25-oficina-medio-pago.sql` | Crea `CREDITO.OficinaMedioPago` + semilla por sede (obligatorio antes del filtro 11-26) |
| 6 | `2026-11-25-menu-medios-pago.sql` | Menú Mantenimiento → Medios de pago |
| 7 | `2026-11-26-medios-oficina-filtro-reportes.sql` | Reportes bóveda/caja filtrados por medios de la oficina |
| 8 | `2026-11-26-roles-aprobador-gerente-sede.sql` | `APROBADOR` unificado; roles gerente sede |
| 9 | `2026-11-26-boveda-temporal-encargado-gerente.sql` | Tracking responsable temporal; cierre no borra gerente `ENCARGADO` |
| 10 | `2026-11-26-backfill-usuario-oficina.sql` | Repara `UsuarioOficina` desde roles/cajeros (evita Usuarios vacío con cajas OK) |
| 11 | `2026-11-27-oficina-medio-pago-nest-billeteras-central.sql` | Central: 10/11 bajo Yape (2), 12/13 bajo Interbank (3); no cambia ledger |
| 12 | `2026-11-28-rolmenu-encargado-gerente-sede.sql` | `ENCARGADO` = menús de sede (clon admin menos Roles / alta sucursal / cierre gerencial red) |
| 13 | `2026-11-28-consolidar-caja-central-a-caja.sql` | `CAJA CENTRAL`/`CAJERO` → `CAJA` (UsuarioRol + RolMenu); inactiva legacy. No toca maestro de cajas |
| 14 | `2026-11-28-purgar-roles-legacy.sql` | **Borra** del catálogo: CAJA CENTRAL, APROBADOR 1/2, VENDEDOR, PROMOTOR, ALMACEN, CAJERO, ADMIN, GESTOR (+ UsuarioRol/RolMenu). Deja solo canónicos |
| 15 | `2026-11-28-drop-tarjeta-punto-det.sql` | DROP `VENTAS.TarjetaPuntoDet` (detalle huérfano; conserva `TarjetaPunto`) |

### Post 2026-12-02 — scripts ordenados (diciembre)

| Orden | Script (`deploy/sql/`) | Qué asegura |
|-------|------------------------|-------------|
| 1 | `2026-12-02-usuario-huella.sql` | Tablas WebAuthn (`MAESTRO.UsuarioHuella`, `UsuarioHuellaReto`) |
| 2 | `2026-12-02-usp-morosidad-empresa-credito-id.sql` | `CreditoId` en `usp_MorosidadEmpresa` (salto directo a consulta) |
| 3 | `2026-12-02-menu-morosos-cierre-gerencial.sql` | Menú Morosos y Cierre gerencial bajo REPORTES |
| 4 | `2026-12-05-cobranza-alerta-fase2.sql` | Alertas y seguimiento cobranza fase 2 |
| 5 | `2026-12-05-menu-control-cobranza-diaria.sql` | Menú Control de cobranza diaria |
| 6 | `2026-12-08-menu-control-cobranza-ruta.sql` | Ruta canónica Control de cobranza |
| 7 | `2026-12-08-menu-cobranza-vs-control.sql` | Separación menú Cobranza vs Control |
| 8 | `2026-12-08-prendario-remate-indivisible.sql` | Regla de remate indivisible en prendario |
| 9 | `2026-12-08-medios-pago-oficina-aislada.sql` | Limpia medios huérfanos por oficina (desactiva si tienen saldo, no borra ledger) |
| 10 | `2026-12-09-proyecciones-diarias.sql` | Tablas y menú del módulo Proyecciones diarias |
| 11 | `2026-12-09-portal-clientes.sql` | Tabla `CREDITO.ClientePortalAcceso` (PWA Portal de Clientes) |
| 12 | `2026-12-09-auditoria-boveda-cajas-oficinas.sql` | **Solo lectura:** valida cuadre bóveda/cajas por oficina y asientos `MIGRACION%GERENTE%` |

### Portal de Clientes PWA (`Credito.Modern.PortalClientes`)

- Deploy en Cloudflare Workers + Assets (`wrangler.toml`, `name = "credito-portal-clientes"`, `[assets] directory = "./dist"`, `not_found_handling = "single-page-application"`).
- Configurar `VITE_API_BASE_URL` y `NODE_VERSION=22` como **Build variables** (no Runtime variables).
- Agregar el origen del portal a `BrowserCors__AllowedOrigins__N` en Azure App Service (sin `/` final).

### Apertura limpia Día 1 (corte desde backup legacy cerrado)

Acuerdo confirmado con gerencia (2026-12-09): los saldos digitales heredados del legacy no reflejan cuentas reales; solo el efectivo de cabecera de bóveda es real (`S/ 112,503.00` al cierre 09/12). Al restaurar el backup de producción:

1. **No tocar producción legacy** ni borrar (`DELETE`) medios de `MAESTRO.ValorTabla` ni historial (`BovedaMov`, bóvedas cerradas).
2. Aplicar scripts de migración del moderno (`OficinaMedioPago`, billeteras Central, Proyecciones, Portal Clientes).
3. En la bóveda abierta de Central (`IndCierre = 0, IndTemporal = 0`): limpiar filas digitales ficticias en `CREDITO.BovedaCuenta` y dejar únicamente `TipoPagoId = 1 (EFECTIVO)` igual al efectivo real confirmado (`SaldoInicial = SaldoFinal`).
4. Mantener variantes legacy `6, 7, 8` como `OBSOLETO` y activar solo el catálogo moderno en `CREDITO.OficinaMedioPago`.
5. Dejar bóvedas abiertas de Huanta y Pichari en `S/ 0.00` (listas para fondeo Central → sucursal) o con efectivo físico contado.
6. Correr `2026-12-09-auditoria-boveda-cajas-oficinas.sql` y verificar `Diferencia = 0.00` en las 3 sedes.

Gate opcional: `deploy/scripts/smoke-db-gate.ps1` (ROUND 2 en cierre/recalcular y filtro de sede en central de riesgos).

## WhatsApp Cloud API (Meta → Azure)

Callback URL (App Service):

`https://crediconfiable-api-g3h7fja3dydsbbb7.centralus-01.azurewebsites.net/api/v1/integraciones/whatsapp/webhook`

| App Setting | Uso |
|-------------|-----|
| `WhatsApp__VerifyToken` | Mismo string que «Token de verificación» en Meta |
| `WhatsApp__AppSecret` | App Secret (firma POST; obligatorio en prod) |
| `WhatsApp__Token` | System User token permanente |
| `WhatsApp__PhoneNumberId` | ID del número de producción |
| `WhatsApp__Enabled` | `true` solo cuando quieras el job 08:00 Lima |
| `WhatsApp__TemplateVencimientoPrendario` | `aviso_vencimiento_prendario` (aprobada) |
| `WhatsApp__TemplateLang` | idioma aprobado (`es`) |
| `WhatsApp__RunOnStartupIfPending` | `false` en prod |

Orden Meta:

1. Deploy API con webhook.
2. Setear env vars (mínimo VerifyToken + AppSecret).
3. Smoke: `GET .../webhook?hub.mode=subscribe&hub.verify_token=<token>&hub.challenge=12345` → body `12345`.
4. App Dashboard → Verificar y guardar → suscribir `messages`.
5. Probar envío manual en SPA prendario (no hace falta `Enabled=true`).
6. Activar `WhatsApp__Enabled=true` con **1 instancia** App Service (pasada en memoria).

## Build

```powershell
cd D:\Ebers\GitHub\Credito\modern
dotnet restore Credito.Modern.sln
dotnet build Credito.Modern.sln
dotnet test Credito.Modern.Tests\Credito.Modern.Tests.csproj

cd Credito.Modern.Web
npm install
npm run lint
npm run build
```

## Validaciones smoke

- Login con usuario gestor, cajero, encargado y gerente.
- Menú desde `MAESTRO.usp_MenuLst`.
- Crédito: consulta, simulador, aprobación y reportes.
- Caja: diario, saldos, cierre y verificar pagos (caja chica retirada de UI).
- Bóveda: estado, movimientos, transferencia y cierre.
- Informes: PDF/CSV modernos y fallback RDLC donde aplique.
- Proxy: `/api/v1/*` hacia API moderna y rutas MVC restantes hacia legacy.

## Rollback

Mantener el MVC legacy activo detrás del proxy. Si una rebanada moderna falla, redirigir temporalmente esa ruta al MVC y conservar logs de correlación para diagnóstico.
