# Anexo de sustentación técnica (jurado / especialistas)

**Fecha de evidencia:** 2026-12-03  
**Propósito:** material **verificable** para defender el informe ante jurado (no relleno).  
**Regla:** todo con fuente en repo/código/git/docs. Lo no verificable se marca y se indica cómo obtenerlo.

---

## 0. ¿Es necesario para sustentar? (análisis)

| Entregable | ¿Necesario ante jurado especialista? | Decisión |
|-------------|--------------------------------------|----------|
| **ER núcleo** (crédito, caja, bóveda, oficina, usuario, menú) | **Sí.** Preguntan “¿dónde vive OficinaId?” y “¿cómo se relaciona cuota–caja?” | **Hecho** (Mermaid abajo, FK de `db/schema/`) |
| **Mermaid de flujos clave** (JWT, cobro, fondeo, strangler) + SSD-18 | **Sí.** Demuestran dominio del as-built, no solo pantallas | **Hecho** |
| **Mapeo menú legado → SPA** | **Sí.** Es la prueba de la migración Strangler por rebanadas | **Hecho** (`MenuSpaPathResolver`) |
| **Build + test con resultado real** | **Sí.** Especialistas piden evidencia de calidad, no solo prosa | **Hecho** (API + SPA; ver §5) |
| **SQL aplicado en Azure al 100 %** | **Sí para honestidad**, pero **no se puede afirmar** sin `sqlcmd` a Azure | **Checklist + script** `verificar-sql-azure.sql`; lotes documentados en SSD-00 / README Azure |
| ER de *todas* las 100+ tablas / Mermaid de *cada* subflujo | **No.** Saturation; el jurado valora núcleo + SSD-18 | Apuntar a `db/schema/` y SSD-18 |

**Mensaje al jurado:** el sistema es candidato a go-live; el **cutover corporativo no está firmado**; el piloto Azure está documentado; hay **1 hallazgo** de snapshot de esquema corregido en esta pasada (huella WebAuthn).

---

## 1. Modelo entidad-relación (núcleo) — FK reales

*Fuente: comentarios FK en `Credito/modern/db/schema/tables/*.sql` (snapshot).*

```mermaid
erDiagram
  MAESTRO_Persona ||--o| MAESTRO_Cliente : "PersonaId"
  MAESTRO_Persona ||--o{ MAESTRO_Usuario : "PersonaId"
  MAESTRO_Usuario ||--o{ MAESTRO_UsuarioOficina : "UsuarioId"
  MAESTRO_Oficina ||--o{ MAESTRO_UsuarioOficina : "OficinaId"
  MAESTRO_Usuario ||--o{ MAESTRO_UsuarioRol : "UsuarioId"
  MAESTRO_Rol ||--o{ MAESTRO_UsuarioRol : "RolId"
  MAESTRO_Rol ||--o{ MAESTRO_RolMenu : "RolId"
  MAESTRO_Menu ||--o{ MAESTRO_RolMenu : "MenuId"
  MAESTRO_Oficina ||--o{ CREDITO_Credito : "OficinaId"
  MAESTRO_Persona ||--o{ CREDITO_Credito : "PersonaId"
  CREDITO_Producto ||--o{ CREDITO_Credito : "ProductoId"
  CREDITO_Credito ||--|{ CREDITO_PlanPago : "CreditoId"
  CREDITO_MovimientoCaja ||--o| CREDITO_PlanPago : "MovimientoCajaId"
  MAESTRO_Oficina ||--o{ CREDITO_Caja : "OficinaId"
  CREDITO_Caja ||--o{ CREDITO_CajaDiario : "CajaId"
  CREDITO_CajaDiario ||--o{ CREDITO_MovimientoCaja : "CajaDiarioId"
  CREDITO_Credito ||--o{ CREDITO_MovimientoCaja : "CreditoId"
  MAESTRO_Oficina ||--o{ CREDITO_Boveda : "OficinaId"
  CREDITO_Boveda ||--o{ CREDITO_BovedaMov : "Boveda"
  MAESTRO_Usuario ||--o{ MAESTRO_UsuarioHuella : "UsuarioId"
```

**Claves que debes verbalizar en la defensa:**

1. **Una BD `CREDITO`**, muchas sedes = `OficinaId` (no un servidor por sucursal).  
2. `Credito.OficinaId` + JWT `vendix:oficina_id` + guards = aislamiento.  
3. Cuota pagada enlaza `PlanPago.MovimientoCajaId` → `MovimientoCaja` → `CajaDiario` → `Caja.OficinaId`.  
4. Menú vivo: `Rol`–`RolMenu`–`Menu` + `usp_MenuLst` + `MenuSpaPathResolver`.

*Nota.* Elaboración propia a partir de `db/schema/tables` (2026-12-03).

---

## 2. Flujos Mermaid (sustentación)

### 2.1 Autenticación JWT

```mermaid
sequenceDiagram
  participant SPA as SPA /login
  participant API as Credito.Modern.Api
  participant SQL as SQL CREDITO
  SPA->>API: POST /api/v1/auth/login (usuario, clave, oficina)
  API->>SQL: validar usuario + PBKDF2 / migración perezosa
  API->>SQL: usp_MenuLst (oficina + roles)
  API-->>SPA: access JWT + refresh (claims vendix:usuario_id, vendix:oficina_id, …)
  SPA->>API: GET /api/v1/auth/me + menu (Authorization Bearer)
  Note over API,SQL: Reloj de negocio: GET /api/v1/database-time → usp_FechaBD
```

Fuentes: `authendpoints.cs`, `databasetimeprovider.cs`, SSD-01, `ARCHITECTURE.md`.

### 2.2 Cobro de cuota (guards de oficina)

```mermaid
sequenceDiagram
  participant SPA as SPA /caja/diario
  participant API as API cobro
  participant G as CajaCreditoWriteGuards
  participant SQL as usp_PagarCuotas*
  SPA->>API: POST cobro (CajaDiarioId, CreditoId, OficinaId, …)
  API->>G: ValidateJwtOficina / scope crédito-caja
  alt oficina body ≠ claim JWT
    G-->>SPA: 403/400 ProblemDetails
  else OK
    API->>SQL: usp_PagarCuotas / variantes
    SQL-->>API: plan + movimiento
    API-->>SPA: 200 + ticket/PDF Credix
  end
```

Fuentes: `cajacreditowriteguards.cs`, `creditocobrocuotasendpoints.cs`, SSD-03.

### 2.3 Fondeo Central → sucursal / remesa

```mermaid
flowchart LR
  C[Bóveda Central IndPrincipal] -->|usp_TransferirBoveda| S[Bóveda sucursal]
  S -->|remesa inversa mismo USP| C
  JWT[JWT oficina + rol ENCARGADO/ADMIN] --> API[API tesorería]
  API --> USP[usp_TransferirBoveda dual-medio]
```

Fuentes: `2026-11-30-usp-transferir-boveda-dual-medio.sql`, SSD-04, `ARCHITECTURE.md` §3.

### 2.4 Proxy Strangler (reglas reales nginx)

```mermaid
flowchart TB
  U[Usuario] --> NGX[nginx strangler]
  NGX -->|"/api/v1/*, /health, /swagger"| API[Credito.Modern.Api]
  NGX -->|"/app/*"| SPA[SPA dist]
  NGX -->|resto + RDLC export| MVC[Credito/Web MVC 4.8]
```

Fuente literal: `Credito/modern/deploy/nginx/default.conf` (líneas de `location /api/v1/`, `/app/`, upstream MVC).

### 2.5 Flujos por módulo (completos en SSD)

No se duplican aquí todos: **SSD-18** ya tiene Mermaid de originación, clientes, crédito, aprobar, prendario, caja, bóveda, informes, etc.  
Archivo: `Credito/modern/docs/ssd/SSD-18-flujos-modulos.md`.

---

## 3. Mapeo menú legado → SPA (fuente de verdad)

*Fuente canónica:* `Credito.Modern.Application/menus/menuspapathresolver.cs` (`UrlRules` + hubs de módulo).  
*ACL exacta adicional:* `EXACT_MENU_ROUTES` en `menuRouteAccess.ts`.

| URL / patrón legado (MVC) | Ruta SPA | SSD |
|---------------------------|----------|-----|
| `/Home`, `/Home/Index`, `/Dashboard*` | `/inicio` | 01 |
| `/Home/Login` | `/login` | 01 |
| `/Cliente`, `/Cliente/Mantener` | `/clientes` | 05 |
| `/Credito/Creditos`, `/Credito/Consulta` | `/credito/consulta` | 02 |
| `/Credito/Simulador` | `/credito/simulador` | 02 |
| `/CreditoAprobar` | `/credito/aprobar` | 02 |
| `/Tareas` | `/credito/tareas` | 02 |
| `/Condonacion` | `/credito/condonaciones` | 02 |
| `/Credito/Prendario`, `/Prendario` | `/credito/prendario` | 06 |
| `/CajaDiario`, `/Credito/CajaDiario` | `/caja/diario` | 03 |
| `/Caja/Asignar`, `/Saldos`, `/VerificarPagos` | `/caja/asignar`, `/caja/saldos`, `/caja/verificar-pagos` | 03 |
| `/Boveda`, `/Cliente/Boveda` | `/tesoreria/boveda` | 04 |
| Movimiento bóveda (reporte) | `/tesoreria/movimiento-boveda` | 04 |
| `/Usuario`, `/Rol`, `/Oficina` | `/admin/usuarios`, `/admin/roles`, `/mantenimiento/oficinas` | 08 |
| `/Informes`, reportes crédito/almacén/venta/cobranza | `/informes`, `/reportes/*` | 07 |
| Morosos / Cierre gerencial | `/informes/morosos`, `/informes/cierre-gerencial` | 07 |
| `/OrdenVenta`, `/VentaRapida`, `/CanjearPuntos` | `/ventas/...` | 10 |
| `/Entrada` (retirado menú), `/Salida`, `/Transferencia`, Kardex | `/almacen/...` | 11 |
| Caja chica (menú) | **retirado** (`IsRetirado`) | 03 |
| Entrada almacén (menú) | **retirado** | 11 |

Hubs por módulo SQL: CREDITO→`/credito`, CAJA→`/caja`, TESORERIA→`/tesoreria`, REPORTES→`/informes`, etc. (`ModuloHubs`).

**Controladores legado (32):** Almacen, Articulo, Boveda, Caja*, Cliente, Credito*, Dashboard, Home, Oficina, OrdenVenta, Reporte, Rol, Usuario, VentaRapida, … (lista completa en evidencia previa).

---

## 4. SQL versionado y Azure (honestidad al 100 %)

### 4.1 Inventario repo

- **87** archivos en `Credito/modern/deploy/sql/*.sql` (lista en §4.3).  
- **No** se puede afirmar “100 % aplicados en Azure” solo desde Git.

### 4.2 Lo que SÍ está documentado como aplicado / verificado

| Lote / evidencia | Estado documentado | Fuente |
|------------------|--------------------|--------|
| 2026-10-21 PLA + 2026-10-23 índices + rechazo + smoke-cierre **11/11** | Aplicado Azure 2026-10-23 | SSD-00 §7, BITACORA 2026-10-23 |
| Comunicados/agenda 2026-10-21 | Aplicado Azure (SSD-14) | SSD-14 |
| Batch tesorería 2026-11-08 | Runbook Azure | `deploy/sql/README-2026-11-08-AZURE.md` |
| Multisucursal batch 2026-11-07 | Script dedicado Azure | `2026-11-07-AZURE-multisucursal-batch.sql` |
| Huella `2026-12-02-usuario-huella.sql` | **APLICADO** en Azure (checklist 2026-12-05) | portal + `verificar-sql-azure-PORTAL.sql` |
| Checklist objetos clave (13) | **13/13 APLICADO** | mismo script / resultset usuario |
| Cutover preprod `ClaveUsuario` 256 | Casilla **abierta** en SSD-00 §7 | SSD-00 |

### 4.3 Cómo obtener el “100 %” ante el jurado (tú con credencial)

1. Ejecutar `practicas-preprofesionales/verificar-sql-azure.sql` contra Azure SQL.  
2. Pegar el resultset (APLICADO/FALTA) como anexo del expediente.  
3. Para scripts no cubiertos por el checklist, cruzar nombre de objeto del `.sql` con `sys.objects`.

**Frase segura en sustentación:**  
«Hay 87 scripts versionados; los lotes de octubre–noviembre están documentados en SSD-00 y README Azure; la verificación objeto a objeto se realiza con `verificar-sql-azure.sql` y no se afirma cobertura total sin esa corrida.»

### 4.4 Lista completa de scripts (87)

Ver archivo generado / carpeta `Credito/modern/deploy/sql/` (nombres `2026-06-…` a `2026-12-02-usuario-huella.sql`). Incluye batches `*AZURE*`, smoke, índices, multisucursal, huella, menú morosos/cierre.

---

## 5. Build y pruebas (ejecutados 2026-12-03)

| Comando | Resultado | Detalle |
|---------|-----------|---------|
| `dotnet build Credito.Modern.Api -c Release` | **OK** | **0 errores**, 32 advertencias nullable |
| `npm run build` (Credito.Modern.Web) | **OK** | Vite **1,28 s**; PWA precache **255** entries (~3655 KiB) |
| `dotnet test Credito.Modern.Tests -c Release` | Primera corrida: **1046 OK / 1 FAIL** (1047 total) | Hallazgo real de snapshot |
| Misma suite tras fix de schema huella | **1083/1083 OK** (0 errores) | Re-corrida 2026-12-03 |
| `dotnet test … --filter EsquemaContratoTests` tras fix | **2/2 OK** | Snapshot huella alineado |

**Fallo inicial (evidencia real, útil ante jurado):**  
`EsquemaContratoTests.TablasReferenciadasExistenEnElSnapshot` — faltaban `MAESTRO.UsuarioHuella` y `UsuarioHuellaReto` en `db/schema/` tras el feature WebAuthn (`huellacredentialstore.cs`).  

**Corrección aplicada en repo:** `db/schema/tables/MAESTRO.UsuarioHuella.sql` y `…UsuarioHuellaReto.sql` desde `2026-12-02-usuario-huella.sql`. Re-prueba de contrato de esquema: **Correctas 2/2**.

**Cifra a citar (mejor que “centenares”):** **1047** pruebas xUnit ejecutadas en esta corrida (atributos `[Fact]`/`[Theory]` en código ≈ **920**; la expansión de Theories explica el total al correr).

Bundle SPA (muestra): `vendor-antd` ~682 kB, `ConsultaCreditoPage` ~65 kB, `CajaDiarioPage` ~56 kB (gzip menor).

---

## 6. Métricas rápidas para la lámina de defensa

| Métrica | Valor | Fuente |
|---------|-------|--------|
| Endpoints Minimal API | 463 | MapGet/Post/Delete |
| Rutas SPA | 84 | `routes/index.tsx` |
| Scripts SQL versionados | 87 | `deploy/sql` |
| SSD 00–20 | 21 archivos | `docs/ssd/SSD-*.md` |
| Commits autor Eber | 449 (may–dic 2026) | `git log --author=EBER CRISTIAN` |
| Legado | .NET 4.8, MVC 5.3, 32 controllers, 42 RDLC | `Web.csproj` + conteos |
| Piloto costo | ≈ US$18–20/mes B1+SQL Basic | `AZURE-PILOTO-BASIC.md` |
| Cutover | Docs OK · firma operativa pendiente | SSD-00 |

---

## 7. Qué llevar impreso / en USB el día de la sustentación

1. Este anexo + `EVIDENCIAS-PARA-INFORME.md`.  
2. Resultado de `verificar-sql-azure.sql` (si alcanzaste a correrlo).  
3. Capturas lado a lado (§5 de evidencias): login, consulta, caja, bóveda.  
4. `SSD-18` y Figura strangler/capas.  
5. Datos de carátula: supervisor, periodo, DNI (fuera del repo).

---

*Fin del anexo de sustentación. Complementa el informe APA; no lo reemplaza.*
