# Endurecimiento de plataforma (Credito.Modern)

**Estado:** as-built · 2026-10-08 · login FE 2026-11-28 · huella 2026-12-02 · rama `Eber-migracion`  
Índice: [DOCUMENTACION.md](DOCUMENTACION.md)

Cierra el gap de “calidad de plataforma” (~4/5 → checklist de release).

## 1. CI

| Workflow | Qué hace |
|----------|----------|
| `.github/workflows/credito-modern-quality.yml` | `dotnet test` + `npm run quality` en pushes/PR a `Eber-migracion` (paths `Credito/modern/**`) |
| `.github/workflows/eber-migracion_crediconfiable-api.yml` | **Test API** antes de `dotnet publish` / deploy Azure (histórico ZIP) |
| `.github/workflows/publish-api-container.yml` | Build/push imagen GHCR con Tesseract → App Service **contenedor** (`api-credito-ocr`) |

## 2. Observabilidad

- OpenTelemetry (ASP.NET + HttpClient + Runtime): `Hosting/observabilityextensions.cs`
- Config: `OpenTelemetry:OtlpEndpoint`, `OpenTelemetry:ConsoleExporter`
- Logs con scope `CorrelationId` + cabecera `X-Correlation-ID`

## 3. Cabeceras de seguridad

- API: `UseCreditoSecurityHeaders` (`X-Content-Type-Options`, `X-Frame-Options`, CSP, etc.)
- SPA: meta CSP + nosniff en `index.html` (Vite / Vercel)

## 4. Tokens

- Access en **localStorage** (visor PDF multi-pestaña) + refresh en **sessionStorage** por defecto.
- Cookie httpOnly/BFF: fase futura (rompe el modelo actual del visor).
- Tests: `src/auth/tokenStorage.test.ts`

## 4b. Login SPA (abuso + open-redirect)

- API: `RequireRateLimiting("auth-login")` / `auth-refresh` (`LoginRateLimitOptions`).
- FE: `resolveLoginReturnTo` + `parseInternalPath` (solo rutas internas; no `/login` loop).
- FE: `validateLoginForm` (límites, controles en usuario, oficina ∈ catálogo).
- FE: cooldown escalonado tras fallos; 30 s forzados ante HTTP 429.
- FE: `getAuthLoginErrorMessage` — 401 genérico (no enumera usuarios).
- Tests: `loginFormValidation.test.ts`, `authLoginError.test.ts`. Spec: [SSD-01](ssd/SSD-01-auth-inicio.md).

## 4c. Huella (WebAuthn)

- La llave privada no sale del dispositivo. SQL guarda la pública y un reto de un solo uso (`deploy/sql/2026-12-02-usuario-huella.sql`).
- Registro solo con sesión JWT. El acceso anónimo exige `userVerification` y el origen de la página (`WebAuthn:Origins` o `BrowserCors:AllowedOrigins`).
- Producción: `https://credito-personal.sulcaparedescristian.workers.dev` y `https://credito-personal.vercel.app`.
- Tope de 8 credenciales activas por usuario y oficina. Contador de firmas en retroceso desactiva la credencial.

## 5. ACL shell

- `AppShell` no monta `<Outlet />` mientras carga el menú o los permisos ACL (cierre/morosos).
- Evita flash de contenido sin permiso.

## 6. E2E

- Playwright: `Credito.Modern.Web/e2e/smoke.spec.ts` + `playwright.config.ts`
- Local: `npm run build && npx playwright install chromium && npm run test:e2e`
- Login real: `CREDITO_E2E_USER` / `CREDITO_E2E_PASSWORD` / opcional `CREDITO_E2E_BASE_URL`

## 7. Gate BD

- `deploy/scripts/smoke-db-gate.ps1` — EsPrendario, Prenda, mora, MorosidadEmpresa, QUOTED_IDENTIFIER, ClaveUsuario 256
- Restore único: `deploy/sql/2026-10-08-prod-bak-restore-completo.sql` (A+B+C). Si ya se aplicó en Azure, el bloque C está cubierto.
- Sin connection string local: pegar el `SELECT` del propio script (cabecera de error del `.ps1`) en Azure Query Editor.

### Checklist operativo (firma humana)

| Ítem | Quién | Estado |
|------|-------|--------|
| Restore A+B+C en Azure | Operación | Confirmar con SELECT final (`CreditoInsQuotedOn = 1`) |
| `smoke-db-gate.ps1` o Query Editor | Operación (necesita cadena / portal) | Pendiente de evidencia |
| Checklist responsive ~375px | QA / analista en preprod | Pendiente de firma en `responsive-audit.md` |
| E2E login Playwright | CI/local con `CREDITO_E2E_*` | Opcional; smoke sin login ya corre |
| Cookie httpOnly / BFF | Fase futura | No bloquea go-live actual |

## 8. Integridad monetaria (cobro → caja → bóveda)

Código (2026-11-13): tipado 1:1 medio; mixto N movimientos en 1 tran; asignar caja valida **efectivo por medio** (no `SaldoFinal` total); `EnsureBovedaCuenta` migra SI de cabecera a tipo 1; transferencia bóveda→caja revalida saldo **dentro** de la misma tran + `UPDLOCK`; cobro serializa crédito con `UPDLOCK`.

Pendiente operativo (no código): humo firmado SSD §7 (mixto sucursal/Central → retorno → cierre → temporal → remesa).

## 9. Responsive

- Checklist en [responsive-audit.md](responsive-audit.md) — firmar en preprod (~375px) antes del cutover.

## 10. Higiene

- `.gitignore`: `dist/`, `bin/`, `obj/`, coverage, playwright-report

## 11. Rendimiento, límites y verificación (2026-12-25)

- **Compresión:** Brotli/Gzip en la API (`AddResponseCompression`, JSON/CSV/problem+json) y gzip en nginx para la SPA.
- **Límite global:** `RateLimiting:ApiPermitLimitPerMinute` (1800 por IP y minuto; 0 desactiva). `/health*` exento. Login/refresh/portal conservan sus límites propios.
- **Cabeceras SPA:** `public/_headers` en ERP y portal (Cloudflare) y `add_header` en nginx; el `<meta>` CSP no aplica `frame-ancestors`.
- **Contenedor:** usuario sin privilegios (UID 1654), `/app/storage` escribible, `HEALTHCHECK` sobre `/health`. Si el volumen de evidencias se monta en otra ruta, darle escritura a ese usuario.
- **Informes gerenciales:** política `CreditoRolReportes` (anulados, crédito vencido, central de riesgo).
- **Verificar una base:** `deploy/scripts/verify-db-schema.ps1 -ConnectionString "..."` compara la base contra `db/schema` (faltan / difieren / extra). Flujo para la copia de pruebas: restaurar backup → `apply-production-deltas.ps1` (los 55 scripts, idempotente) → `verify-db-schema.ps1`.

