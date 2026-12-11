# Arquitectura — Credito.Modern

**Estado:** as-built (Fuente Única de Verdad) · 2026-12-10  
**Audiencia:** informática / desarrollo  
**Mapa de carpetas:** [ESTRUCTURA.md](ESTRUCTURA.md) · **Cómo se conecta el código:** [COMO-LEER-EL-CODIGO.md](COMO-LEER-EL-CODIGO.md) · **Specs (SSOT / Spec Kit):** [ssd/README.md](ssd/README.md) · [speckit/README.md](speckit/README.md) · índice: [DOCUMENTACION.md](DOCUMENTACION.md)

---

## 1. Vista general

```
┌────────────────────────────────────────┐   ┌──────────────────────────────────────────┐
│  ERP Interno (Cloudflare Workers+Assets)│   │  Portal Clientes PWA (Cloudflare Workers)│
│  Credito.Modern.Web (React+Vite+AntD)  │   │  Credito.Modern.PortalClientes (mobile)  │
│  JWT interno (MAESTRO.Usuario)         │   │  JWT aislado (CREDITO.ClientePortalAcceso)│
└──────────────────┬─────────────────────┘   └────────────────────┬─────────────────────┘
                   │ HTTPS /api/v1/*                              │ HTTPS /api/v1/portal-clientes/*
                   └──────────────────────┬───────────────────────┘
                                          ▼
┌───────────────────────────────────────────────────────────────────────────────────────┐
│  Credito.Modern.Api (.NET 10 Minimal APIs + JWT dual aislado + Tesseract OCR)         │
│  Azure App Service B1 Linux (contenedor GHCR api-credito-ocr) · local Docker :5080    │
└───────────────┬─────────────────────────┬─────────────────────────┬───────────────────┘
                ▼                         ▼                         ▼
          Application               Infrastructure               Domain
          Validation / DTOs         Dapper / SqlClient           (contratos)
                                          │
                                          ▼
                   Azure SQL Standard S1 (20 DTU, BD CREDITO única)
                   usp_* / tablas / usp_FechaBD · Oficinas activas: 1, 4, 5
```

**Convivencia / Cutover:** en local Docker existe proxy strangler (`:9080`) como referencia; en nube el corte de base de datos real se ejecutó vía `.bacpac` el 2026-12-10 en Azure SQL Standard S1 ([SSD-00](ssd/SSD-00-cutover.md), [SSD-22](ssd/SSD-22-proyecciones-y-golive-multisucursal.md)).

---

## 2. Capas .NET

| Proyecto | Responsabilidad |
|----------|-----------------|
| `Credito.Modern.Domain` | Contratos / valores de dominio mínimos |
| `Credito.Modern.Application` | Casos de uso, DTOs, **Validation/** |
| `Credito.Modern.Infrastructure` | Dapper, SQL, integraciones (WhatsApp, etc.) |
| `Credito.Modern.Api` | Endpoints Minimal API, JWT (interno + portal clientes aislado), ProblemDetails |
| `Credito.Modern.Web` | SPA/PWA ERP interno (React + Vite + Ant Design) |
| `Credito.Modern.PortalClientes` | PWA independiente mobile-first para consulta de clientes ([SSD-21](ssd/SSD-21-portal-clientes.md)) |
| `Credito.Modern.Tests` | Tests xUnit de endpoints / contratos |

Dependencias: Api → Application → Domain; Infrastructure implementa Application.

---

## 3. Contrato de negocio

1. La lógica monetaria vive en **SQL (`usp_*`)**. El C# orquesta, valida entrada y mapea errores.
2. Excepción declarada: donde el MVC ya escribía SQL en BL (venta rápida, parte de almacén), el moderno replica esa paridad y lo dice en el SSD del módulo.
3. Reloj de negocio: `CREDITO.usp_FechaBD`.
4. Esquema versionado / snapshot: `db/schema/`.

---

## 3.1 Una base, varias sedes

**Decisión (2026-10-24):** una sola base `CREDITO`. La sucursal no es un servidor.

| Pieza | Modelo |
|-------|--------|
| Física | Un SQL Server (local o Azure). Backup FULL + log. |
| Lógica | `MAESTRO.Oficina` + `OficinaId` en bóveda, caja, crédito, `UsuarioOficina` |
| Central | `Oficina.IndPrincipal` (Huamanga). Fondea, ve la red. |
| Sucursal | Filtro de fila (JWT `vendix:oficina_id` + USP). Autonomía de caja/bóveda, no de datos. |
| Alta de sede | Oficina + bóveda abierta + cajas + `UsuarioOficina`. Sin SQL nuevo. |

No hay una base por sucursal ni un mallado entre sedes. Fondeo (`usp_TransferirBoveda`), cierre gerencial de 19 carteras y un DNI / un login cruzan oficinas en el mismo ledger. Si cae la línea en Pichari, se endurece el enlace y (más adelante) una cola de cobros al mismo SQL; no un Express que «se reconcilia de noche».

Se revisaría el modelo físico solo ante otra RUC, 20+ sedes con reportes pesados, o días enteros offline: réplica de lectura o cola local, no partir el ledger.

---

## 4. Seguridad

| Pieza | Comportamiento |
|-------|----------------|
| Login | `POST /api/v1/auth/login` — Usuario + UsuarioOficina (+ Acceso opcional) |
| Claves | Claro legado o PBKDF2 `$pbk2$` (`UsuarioPasswordHasher`) |
| Access JWT | Claims `vendix:usuario_id`, `vendix:oficina_id`, `vendix:usuario_oficina_id`, roles |
| Refresh | `POST /auth/refresh` + versión de refresh |
| Escrituras | `CajaCreditoWriteGuards`: JWT oficina = body; crédito/caja de esa oficina |
| Menú | `MAESTRO.usp_MenuLst` + `MenuSpaPathResolver` → `ruta`; ACL FE por `ruta` / `EXACT_MENU_ROUTES` |
| Menú (enlace padre-hijo) | Hijo con `MAESTRO.Menu.Referencia` = **`Orden` del padre** (p. ej. REPORTES `30,0`), nunca el `MenuId`. `usp_MenuLst` y `menuTree.tsx` enlazan por Orden; un hijo con `Referencia = MenuId` no se muestra aunque el rol lo tenga en `RolMenu` |
| Production | `AllowDevToken=false`, sin query de menú, rate limit, cliente acceso |

Detalle auth: [SSD-01](ssd/SSD-01-auth-inicio.md).

---

## 5. Validación (calidad 2026)

Capa transversal documentada en [SSD-12](ssd/SSD-12-validacion.md):

| Lado | Ubicación | Rol |
|------|-----------|-----|
| BE | `Application/Validation/*` + `Api/Validation/ProblemResults` | Rechazo 400 RFC 7807 antes del SP |
| FE | `Web/src/validation/formRules.ts` | Reglas Ant Design (required, maxLength, money) |

Reglas compartidas: IDs ≥ 1, montos > 0 (2 decimales), glosa ≤ 250, denominación ≤ 100, documentos PE (DNI/RUC/celular).

---

## 6. Frontend

| Pieza | Detalle |
|-------|---------|
| Stack | React, Vite, TanStack Query, Ant Design, React Router |
| Brand | CrediConfiable / Credix (paneles, tablas, PDF tabular) |
| Auth | Token + oficina de sesión; rutas según menú |
| Proxy local | Ver `run-local.md` / scripts `deploy/` |

---

## 7. Despliegue y ambientes

Detalle tabular: [AMBIENTES.md](AMBIENTES.md). Runbooks: [OPS.md](OPS.md).

| Ambiente | Piezas |
|----------|--------|
| Development | `dotnet run` API + `npm run dev` SPA; Swagger on |
| Staging / strangler | Docker compose + nginx `:9080` |
| Production | App Service / IIS + SPA `/app/`; secretos por entorno |

---

## 8. Observabilidad y errores

- Health: `GET /health` (+ SQL si hay connection string).
- Correlation: `X-Correlation-ID` en proxy.
- Errores de validación/negocio: ProblemDetails (`title`, `detail`, status 400/409/422/503).
- No filtrar `ArgumentException.Message` al cliente (convención ProblemResults).

---

## 9. Qué no es esta arquitectura

- No es un segundo motor de cuotas/mora en C#.
- No es copia píxel a píxel de ReportViewer.
- No es microservicios: un API + una SPA + una BD CREDITO.
- No es un SQL por sucursal ni bases que se sincronizan entre sí.
