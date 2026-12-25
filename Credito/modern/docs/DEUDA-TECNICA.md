# Deuda técnica — Credito.Modern

**Fecha:** 2026-12-25 · rama `Eber-migracion`  
**Índice:** [DOCUMENTACION.md](DOCUMENTACION.md) · Piloto Azure: [AZURE-PILOTO-BASIC.md](AZURE-PILOTO-BASIC.md)

---

## Veredicto (honesto)

| Dimensión | Estado |
|-----------|--------|
| Docs as-built (prosa / SSD / índices) | **100%** escrito y navegable |
| Organización código (fachadas / capas) | **~90%** — splits hechos; quedan archivos >1500 líneas |
| Ops / SSD §7 / cutover | **Parcial** — piloto Azure básico arriba; SSD-00 preprod y varios §7 módulo siguen abiertos |

No declarar «producto 100% cerrado» hasta cutover SSD-00 + humos humanos restantes.

---

## 1. Evidencia operativa (SSD §7)

Las casillas `[ ]` / `[x]` en SSD §7 registran **smoke ejecutado**, no huecos de prosa.

| Evidencia | Estado |
|-----------|--------|
| API Docker local `:5080` — health, Red 200/403, analista | **Hecho** — `smoke-local-api.ps1` 2026-11-18 |
| Strangler `:9080` | **Hecho** — `smoke-strangler-proxy.ps1` 2026-11-18 |
| Piloto Azure B1 + SQL Basic + contenedor OCR | **Hecho** 2026-11-23 — `/health`+`/ready`, oficinas; imagen `ghcr.io/spec74/credito-api:basic` |
| SPA Vercel → API contenedor | **Hecho** — `vercel.json` / `.env.vercel.example` → `api-credito-ocr-…` |
| SPA Cloudflare Workers+Assets | **Hecho** — `https://credito-personal.sulcaparedescristian.workers.dev`; CORS `BrowserCors__AllowedOrigins__1` sin `/` |
| ApiPerú en App Service | **Config** — requiere `ApiPeru__Token` (sin token = mensaje “no configurada”) |
| Login SPA real + cobro/ticket + GPS (cuenta Azure anterior) | **Hecho** — [SMOKE-SIGN-OFF.md](SMOKE-SIGN-OFF.md) 2026-10-09/12 |
| Cutover preprod SSD-00 §7 | **Pendiente ops humano** |
| SSD-01 refresh; SSD-03 impagos/mora/verificar/saldos PDF | **Pendiente humo oficina** |

Pista: [GUIA-PRUEBAS-GO-LIVE.md](GUIA-PRUEBAS-GO-LIVE.md) · [AZURE-PILOTO-BASIC.md](AZURE-PILOTO-BASIC.md).

---

## 2. Archivos grandes — estado

| Archivo | Líneas ~ | Estado |
|---------|----------|--------|
| Endpoints bóveda/caja/cartera/ventas (partials) | ≤1394 | **Hecho** |
| `dashboardadminreadservice` + Red | — | **Hecho** |
| `CobroBloquePage.tsx` | ~1511 | **Mejorado** — CuotasSubgrid + Columns |
| `creditofichagestionendpoints.cs` | ~1687 | Backlog split |
| `SimuladorCreditoPage.tsx` | ~1565 | Backlog split |
| `maestroreadendpoints.cs` | ~1518 | Backlog split |

---

## 3. Producto opcional (Fase C)

- Alertas persistentes / umbrales configurables en tablero
- Mini-comparativo sede vs promedio red

---

## 4. Datos / ranking

`usp_DashboardRanking` filtra `RolId = 6` (ANALISTA). Ver [dashboard_migracion.md](dashboard_migracion.md).

---

## 4b. Auditoría 2026-12-25 (seguridad, rendimiento, roles)

**Cerrado en código (con prueba):**

| Hallazgo | Corrección |
|----------|------------|
| `Pkcs` 9.0.0 (CVE alta, transitiva de SqlClient) y `react-router` (3 avisos) | Pkcs 10.0.16 fijo; react-router 7.18.8; `npm audit` y `dotnet list --vulnerable` limpios |
| API/nginx sin compresión | Brotli/Gzip en API y gzip en nginx; prueba de integración |
| Sin tope global de peticiones | 1800 req/min por IP en `/api` (excepto `/health`), `RateLimiting:ApiPermitLimitPerMinute` |
| SPA sin cabeceras de seguridad | `public/_headers` (ERP y portal) + nginx: DENY, nosniff, HSTS, frame-ancestors |
| Central de riesgo → 503 (`DiasAtrazo` NULL) | Script #55 |
| Movimientos de caja anulados: lento, `IN` > 2100 y último día excluido | Consulta única + índice (#54); 10 → 83 req/s |
| Informes gerenciales abiertos a ANALISTA/CAJERO | Política `CreditoRolReportes` (ADMIN, ENCARGADO, APROBADOR*, REPORTE/REPORTEPARCIAL) en anulados, crédito vencido y central de riesgo |
| Contenedor como root, sin healthcheck | Usuario `app`, `/app/storage` con dueño, `HEALTHCHECK` |
| Portal: fan-out sin tope de conexiones | Máx. 4 consultas simultáneas por solicitud |
| 4 pruebas rojas de caja dependían de una caja id 1 | Prueba distingue 404 de ruta vs de dominio; validación de campos antes de resolver la caja |

**Abierto (no es código):**

| Pendiente | Responsable |
|-----------|-------------|
| Probar con sesión en la copia de pruebas de Azure (rol × sede) y medir con volumen real | QA / operación — ver [verify-db-schema.ps1](../deploy/scripts/verify-db-schema.ps1) tras `apply-production-deltas.ps1` |
| Prueba de carga con usuarios concurrentes reales y nivel de Azure SQL definitivo | Operación (Query Store + Application Insights tras la salida) |
| Firmas humanas SSD §7 / `responsive-audit.md` | Oficina / QA |
| 84 FK sin índice líder (casi todas almacén, tablas chicas) | Aceptado; indexar solo si Query Store lo pide |
| Portal Fase 2: OTP por WhatsApp/SMS, WebAuthn, alcance por oficina en aprovisionamiento | Producto (SSD-21 §11) |
| Archivos > 1500 líneas (backlog de la sección 2) | Mantenibilidad, sin riesgo funcional |

---

### 4c. Cuadre de dinero (2026-12-25)

Ver [AUDITORIA-CUADRE-DINERO.md](AUDITORIA-CUADRE-DINERO.md): el cierre de cajas duplicaba el ingreso a bóveda y los débitos simultáneos sobregiraban (reproducido y corregido con el script #56). Abierto: efectivo por medio y caja de condonaciones (decisión de negocio), caja 29646 y regularización histórica; ver §5-6.

## 5. Hecho (no reabrir)

Tablero Red, ranking/meta, docs as-built, partials endpoints, CobroBloque extract, smokes local/strangler, piloto Azure B1+SQL Basic+contenedor Tesseract+Vercel+semilla (2026-11-23).
