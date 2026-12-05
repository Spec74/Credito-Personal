# Evidencias verificables para el informe (análisis del prompt Claude)

**Fecha de verificación:** 2026-12-03  
**Rama de trabajo:** `Eber-migracion`  
**Regla:** solo datos del repo / git / docs. Sin secretos. Sin inventar.

---

## 0. Análisis del prompt (qué sirve y qué no)

El prompt de Claude es **demasiado amplio** para “completar el informe”. Mezcla tres cosas distintas:

| Tipo | Ejemplos del prompt | Utilidad real para el informe UNSCH |
|------|---------------------|--------------------------------------|
| **A. Huecos de expediente** | supervisor, periodo, DNI, horas, constancia | **Crítico.** Sin esto no cierra la carátula. |
| **B. Cifras citables con fuente** | endpoints, rutas SPA, LOC, tests, 87 SQL, 21 SSD, commits, Azure SKU | **Muy útil.** Endurece Tablas 1–9 y Cap. IV–V. |
| **C. Investigación “enciclopedia”** | ER completo, secuencia Mermaid de todos los flujos, mapeo *todo* el menú legado→moderno, build/test en vivo, “qué SQL está aplicado en Azure”, cronograma día a día | **Baja prioridad.** Ya está cubierto a nivel as-built en `ARCHITECTURE.md`, SSD-00…20, SSD-18 y el informe; o requiere Azure/login que el agente no tiene. |

**Actualización sustentación (2026-12-03):** para jurado especialista **sí** se generó el paquete técnico completo en  
`ANEXO-SUSTENTACION-TECNICA.md` (ER Mermaid, flujos JWT/cobro/fondeo/strangler, mapeo menú `MenuSpaPathResolver`, build/test reales, checklist SQL Azure + `verificar-sql-azure.sql`).  
ER de *todas* las tablas y “SQL Azure 100 % sin sqlcmd” siguen siendo innecesarios / no afirmables.

**No regenerar** el `.docx` desde aquí; solo evidencia + anexo.

---

## Resumen ejecutivo (10 líneas)

1. **87 scripts** en `Credito/modern/deploy/sql/*.sql` → **CORRECTO** (conteo 2026-12-03).  
2. **21 archivos** `SSD-00`…`SSD-20` → **CORRECTO**; aparte existen `README.md` + `SPEC-TEMPLATE.md`.  
3. “Centenares de casos” → **CORRECTO pero impreciso**: hay **920** atributos `[Fact]`/`[Theory]` en `Credito.Modern.Tests` y **248** archivos `*.test.*` / `*.spec.*` en la SPA (Vitest). Mejor citar **920** métodos de prueba API.  
4. **463** mapeos Minimal API (`MapGet` 304 + `MapPost` 157 + `MapDelete` 2); **84** `<Route path=` en la SPA.  
5. Aporte git (autor `EBER CRISTIAN…`): **449** commits en el historial consultado; primer **2026-05-26**, último **2026-12-02**; `shortlog --all` muestra **501** (incluye más refs).  
6. Legado: **.NET Framework 4.8**, ASP.NET MVC **5.3**, ReportViewer **15**, **32** controladores, ~**300** acciones, **52** `.cshtml`, **42** `.rdlc`, capa BL `ITB.VENDIX.BL` (**63** `.cs`).  
7. Tablero Red **403** en sucursal y `CajaCreditoWriteGuards` → **CORRECTO** (código + smoke).  
8. `usp_FechaBD` + Dapper en Infrastructure → **CORRECTO**.  
9. Nube: B1 + SQL Basic ≈ **US$18–20/mes** documentado; Cloudflare costo → **NO ENCONTRADO**.  
10. **SQL Azure (checklist portal, 2026-12-05):** **13/13 APLICADO** (`verificar-sql-azure-PORTAL.sql` en `sql-credito-basic` / DB `CREDITO`: ClaveUsuario 256, PLA, comunicados, rechazo, prenda, OficinaMedioPago, resumen bóveda, cerrar cajas, central riesgo, TransferirBoveda, UsuarioHuella/Reto, usp_FechaBD). **Aún falta expediente:** supervisor, periodo, DNI, horas, constancia; capturas lado a lado.

---

## SECCIÓN 1. Línea base del sistema legado

### Versiones (fuente: `Credito/Web/Web.csproj`)

| Pieza | Valor | Fuente |
|-------|-------|--------|
| .NET Framework | **v4.8** | `TargetFrameworkVersion` |
| ASP.NET MVC | **5.3.0** | `Microsoft.AspNet.Mvc` |
| ReportViewer | **15.0** (paquete `150.1652.0`) | referencias `Microsoft.ReportViewer.*` |
| Capas | Web + `ITB.VENDIX.BL` + `ITB.VENDIX.DA` + `ITB.VENDIX.BE` | `*.csproj` en `Credito/` |

### Inventario (conteos 2026-12-03)

| Ítem | Conteo | Cómo se midió |
|------|--------|----------------|
| Controladores `*Controller*.cs` | **32** | `Credito/Web` |
| Acciones (~`ActionResult`) | **~300** | `Select-String` en controladores |
| Vistas `.cshtml` | **52** | `Credito/Web` |
| Informes `.rdlc` | **42** | `Credito/Web` |
| Clases `.cs` en BL | **63** | `Credito/ITB.VENDIX.BL` |
| Clases `.cs` en DA | **126** | `Credito/ITB.VENDIX.DA` |
| Scripts versionados modernos | **87** | `Credito/modern/deploy/sql/*.sql` |
| SQL de esquema snapshot | **200** archivos `.sql` bajo `db/schema/` | no todos son `usp_*` sueltos |

**Vacíos:** inventario exacto de *todos* los `usp_*` en la BD productiva (no solo snapshot) → requiere consulta SQL a Azure/on-prem → **NO ENCONTRADO aquí**.

### Multisucursal en el legado (implícita / por sesión)

El legado **sí** conoce oficina, pero vía **sesión / global**, no JWT ni guards HTTP modernos:

| Evidencia | Archivo |
|-----------|---------|
| Menú por `OficinaId` de sesión | `ITB.VENDIX.BL/Maestro/MenuBL.cs` — `VendixGlobal<int>.Obtener("OficinaId")` |
| Caja/bóveda por oficina de sesión | `BovedaMovBL.cs` — `VendixGlobal.GetOficinaId()` |
| Ventas con `OficinaId` | `OrdenVentaBL.cs` — `VendixGlobal.GetOficinaId()` |
| Entidad oficinas / UsuarioOficina | `OficinaBL.cs`, `UsuarioOficinaBL.cs` |

**Limitación documentable:** acoplamiento MVC+BL+sesión; sin API REST pública; informes RDLC en proceso WebForms; UX fija. El moderno hace explícito el aislamiento con claims `vendix:oficina_id` + `CajaCreditoWriteGuards`.

### Tabla módulo legado → moderno (núcleo; no “todo el menú”)

| Módulo | Controlador legado | Ruta SPA | Prefijo API típico | SSD | Estado |
|--------|-------------------|----------|--------------------|-----|--------|
| Auth / home | `HomeController` | `/login`, `/inicio` | `/api/v1/auth/*` | SSD-01 | Hecho |
| Crédito | `CreditoController`, `CreditoAprobarController`, `TareasController`, `CondonacionController` | `/credito/*` | `/api/v1/credito/*` | SSD-02 | Hecho |
| Caja | `CajaDiarioController`, `CajaController`, `CajaChicaController`, `SaldosController`, `VerificarPagosController` | `/caja/*` | `/api/v1/cajas/*` (+ crédito caja) | SSD-03 | Hecho |
| Bóveda | `BovedaController` | `/tesoreria/boveda` | endpoints bóveda bajo crédito/tesorería | SSD-04 | Hecho |
| Clientes | `ClienteController` | `/clientes` | `/api/v1/clientes/*` | SSD-05 | Hecho |
| Informes | `ReporteController`, `CierreGerencialController` | `/informes/*` | reportes + cierre-gerencial | SSD-07 | Hecho |
| Admin | `UsuarioController`, `RolController`, `OficinaController` | `/admin/*` | usuarios/roles | SSD-08 | Hecho |
| Ventas / almacén | `OrdenVentaController`, `VentaRapidaController`, `AlmacenController`, … | `/ventas/*`, `/almacen/*` | `/api/v1/ventas`, `/almacen` | SSD-10/11 | SPA hecha; menú oficina 1 no los prioriza |
| Cutover | — | proxy nginx | — | SSD-00 | Docs listos; corte **no** firmado |

**Fuentes:** listado de controladores `Credito/Web`; `docs/ssd/README.md`; `routes/index.tsx`.  
**Vacíos:** mapeo 1:1 de *cada* acción MVC ↔ endpoint → no necesario para APA; ya está por módulo en SSD.

---

## SECCIÓN 2. Métricas del sistema moderno

### LOC aproximado (`cloc` NO ENCONTRADO; conteo PowerShell de líneas)

| Proyecto | Líneas | Extensión |
|----------|--------|-----------|
| Credito.Modern.Api | **36 507** | `.cs` |
| Credito.Modern.Application | **19 609** | `.cs` |
| Credito.Modern.Domain | **95** | `.cs` |
| Credito.Modern.Infrastructure | **30 948** | `.cs` |
| Credito.Modern.Tests | **15 720** | `.cs` |
| Credito.Modern.Web `src/` | **82 808** | `.ts`/`.tsx` |

**Stack declarado:** API `net10.0`; SPA React **19**, Ant Design **6**, Vite **8** (`*.csproj` / `package.json`).

### API y SPA

| Métrica | Valor | Fuente |
|---------|-------|--------|
| Endpoints Minimal API | **463** | `MapGet`/`MapPost`/`MapDelete` en `Credito.Modern.Api` |
| Rutas SPA `<Route path=` | **84** | `Credito.Modern.Web/src/routes/index.tsx` |
| Router | `BrowserRouter` (no `createBrowserRouter`) | `main.tsx` |

### Pruebas

| Suite | Conteo / nota | Fuente |
|-------|---------------|--------|
| xUnit `[Fact]`/`[Theory]` | **920** | `Credito.Modern.Tests/**/*.cs` |
| Archivos Vitest/spec SPA | **248** | `*.test.*` / `*.spec.*` bajo Web |
| Historial documentado | 714 → 738 → **812** (2026-09-27) | `SSD-00` §8 |
| Salida *en vivo* `dotnet test` / `npm test` hoy | **NO EJECUTADO en esta pasada** | Correr localmente si quieres pegar log |
| Cobertura % | **NO ENCONTRADO** como artefacto fijo en repo | |

### Scripts SQL

- **Total versionados:** **87** en `deploy/sql/`.  
- **Aplicados en Azure (parcial, documentado):** lote 2026-10-23 en SSD-00 §7 (smoke-cierre, índices, rechazo, etc.).  
- **Lista completa aplicado vs pendiente en Azure:** **NO ENCONTRADO** (hace falta bitácora DBA / consulta `sys`).

### Catálogo SSD 00–20 (estado documental, `docs/ssd/README.md`)

| Id | Estado real (doc) |
|----|-------------------|
| SSD-00 | **Parcial** — corte no firmado |
| SSD-01…12, 14, 15, 18, 19, 20 | As-built / hecho (código según README) |
| SSD-13, 16 | Spec de cambio (sin código completo) |
| SSD-17 | Change / Spec Kit |

**Fuentes consultadas:** `ssd/README.md`, glob `SSD-*.md` = 21.  
**Vacíos:** fechas “última edición” archivo a archivo → opcional (`git log -1 -- path`).

---

## SECCIÓN 3. Aporte como practicante (git)

| Campo | Valor | Comando / fuente |
|-------|-------|------------------|
| Autor en shortlog | `EBER CRISTIAN SULCA PAREDES` (**501** con `--all`) | `git shortlog -sn --all` |
| Commits con filtro autor | **449** | `git log --author="EBER CRISTIAN"` |
| Primer commit | **2026-05-26** | idem `--format=%ad --date=short` |
| Último commit | **2026-12-02** | idem |
| Otros autores (contexto) | Yanshu 67, RichardZC 64, Richard Zapata 50 | shortlog |

### Intensidad por semana ISO 2026 (commits del autor)

| Semana | Commits | Lectura para cronograma |
|--------|---------|-------------------------|
| 21–26 (may–jun) | 5+3+2+2 | Arranque / versiones tempranas (*evidencia git*) |
| 36–39 (sep) | 7+22+28+5 | Aceleración migración (*evidencia git*) |
| 40–44 (oct) | 61+19+45+33+72 | Pico implementación (*evidencia git*) |
| 45–48 (nov–dic) | 26+23+67+29 | Multisucursal, UX, SSD, nube, informe (*evidencia git*) |

**Cómo armar el cronograma del informe:** agrupa esas semanas en fases (levantamiento → strangler/API-SPA → multisucursal/bóveda → UX/SSD-19/20 → piloto Azure → informe). Marca **evidencia en git**. No inventes días sin commit.

**Diferencia “yo vs ya existía”:** el shortlog muestra trabajo previo/paralelo de RichardZC / Richard Zapata / Yanshu. Lo seguro es decir: *migración Credito.Modern y docs SSD bajo rama `Eber-migracion`, con 449+ commits propios*, sin atribuirte el 100 % histórico del monolito.

**Fuentes:** git. **Vacíos:** PRs GitHub numerados → `gh pr list` si quieres; no bloquea APA.

---

## SECCIÓN 4. Arquitectura (solo punteros; no re-dibujar todo)

| Diagrama pedido por Claude | ¿Hace falta regenerarlo? | Fuente ya existente |
|----------------------------|--------------------------|---------------------|
| ER núcleo | No para el informe | `db/schema/` + Figuras/tablas del informe |
| Secuencia JWT | Resumen en ARCHITECTURE / SSD-01 | `authendpoints`, claims `vendix:*` |
| Cobro cuota + guards | SSD-03 + `CajaCreditoWriteGuards` | API auth guards |
| Fondeo/remesa | `usp_TransferirBoveda` + SSD-04 | scripts 2026-11-06/30 |
| Proxy strangler | nginx | `deploy/nginx/default.conf`: `/api/v1`,`/health`→API; `/app/`→SPA; resto→MVC |
| Flujos SSD-18 | Ya Mermaid | `docs/ssd/SSD-18-flujos-modulos.md` |

**Utilidad:** citar estas rutas en *Nota.* de figuras; no pedir a Claude que “invente” Mermaid nuevo.

---

## SECCIÓN 5. Antes / después (para que tomes capturas)

| Pantalla | Legado (MVC) | Moderno (SPA) | Rol sugerido (sin claves) |
|----------|--------------|---------------|---------------------------|
| Login | `/Home/Login` | `/login` (prod: `/app/login`) | cualquier usuario de prueba oficina |
| Inicio | dashboard layout | `/inicio` | analista / encargado |
| Consulta crédito | `Credito/*` | `/credito/consulta` | ANALISTA / CAJA |
| Caja diario | `CajaDiario` | `/caja/diario` | CAJA |
| Bóveda | `Boveda` | `/tesoreria/boveda` | ENCARGADO / admin sede |
| Clientes | `Cliente` | `/clientes` | ANALISTA |
| Informes | `Reporte` | `/informes` | REPORTE / ADMIN |
| Apariencia (solo moderno) | — | `/configuracion/apariencia` | cualquier |
| Tablero Red | — / consolidado | dashboard admin red | solo **Central**; sucursal → 403 |

### Solo en moderno (evidencia de archivo)

| Capacidad | Evidencia |
|-----------|-----------|
| Apariencia / tema AA | `AparienciaPage.tsx`, SSD-19 |
| Onboarding SSD-20 | SSD-20, bitácora 2026-12-02 |
| WebAuthn huella | `huellaauthendpoints.cs`, `2026-12-02-usuario-huella.sql` |
| Rate limit login/refresh | `hostsecurityextensions.cs` |
| ProblemDetails | `Validation/problemresults.cs` |
| Validación FE/BE | SSD-12, `Application/Validation`, `formRules.ts` |
| PBKDF2 | `usuariopasswordhasher.cs`, script `2026-09-10-usuario-clave-pbkdf2.sql` |

---

## SECCIÓN 6. Calidad, seguridad y cutover

| Tema | Estado | Fuente |
|------|--------|--------|
| Smoke API | Script existe; valida health, 401, JWT, Tablero Red 200/403 | `deploy/scripts/smoke-local-api.ps1` |
| Smoke proxy | Idem vía `:9080` | `smoke-strangler-proxy.ps1` |
| Último resultado *pegado hoy* | **NO RE-EJECUTADO** | SSD-00 registra OK Development 2026-09-11 y piloto 2026-09-23 |
| Cutover SSD-00 | Docs **completos**; casillas operativas **abiertas** (piloto un día, rollback ensayado, login preprod sin dev/token, etc.) | `SSD-00-cutover.md` §7 |
| Quién firma el corte | Negocio + informática (doc); **nombre firmante NO ENCONTRADO** | |

Riesgos abiertos típicos a citar: cutover no firmado; MVC aún alcanzable por URL directa hasta redirects; ventas/almacén fuera de menú vivo oficina 1.

---

## SECCIÓN 7. Nube y costos

| Recurso | Valor documentado | Fuente |
|---------|-------------------|--------|
| RG | `rg-credito-basic` | `AZURE-PILOTO-BASIC.md` |
| Región | West Central US (SQL Central US) | idem |
| App Service | **Basic B1** Linux · `api-credito-ocr` | idem |
| SQL | **DTU Basic** (5 DTU, máx. 2 GB) | idem |
| Costo lista | **≈ US$18–20/mes** B1+SQL Basic | §7 del mismo doc |
| Presupuesto alerta | US$50 (40%/100%) | idem |
| SPA CF | `credito-personal.sulcaparedescristian.workers.dev` | docs |
| SPA Vercel | `credito-personal.vercel.app` | docs |
| Costo Cloudflare | **NO ENCONTRADO** | |
| Workflows | `credito-modern-quality.yml`, `publish-api-container.yml`, `deploy-api-credito-basic.yml`, `eber-migracion_crediconfiable-api.yml` | `.github/workflows/` |

Variables: solo nombres en `deploy/.env*.example` (no pegar valores).

---

## SECCIÓN 8. Empresa y expediente

### Lo que sí está en docs

| Dato | Fuente |
|------|--------|
| Marca CrediConfiable / Credix | `index.html`, `MANUAL-USUARIO-POR-ROL.md` |
| Oficinas citadas | Huamanga (Central), Pichari, Huanta, Andahuaylas (plan) | GLOSARIO / plan multisucursal |
| Roles | ANALISTA, CAJA, APROBADOR, ENCARGADO, ADMINISTRADOR, LECTURA, REPORTE, … | manual por rol |

### Lo que DEBES pedir al supervisor (NO ENCONTRADO en repo)

1. Nombre completo y cargo del **supervisor en la empresa**  
2. **Periodo** exacto (fecha inicio – fin)  
3. **Horas** totales / créditos de prácticas  
4. **DNI** del estudiante (para carátula)  
5. **Constancia** / evaluación firmada  
6. (Opcional) permiso escrito para capturas anonimizadas del legado en producción  

---

## SECCIÓN 9. Verificación de afirmaciones del informe

| Afirmación | Veredicto | Evidencia |
|------------|-----------|-----------|
| 87 scripts en `deploy/sql/` | **CORRECTO** | conteo = 87 |
| 21 archivos SSD (00–20) | **CORRECTO** | 21 `SSD-*.md` |
| “Centenares de casos de prueba” | **CORRECTO / impreciso** | preferir **920** `[Fact]`/`[Theory]` |
| Tabla 9 URLs Azure/CF/Vercel | **CORRECTO** (docs piloto) | `AZURE-PILOTO-BASIC.md`, Cloudflare docs |
| Tablero Red 403 sucursal | **CORRECTO** | `dashboardadminendpoints.cs` + smoke |
| `CajaCreditoWriteGuards` | **CORRECTO** | `Auth/cajacreditowriteguards.cs` |
| `usp_FechaBD` reloj de negocio | **CORRECTO** | `databasetimeprovider.cs` |
| Dapper en Infrastructure | **CORRECTO** | 181 archivos `using Dapper` |
| “Todos los SQL ya aplicados en Azure” | **NO VERIFICABLE** | solo lotes parciales en SSD-00 |
| Tablas 1, 2, 5, 8 (comparativos / backlog) | **CORRECTO a nivel as-built** | alinear redacción a SSD README; no son inventarios línea a línea del menú |

---

## Qué meter ya en el informe (prioridad)

1. Sustituir “centenares” por **920 métodos de prueba** (y mencionar 248 specs FE si quieres).  
2. Citar métricas: **463** endpoints, **84** rutas SPA, LOC por capa, **449** commits (may–dic 2026).  
3. Dejar explícito: cutover **candidato**, **no firmado**.  
4. Costo piloto **US$18–20/mes** (fuente Azure doc).  
5. Completar carátula con datos del supervisor (fuera del repo).  
6. Capturas §5 (tú en navegador).  

## Qué NO gastar tiempo pidiendo a Claude

- Regenerar ER/Mermaid que ya están en SSD-18 / figuras.  
- “Lista completa usp_* de producción” sin acceso SQL.  
- Re-ejecutar builds solo para rellenar el prompt (hazlo si el asesor pide log adjunto).  
- Cronograma diario inventado: usa la tabla semanal de commits.

---

*Fin. Salida única de esta auditoría: `practicas-preprofesionales/EVIDENCIAS-PARA-INFORME.md`.*
