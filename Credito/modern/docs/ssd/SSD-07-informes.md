# SSD-07 — Informes y reportes

**Estado:** as-built · 2026-09-11 · cobertura informes 2026-09-27 (52/46) · Morosos empresariales 2026-10-07 · **alcance por sede 2026-10-24** · **hub sede + central de riesgos por sede 2026-11-12** · ver [SSD-12](SSD-12-validacion.md)  
**Código:** `/informes/*`, `/reportes/*` · `/api/v1/reportes/*` + `rpt-*` + `/api/v1/morosidad/*` + `/api/v1/cierre-gerencial/*`  
**Fuente legacy:** `ReporteController`, índices `Reporte/Credito`, `CobranzaPagos`, `Almacen`, `Venta`, `MorosidadController`, `CierreGerencialController`  
**Doc de ingeniería:** [CATALOGO-INFORMES-COBERTURA.md](../migration/CATALOGO-INFORMES-COBERTURA.md), [PARIDAD-MOROSIDAD.md](../migration/PARIDAD-MOROSIDAD.md)

## 1. Propósito y actores

Consultar cartera, cobranza, caja, stock y ventas con la misma data que el MVC, exportando CSV/PDF tabulares Credix. Además, morosos empresa y cierre gerencial (ACL por rol admin de red + override opcional de ids).

| Rol | Uso |
|-----|-----|
| Gestor | Cobro diario, morosidad, vencidos de su cartera (oficina JWT; en Central, la sede elegida en el hub) |
| Aprobador / admin / `REPORTE` / `REPORTEPARCIAL` | Índice Reportes → Crédito (`canViewReporteCredito`) |
| Encargado / `REPORTE` de sede | Informes de su oficina vía `RolMenu`; pack gerencial sede (ver [REFORMULACION-REPORTES-CREDITO.md](../migration/REFORMULACION-REPORTES-CREDITO.md)); no cierre/morosos *empresa* salvo override de id |
| Analista | Informes de crédito si el menú lo concede |
| `ADMINISTRADOR` (`PermitirAdministradores`) | `/informes/morosos` y `/informes/cierre-gerencial` — Central ve red o sede; sucursal ve su sede |
| Override `UsuarioConsultaIds` / `UsuarioMetasIds` | Transición legacy: usuarios concretos sin rol admin |

## 2. Alcance

**Entra**

- Hub `/informes` y matriz `/informes/cobertura`
- Índices `/reportes/credito`, `/reportes/cobranza`, `/reportes/almacen`, `/reportes/venta` (tarjetas siguen tokens SSD-19: pie y PDF/XLS no quedan blancos en oscuro)
- Pantallas `/informes/*` con JSON + CSV + PDF (mismos `usp_*` que el RDLC)
- Visor JWT `/reportes/visor?path=` (blob de la API, no ReportViewer)
- Central de riesgo por sede (CSV/PDF/TXT; `regenerar` recalcula el snapshot de la sede/periodo)
- **Morosos empresariales** `/informes/morosos` → `CREDITO.usp_MorosidadEmpresa` + Excel ClosedXML
- **Cierre y metas gerenciales** `/informes/cierre-gerencial` → `usp_ObtenerAvanceMetasGerenciales` / `usp_ListarMetasGerencialesDefinitivas` / `usp_GuardarMetaGerencialDefinitiva` + Excel ClosedXML

**No entra**

- Impresos de un crédito abierto (plan, estado, movimiento, ficha) → SSD-02
- Informe movimiento bóveda como pantalla tesorería → SSD-04
- Layout píxel a píxel `.rdlc`
- CRUD de comisiones / usuarios → SSD-08
- Snapshot oficial de fin de mes (`usp_GenerarCierreGerencialMensual`) — lo dispara el cierre de bóveda, no esta pantalla

## 3. Paridad MVC

| Legacy | SPA | Observación |
|--------|-----|-------------|
| `Reporte/Credito` | `/reportes/credito` | Menú CREDITO módulo REPORTES |
| `Reporte/CobranzaPagos` | `/reportes/cobranza` | Excel `.xlsx` coloreado |
| `Reporte/Almacen` | `/reportes/almacen` | Stock / anulados / kardex |
| `Reporte/Venta` | `/reportes/venta` | Lista precios + rentabilidad |
| `Morosidad` / `MorosidadController` | `/informes/morosos` | ACL rol admin (+ override ids); menú `MAESTRO` opcional (`2026-12-02-menu-morosos-cierre-gerencial.sql`) |
| `CierreGerencial` | `/informes/cierre-gerencial` | ACL rol admin (+ override ids/metas); mismo script de menú |
| `Dashboard/Admin` | `/inicio` | SSD-01, no Informes |
| Padre REPORTES | — | No se mapea a `/informes` |

Las pantallas de informe **no** llaman `openLegacy*` (helpers quedan por si negocio exige RDLC). Export por defecto: API JWT.

## 4. Contrato de datos

El C# no recalcula cartera ni mora de los `rpt-*`. Cada informe invoca su `usp_Rpt*` / equivalente del `ReporteController`.

| Pieza | Uso |
|-------|-----|
| Catálogo MVC (52) | `GET /api/v1/reportes/catalogo` |
| Matriz cobertura | `GET .../catalogo-cobertura` — 46 `completo-datos`, `soloMvc = 0`, ≥6 `parcial`, 5 adicionales API, 3 `json-texto` |
| `CredixLegacyReportCatalog` | Título y columnas PDF (tildes normalizadas) |
| Tres JSON `{ texto }` | Resumen ingreso caja, tipo cuenta, cuenta bóveda (sin CSV/PDF de filas) |
| `CREDITO.usp_CentralRiesgoGenerar` | `@OficinaId, @Anio, @Mes, @Regenerar`: cache y lectura filtrados por sede (2026-11-12). Script `deploy/sql/2026-11-12-usp-central-riesgo-generar-por-sede.sql` ([README Azure](../../deploy/sql/README-2026-11-08-AZURE.md)) |
| `CREDITO.usp_MorosidadEmpresa` | Morosos empresa; `@OficinaId` opcional. Sucursal: la API fuerza JWT. Central: null = red o la sede elegida. Script `deploy/sql/2026-10-07-usp-morosidad-empresa.sql` |
| `CREDITO.usp_ObtenerAvanceMetasGerenciales` | Avance por `@Periodo` + `@OficinaId`. Sucursal: una llamada. Central: una por sede activa (o `sedeId`) y el C# sella `Oficina`. Periodo pasado sin CER (THROW 53031) → respuesta vacía con `aviso`, no 409 genérico. Sin filas no se etiqueta «cierre oficial». Excel sin datos → 409 con detalle (no 404) |
| `CREDITO.usp_ListarMetasGerencialesDefinitivas` | 19 carteras de la empresa. Sucursal / sede: se filtra por `UsuarioOficina` en C# |
| `CREDITO.usp_GuardarMetaGerencialDefinitiva` | Upsert por analista/periodo. Sucursal no puede guardar `UsuarioId` de otra sede |

## 5. API y SPA

| Método y ruta | Política | Pantalla |
|---------------|----------|----------|
| `GET /api/v1/reportes/catalogo`, `politica-exportacion`, `catalogo-cobertura` | `CreditoUser` | `/informes/cobertura` |
| `GET /api/v1/credito/rpt-*` (JSON/CSV/PDF) | `CreditoUser` (sucursal = oficina JWT; Central puede pasar otra `oficinaId`) | `/informes/*`, índice crédito |
| `GET /api/v1/credito/central-riesgo-generar` (+ `-csv`, `-pdf`, `-txt`) | `CreditoUser`; `oficinaId`, `anio`, `mes` obligatorios; `regenerar` opcional | `/informes/central-riesgo`; archivo `DM007898_O{sede}_{AAAAMM}` |
| `GET /api/v1/ventas/rpt-*` | `CreditoUser` | Índice venta |
| `GET cobranza-pagos` Excel | `CreditoUser` | `/reportes/cobranza` |
| `GET /api/v1/morosidad/permisos` | `CreditoUser` | Menú / hub (ACL) |
| `GET /api/v1/morosidad/empresa` | `CreditoUser` + ACL Morosidad | `/informes/morosos` |
| `GET /api/v1/morosidad/excel` | `CreditoUser` + ACL Morosidad | Export XLSX (mismo `@OficinaId` efectivo) |
| `GET /api/v1/cierre-gerencial/permisos` | `CreditoUser` | Menú / hub (ACL) |
| `GET /api/v1/cierre-gerencial/avance` | `CreditoUser` + ACL consulta | `/informes/cierre-gerencial` (`sedeId` solo honrado en Central) |
| `GET /api/v1/cierre-gerencial/metas` | `CreditoUser` + ACL consulta | Metas definitivas |
| `POST /api/v1/cierre-gerencial/metas` | `CreditoUser` + ACL metas | Guardar (acotado a sede si no es Central) |
| `GET /api/v1/cierre-gerencial/excel` | `CreditoUser` + ACL consulta | Export XLSX del avance visible |

Política de export (catálogo): fase `pdf-tabular-completo` (cada `-csv` tiene `-pdf`). Motor RDLC idéntico = `layout-rdlc-fase4-opcional`.

## 6. Seguridad

- Hub `/reportes/credito` habilita `/informes/*` (`HUB_CHILDREN`), **excepto** rutas exactas con ACL extra.
- `/informes/morosos` y `/informes/cierre-gerencial` están fuera del hub de reportes (`INFORMES_ACL_EXCLUSIONS`). Hace falta ítem de menú con `ruta` o `extraAllowedPaths` tras los `GET .../permisos`.
- Desde Morosos: un crédito en mora → `/credito/consulta?creditoId=`; varios → `/credito/consulta/persona/{id}` (ya no pasa por `/credito/persona`).
- Alcance de datos (2026-10-24): `IndPrincipal` = Central. Sucursal ignora `oficinaId`/`sedeId` del query y usa el JWT. Central honra el filtro o ve la red. No se ensancha RoleHome ni las listas ACL.
- Cobranza / cobro diario / morosidad gestor (004): el rol ADMIN/APROBADOR/REPORTEPARCIAL **en sucursal** ya no abre otra oficina ni “todas”. Solo Central conserva el combo. Spec Kit [004-alcance-red](../speckit/004-alcance-red/spec.md).
- **Hub `/reportes/credito` — Central sede (2026-11-12 / 2026-12-02):** Central ve **una** toolbar «Sede a consultar» (`oficinaConsulta`; sin elegir usa la oficina del JWT). Gestores vía `GET /usuarios/reporte-gestores?oficinaId=` acotados a esa sede. Sucursal no ve selector y queda en su JWT. Catálogo reformulado: [REFORMULACION-REPORTES-CREDITO.md](../migration/REFORMULACION-REPORTES-CREDITO.md).
- **Invariante filtro analista/gestor (operativo + informes):** toda pantalla que filtre por analista/gestor usa `GestorSelect` + `GET /usuarios/reporte-gestores` (hook `useGestoresSedeCatalogo`, misma `queryKey`). **Prohibido** armar el combo solo desde filas del listado (tareas/morosos/cobranza vacíos → combo vacío). Aplica a Tareas, Control cobranza diaria, Morosos empresa e informes del hub.
- **Pantallas hijas:** «Ver pantalla» envía `oficinaId` + filtros de la tarjeta (`screenSearchParams`); cada `/informes/*` toma la sede con `resolveInformeOficinaId` (`utils/informeUrlParams.ts`: query `oficinaId`/`pOficinaId`, si no JWT). La API revalida: sucursal con otra `oficinaId` → 403; Central puede cruzar sede.
- **Central de riesgo:** snapshot, CSV/PDF/TXT y `regenerar` acotados a la sede/periodo. El deploy exige `2026-11-12-usp-central-riesgo-generar-por-sede.sql` (`deploy/scripts/smoke-db-gate.ps1` lo verifica).
- **Morosos / Cierre gerencial:** usan `useEsCentral` y muestran una «Acción sugerida» (decision hint) según sede/red. Siguen detrás de ACL; el hub no los abre.
- Índice crédito además filtra roles (`reporteCreditoAccess.ts`).
- Padre REPORTES no concede el hub.
- PDF sin Bearer → 401 (`reportpdfendpointsunauthorizedtests`).

## 7. Criterios de aceptación

> **Documentación / código:** criterios y paridad sede/PDF listos al **2026-11-12** (hub con sede, central de riesgo por oficina, URL `oficinaId`, tokens Credix). Las casillas siguen abiertas a propósito: registran **evidencia de ejecución** en Development/preprod (smoke con JWT real), no huecos de implementación. No marcarlas en docs hasta correr el smoke de la §9.

- [ ] Ítem Reportes → Crédito abre `/reportes/credito`; Dashboard → `/inicio`.
- [ ] Un informe de cartera (p. ej. cobro diario) lista filas del `usp_*` y descarga PDF Credix con título legible.
- [ ] `/informes/cobertura` muestra 52 del catálogo, 46 completo-datos y `soloMvc = 0`.
- [ ] Gestor sin rol de índice crédito no ve cajas de admin/aprobador que el MVC ocultaba.
- [ ] `/reportes/visor` abre el PDF de la API, no IIS ReportViewer.
- [ ] Tres resúmenes `{ texto }` no ofrecen CSV/PDF de grilla.
- [ ] `ADMINISTRADOR` (o id en override) ve Morosos; analista sin ACL no.
- [ ] `/informes/morosos` lista filas de `usp_MorosidadEmpresa` y exporta Excel del rango.
- [ ] Sucursal en Morosos / Cierre solo ve su sede; Central ve la red y puede acotar.
- [ ] Sucursal no guarda metas de analistas que no están en su `UsuarioOficina`.

## 8. Desviaciones

- 2026-09-10 — PDFs tabulares: catálogo por título (tildes) y layout usable ([BITACORA](../migration/BITACORA-DESVIACIONES.md))
- 2026-10-07 — Morosos empresariales: módulo ACL + SP (ver [PARIDAD-MOROSIDAD](../migration/PARIDAD-MOROSIDAD.md))
- **2026-10-24 — alcance por sede:** Morosos y Cierre gerencial dejan de pedir toda la red desde sucursal. No se inventa USP ni se toca el cierre mensual oficial ([BITACORA](../migration/BITACORA-DESVIACIONES.md)).
- **2026-10-24 — 004 cobranza:** sucursal con rol de reporte ya no consulta la red. Los ~28 informes con oficina oculta eran JWT-only; desde 2026-11-12 Central entra a otra sede vía hub / `oficinaId` en la URL (sucursal sigue en su JWT).
- **2026-11-12 — Central de riesgos por sede + hub sede:** usp, API y archivo `DM007898_O{sede}_{periodo}`; «Ver pantalla» conserva sede y filtros; Morosos/Cierre con decision hints ([BITACORA](../migration/BITACORA-DESVIACIONES.md)).

Producto: PDF Credix ≠ píxel RDLC. `VITE_LEGACY_ORIGIN` solo si negocio lo pide.

## 9. Pruebas y evidencia

- API: `reportescatalogocoberturaendpointtests` (52 / **46** completo-datos / soloMvc 0), `reportesexportpoliticaendpointtests`, `credixlegacyreportcatalogtests`, `rpt*` endpoint/CSV/PDF por informe, `morosidadendpointtests`
- SPA: `resolvespapathfrommenuitem.test.ts` (CREDITO/COBRANZA/VENTA REPORTES), `menuRouteAccess.test.ts` (morosos solo con `extraAllowedPaths`)
- Smoke: índice crédito → PDF; cobertura; un informe de caja y uno de almacén; Morosos con usuario ACL; Central: elegir sede en `/reportes/credito` → «Ver pantalla» conserva la sede; Central de riesgo con `regenerar` en dos sedes

## 10. Go-live

Listo en Development para la operación diaria. Cutover: comparar un PDF Credix vs RDLC con negocio; retirar `VITE_LEGACY_ORIGIN` cuando firmen el tabular. En Azure con bak 2026-09-22, confirmar que existe `CREDITO.usp_MorosidadEmpresa` (ya venía en el bak).
