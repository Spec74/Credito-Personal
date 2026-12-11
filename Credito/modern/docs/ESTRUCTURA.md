# Estructura del código — Credito.Modern

**Para:** informática / ingeniero de despliegue  
**Fecha:** 2026-12-10 · rama `Eber-migracion`  
**Índice general:** [DOCUMENTACION.md](DOCUMENTACION.md) · **Arquitectura (principios):** [ARCHITECTURE.md](ARCHITECTURE.md) · **Cómo se conecta:** [COMO-LEER-EL-CODIGO.md](COMO-LEER-EL-CODIGO.md)

Este archivo describe **dónde está cada cosa en el árbol**, no la historia de la migración.

---

## 1. Qué se publica y qué no

```
D:\Ebers\GitHub\
├── Credito\
│   ├── modern\                 ← ÚNICO runtime que se despliega
│   ├── ITB.VENDIX.BE / BL / DA ← MVC legado. No se compila en CI. No se publica.
│   ├── Web\                    ← Sitio MVC. Rollback / RDLC si negocio lo pide.
│   ├── mango\ / packages\      ← Soporte NuGet del MVC.
│   └── Creditos.sln            ← Solution del legado. No abrir para el piloto.
└── _wt-PrendarioLegacy\        ← Worktree local. No está en Git. No desplegar.
```

CI (`Eber-migracion` → Azure): `dotnet publish Credito.Modern.Api` (contenedor GHCR `api-credito-ocr`) desde `Credito/modern`.  
Frontends (Cloudflare Workers + Assets): ERP en `Credito/modern/Credito.Modern.Web` (`credito-personal`) y Portal de Clientes PWA en `Credito/modern/Credito.Modern.PortalClientes` (`credito-portal-clientes`).  
Base: una sola `CREDITO` (**Azure SQL Standard S1**, 20 DTU). Sucursal = `OficinaId` en el JWT (`1` Central, `4` Huanta, `5` Pichari), no otro servidor.

---

## 2. Solution moderna (`Credito.Modern.sln`)

Dependencias en una sola dirección:

```
Credito.Modern.Web          SPA React (Vite + Ant Design)
        │  HTTPS /api/v1
        ▼
Credito.Modern.Api          Minimal APIs, JWT, ProblemDetails
        │
        ├── Credito.Modern.Application   casos de uso, DTOs, Validation/
        │         └── Credito.Modern.Domain
        └── Credito.Modern.Infrastructure  Dapper + SqlClient + usp_*
                  └── Application

Credito.Modern.Tests        xUnit contra la API
```

**Regla de negocio:** el dinero y la mora viven en SQL (`usp_*`). C# orquesta, valida entrada y mapea errores. Reloj: `CREDITO.usp_FechaBD`.

No hay referencia de proyecto a `ITB.VENDIX.*`.

---

## 3. API — carpetas

`Credito.Modern.Api/` = endpoints por dominio. Un archivo ≈ un grupo de rutas.

| Carpeta | Qué expone |
|---------|------------|
| `auth/` | Login, refresh, me, claims, policies, guards de oficina |
| `credito/` | Ciclo crédito, caja (diario/chica/saldos), cobros, informes, condonación, cierre gerencial |
| `prendario/` | Alta, ficha, renovar, liberar, remate |
| `caja/` | Maestro de cajas |
| `clientes/` | Padrón, búsqueda, alta rápida, GPS |
| `ventas/` | Orden, venta rápida, listados |
| `almacen/` | Entrada/salida, kardex, constancias |
| `articulos/` | Artículos (inventario) |
| `maestros/` | Marcas, modelos, tipos, ubigeo, valores-tabla |
| `admin/` | Usuarios, roles |
| `dashboard/` | Analista / admin (Red: partial `.red.cs`) |
| `credito/*endpoints*.cs` | Partials por dominio (bóveda, caja diario, reportes cartera) — ver [DEUDA-TECNICA.md](DEUDA-TECNICA.md) |
| `intranet/` | Comunicados, agenda |
| `pla/` | PLA / UIF |
| `proyecciones/` | Proyecciones diarias de cobranza y colocación ([SSD-22](ssd/SSD-22-proyecciones-y-golive-multisucursal.md)) |
| `portalclientes/` | Auth JWT aislado y consultas de clientes ([SSD-21](ssd/SSD-21-portal-clientes.md)) |
| `reportes/` | Catálogo de export + PDF tabular (QuestPDF) |
| `hosting/` | CORS, rate limit, headers, health, OTel |
| `Integraciones/` | Webhook WhatsApp |
| `Validation/` | ProblemResults RFC 7807 |

Arranque: `program.cs` (pipeline, DI, JWT).  
Config: `appsettings.json` + `appsettings.{development,staging,preproduction,production}.json`.

---

## 4. Application e Infrastructure

Mismo nombre de carpeta a ambos lados:

| Application (contrato) | Infrastructure (SQL) |
|------------------------|----------------------|
| `I*Service` + DTO + `Validation/` | Clase que ejecuta `usp_*` / SELECT con Dapper |
| `auth/` login | `auth/legacyloginservice.cs` (Usuario + UsuarioOficina + Acceso) |
| `creditoplanes/` caja, bóveda, cobro, reportes | `creditoplanes/*readservice.cs` / `*writeservice.cs` |
| `prendario/` | `prendario/` |
| `clientes/`, `ventas/`, `almacenes/` | igual |
| `dashboard/`, `pla/`, `intranet/` | igual |

Registro DI: `Infrastructure/dependencyinjection.cs`.

---

## 5. SPA — `Credito.Modern.Web/src`

| Carpeta | Rol |
|---------|-----|
| `api/` | Cliente HTTP (`client.ts`) por dominio |
| `auth/` | Sesión JWT, oficina |
| `pages/` | Una carpeta por módulo: `caja`, `credito`, `tesoreria`, `clientes`, `informes`, `admin`, `masters`, `ventas`, `almacen`, `dashboard` |
| `components/` | `layout/` (AppShell), `credix/` (Page, tabla, select), `brand/`, `caja/`, `credito/` |
| `routes/` | `index.tsx` + `lazyPages.ts` |
| `config/` | `branding.ts`, hubs de menú |
| `theme/` | Claro / oscuro (WCAG 2.2 AA) |
| `styles/` | Tokens `--credix-*` + CSS por módulo |
| `utils/` | Menú, fechas, validaciones de flujo |
| `public/brand/` | `credix.png` (250×91) + `credix-3x.png` (748×275) + SVG de archivo |

Login: `pages/LoginPage.tsx`. Shell: `components/layout/AppShell.tsx`.  
Rutas sensibles: `utils/menuRouteAccess.ts` (el menú lo manda `usp_MenuLst`).

---

## 6. SQL y scripts de deploy

| Ruta | Uso |
|------|-----|
| `db/schema/` | Snapshot de tablas / `usp_*` (referencia, no se “corre” entero) |
| `deploy/sql/` | Scripts **ordenados por fecha** a aplicar sobre CREDITO si el bak no los trae |
| `deploy/sql/local/` | Solo máquina de desarrollo (sedes de prueba) |
| `deploy/scripts/` | Smoke, quality, strangler, cutover (PowerShell) |
| `deploy/nginx/` + `docker-compose.strangler.yml` | Proxy local `/api/v1` → API, `/app/` → SPA, resto → MVC |

**Scripts que el ingeniero sí usa**

| Script | Cuándo |
|--------|--------|
| `build-spa.ps1` | Empaquetar SPA |
| `smoke-local-api.ps1` | API en 5288 |
| `smoke-db-gate.ps1` / `smoke-ops-checklist.ps1` | Puerta BD / ops |
| `quality-gate.ps1` | Lint + tests |
| `verify-production-config.ps1` | Plantillas prod |
| `preprod-cutover-checklist.ps1` | Corte A/B |
| `piloto-un-dia.ps1` | Guion de oficina |
| `start-strangler.ps1` + `smoke-strangler-proxy.ps1` | Docker 9080 (convivencia MVC) |
| `apply-migrations.ps1` | Aplicar `deploy/sql` |
| `restore-db-backup.ps1` | Restaurar bak |

Los `test-mvc-*.ps1` y `audit-edmx-msl.ps1` sirven **solo** si se levanta el MVC de rollback. No entran al publish de Azure.

---

## 7. Cómo encontrar un cambio

1. Pantalla → `Web/src/pages/<modulo>/`.
2. Llamada HTTP → `Web/src/api/<dominio>.ts`.
3. Ruta → `Api/<dominio>*endpoints.cs`.
4. SQL → `Infrastructure/<dominio>*service.cs` (nombre del `usp_*`).
5. Spec → `docs/ssd/SSD-XX-*.md`.
6. Si el número no cuadra con el MVC → `docs/migration/BITACORA-DESVIACIONES.md`.

**Guía narrativa (capas, JWT/Destinos, ejemplo dashboard):** [COMO-LEER-EL-CODIGO.md](COMO-LEER-EL-CODIGO.md).  
**Inicio / tableros:** [dashboard_migracion.md](dashboard_migracion.md) · [SSD-01](ssd/SSD-01-auth-inicio.md).

---

## 8. Auth (imprescindible para desplegar)

- `POST /api/v1/auth/login` → `{ nombreUsuario, clave, oficinaId }`.
- JWT claims: `vendix:usuario_id`, `vendix:oficina_id`, `vendix:usuario_oficina_id`, roles MAESTRO.
- Escrituras: oficina del body = oficina del token (`CajaCreditoWriteGuards`).
- Production: `Hosting:AllowDevToken=false`, `Menu:PermiteParametrosQuery=false`, `Auth:RequerirClienteAcceso` según piloto (hoy `false` en Vercel público).
- JWT signing key ≥ 32 caracteres en App Service.

Detalle: [SSD-01](ssd/SSD-01-auth-inicio.md) · [DEPLOY-AL-SUBIR.md](migration/DEPLOY-AL-SUBIR.md).

---

## 9. Documentación viva (el resto es índice)

| Documento | Para qué |
|-----------|----------|
| Este archivo | Mapa de carpetas |
| [COMO-LEER-EL-CODIGO.md](COMO-LEER-EL-CODIGO.md) | Capas, conexiones, checklist al tocar un módulo |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Principios (una BD, no segundo motor) |
| [ssd/README.md](ssd/README.md) | Spec por módulo 00–19 |
| [API-OVERVIEW.md](API-OVERVIEW.md) | Prefijos y policies |
| [dashboard_migracion.md](dashboard_migracion.md) | Ingeniería de `/inicio` (Red, ranking, meta) |
| [API-ENDPOINTS-INVENTARIO.md](API-ENDPOINTS-INVENTARIO.md) | Inventario largo de endpoints |
| [DEUDA-TECNICA.md](DEUDA-TECNICA.md) | Backlog mantenimiento / smoke |
| [../readme.md](../readme.md) | Arranque local (corto) |
| [OPS.md](OPS.md) / [AMBIENTES.md](AMBIENTES.md) | Runbooks |
| [BITACORA-DESVIACIONES.md](migration/BITACORA-DESVIACIONES.md) | Diferencias vs MVC |

`docs/speckit/` = bitácora Spec Kit de features UX (no es el runtime).  
`docs/*_migracion.md` = notas de ingeniería por dominio; el canónico es el SSD.

---

## 10. Despliegue (si solo conoces el MVC)

Sí: **API + SPA + la misma base `CREDITO`**. No se publica `Creditos.sln`, ni BE, ni BL, ni DA, ni `Web`.

Equivale a lo que ya sabes, con otros nombres:

| En el legado | En el moderno |
|--------------|---------------|
| IIS + `Web` | Azure App Service **contenedor** `api-credito-ocr` (imagen GHCR con Tesseract; ver [AZURE-PILOTO-BASIC.md](AZURE-PILOTO-BASIC.md)) |
| ASPX / MVC | Vercel o Cloudflare Pages: `Credito/modern/Credito.Modern.Web` |
| SQL Server `CREDITO` | **La misma** `CREDITO` (Azure SQL Basic o SQL de prod). No hay otra base. |
| `web.config` connection + auth | App Settings: `CreditoDatabase__ConnectionString`, `Jwt__SigningKey` (≥32), `ApiPeru__Token`, CORS SPA |
| `usp_*` en SSMS | Los mismos `usp_*`. Si el bak es viejo, correr `deploy/sql/` (empezar por `2026-10-08-prod-bak-restore-completo.sql`) |

**Qué haces**

1. **BD:** backup. Aplicar scripts de `Credito/modern/deploy/sql/` que aún no estén en prod. Confirmar `ClaveUsuario nvarchar(256)`. No reescribir a mano `usp_Credito_Ins`.
2. **Backend:** imagen con `.github/workflows/publish-api-container.yml` → App Service **Contenedor** (OCR). ZIP/código solo no basta para Plin OCR. Connection string + JWT + `ApiPeru__Token` + CORS SPA.
3. **Frontend:** root = `Credito/modern/Credito.Modern.Web`. `VITE_API_BASE_URL` = hostname del **contenedor** + `/api/v1`. Cloudflare: [CLOUDFLARE-PAGES.md](CLOUDFLARE-PAGES.md).

**Qué no haces**

- No abres ni publicas `Creditos.sln` / `ITB.VENDIX.*` / `Web`.
- No creas una base nueva ni un SQL por sucursal.
- WhatsApp es opcional (env vars aparte). No bloquea login/caja/crédito.

**Prueba mínima:** login (`ADMVENDIX`) → menú → `/inicio` → caja diario → un PDF.

**MVC que está en IIS (referencia; no se publica desde este repo)**

| Rama / remoto | Qué es |
|---------------|--------|
| `produccion` → `https://github.com/RichardZC/Credito.git` | Código del legado en producción |
| `master` local = `produccion/master` (`13e2da9`, 26-sep-2026) | Lo que corre en IIS **hoy** |
| `PrendarioLegacy` | Ese `master` **+ 27 commits** de prendario MVC. **No están en IIS.** No mergear a `master` de prod salvo que negocio lo pida |

El moderno (`Eber-migracion` en Spec74) no comparte C# / EDMX con ese MVC. Convivencia = la misma `CREDITO` y los mismos `usp_*`.  
Para **mirar** el código de prod: `git show master:Web/...` o un worktree aparte. **No** hagas checkout de `master` encima de `Eber-migracion` (el árbol de prod va en la raíz; el moderno vive en `Credito/modern`).

Detalle de secretos y bak: [DEPLOY-AL-SUBIR.md](migration/DEPLOY-AL-SUBIR.md).
