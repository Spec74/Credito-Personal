# SSD — Especificación as-built (Credito.Modern)

El jefe de informática pidió **SSD** (Spec-Driven Development / especificación del sistema)
antes de programar. La migración strangler **ya está implementada**. Este directorio no
reescribe esa historia: documenta **lo construido** con el mismo rigor que un spec-kit
previo, para auditoría, cutover y mantenimiento.

**Índice de toda la documentación del software:** [../DOCUMENTACION.md](../DOCUMENTACION.md)  
**Mapa de carpetas:** [../ESTRUCTURA.md](../ESTRUCTURA.md)  
**Arquitectura:** [../ARCHITECTURE.md](../ARCHITECTURE.md)

No es un diario de fases. No duplica el inventario de endpoints de `readme.md` ni la bitácora.

## Qué hay y qué no

| Capa | ¿Completa? | Dónde vive hoy |
|------|------------|----------------|
| Código operativo (menú vivo CREDITO + SPA extra) | Casi: candidato a go-live | API .NET 10 + `Credito.Modern.Web` |
| Paridad de negocio (`usp_*`, no inventar reglas) | Sí, con desviaciones registradas | `docs/migration/BITACORA-DESVIACIONES.md` |
| Docs de ingeniería por módulo | Sí (crédito/caja/bóveda/clientes + SSD para el resto) | `docs/*_migracion.md` + `docs/ssd/` |
| SSD / Spec Kit (visión, spec, criterios, trazabilidad) | As-built **00–12** + cambios **SSD-13/14** (Spec Kit) | `docs/ssd/` · `docs/speckit/` |
| Validación FE/BE transversal | Sí | [SSD-12-validacion.md](SSD-12-validacion.md) |
| Documentación del software (índice + arquitectura) | Sí, as-built hasta 2026-11-12 (con deuda abierta, ver abajo) | [DOCUMENTACION.md](../DOCUMENTACION.md), [ARCHITECTURE.md](../ARCHITECTURE.md) |
| Cutover preprod/prod | Pendiente de **ejecución** (docs listos) | `DEPLOY-AL-SUBIR.md`, `PHASE-5-OPERATIONS-CUTOVER.md`, [SSD-00](SSD-00-cutover.md) |

## Cómo se usa (Spec Kit, sin teatro)

Cada módulo tiene **un** spec as-built. Plantilla: [SPEC-TEMPLATE.md](SPEC-TEMPLATE.md).

Secciones fijas:

1. Propósito y actores
2. Alcance (qué entra / qué no)
3. Paridad MVC (pantalla, controlador, menú)
4. Contrato de datos (`usp_*`, tablas)
5. API y SPA
6. Seguridad (JWT, roles, oficina) + validación de entrada (ver SSD-12)
7. Criterios de aceptación
8. Desviaciones → enlace a bitácora, no copiar el relato
9. Pruebas y evidencia
10. Estado de go-live

La **constitución** del proyecto (no se negocia por módulo):

- La base de datos es el contrato. El C# moderno invoca `usp_*`; no recalcula cuotas, mora ni saldos. Donde el MVC legado ya escribía SQL en el BL (venta rápida, envío de orden, parte de almacén), el moderno replica esa paridad y lo declara en el spec del módulo.
- Entradas inválidas se rechazan en Application/SPA **antes** del SP ([SSD-12](SSD-12-validacion.md)), aunque el legado no lo hiciera.
- Strangler: MVC sigue vivo hasta smoke + OK de negocio.
- Secretos fuera de Git (user-secrets / variables de entorno).
- PDFs modernos son tabulares Credix, no copia píxel a píxel de ReportViewer.

El menú vivo de **oficina 1 (CREDITO)** cubre SSD-01 … SSD-09 y SSD-00. Ventas y almacén (SSD-10, SSD-11) están implementados y quedan fuera de ese menú; no bloquean el go-live de crédito/caja. SSD-12 aplica a todos.

## Catálogo de módulos

| Id | Módulo | Código | Doc actual | Spec SSD |
|----|--------|--------|------------|----------|
| SSD-01 | Autenticación, menú, inicio (login Gemini + logo 2026-11-28; Tablero Red 2026-11-18) | Hecho | `dashboard_migracion.md`, `COMO-LEER-EL-CODIGO.md`, `PASSWORD-STORAGE-ROADMAP`, `MODERN-E2E-LOGIN-MENU`, `PLATFORM-HARDENING` §4b | [SSD-01-auth-inicio.md](SSD-01-auth-inicio.md) |
| SSD-02 | Crédito (consulta, nueva solicitud, simulador, aprobar, tareas) | Hecho | `credito_migracion.md` | [SSD-02-credito.md](SSD-02-credito.md) |
| SSD-03 | Caja diario / chica / saldos / verificar | Hecho | `caja_*_migracion.md` | [SSD-03-caja.md](SSD-03-caja.md) |
| SSD-04 | Tesorería / bóveda | Hecho | `boveda_migracion.md` | [SSD-04-boveda.md](SSD-04-boveda.md) |
| SSD-05 | Clientes | Hecho | `clientes_migracion.md` | [SSD-05-clientes.md](SSD-05-clientes.md) |
| SSD-06 | Prendario + WhatsApp | Hecho | `PARIDAD-PRENDARIO.md` | [SSD-06-prendario.md](SSD-06-prendario.md) |
| SSD-07 | Informes y reportes (+ Morosos + Cierre gerencial, alcance por sede; hub sede + central de riesgos por sede 2026-11-12) | Hecho | `CATALOGO-INFORMES-COBERTURA.md`, `PARIDAD-MOROSIDAD.md` | [SSD-07-informes.md](SSD-07-informes.md) |
| SSD-08 | Admin / seguridad / oficinas | Hecho | `ui_modernizacion_modulos.md` | [SSD-08-admin.md](SSD-08-admin.md) |
| SSD-09 | Maestros | Hecho | `ui_modernizacion_modulos.md` | [SSD-09-maestros.md](SSD-09-maestros.md) |
| SSD-10 | Ventas | Hecho (SPA; **no** en menú vivo oficina 1) | `ui_modernizacion_modulos.md` | [SSD-10-ventas.md](SSD-10-ventas.md) |
| SSD-11 | Almacén | Hecho (SPA; **no** en menú vivo oficina 1) | `ui_modernizacion_modulos.md` | [SSD-11-almacen.md](SSD-11-almacen.md) |
| SSD-12 | Validación FE/BE transversal | Hecho | `Application/Validation`, `formRules.ts` | [SSD-12-validacion.md](SSD-12-validacion.md) |
| SSD-13 | Experiencia operativa + red de sedes | Spec de cambio (no código aún) | Spec Kit `001-experiencia-operativa` | [SSD-13-experiencia-operativa.md](SSD-13-experiencia-operativa.md) |
| SSD-14 | Comunicados y agenda | As-built | Spec Kit `002-comunicados-agenda` | [SSD-14-comunicados-agenda.md](SSD-14-comunicados-agenda.md) |
| SSD-15 | Shell móvil (todas las pantallas) | As-built | Spec Kit `003-movil-shell` | [SSD-15-movil-shell.md](SSD-15-movil-shell.md) |
| SSD-16 | Lecciones Facturador Smart | Spec de cambio (sin código) | Spec Kit `005-facturador-smart` | [SSD-16-facturador-smart.md](SSD-16-facturador-smart.md) |
| SSD-17 | Estructura contemporánea (HTML + chrome) | Change | Spec Kit `006-estructura-contemporanea` | [SSD-17-estructura-contemporanea.md](SSD-17-estructura-contemporanea.md) |
| SSD-18 | Flujos de cada módulo + alcance red | As-built | Diagramas mermaid | [SSD-18-flujos-modulos.md](SSD-18-flujos-modulos.md) |
| SSD-19 | Esquema de color (claro / oscuro) | As-built | Tokens `--credix-*` + Ant dark | [SSD-19-color-scheme.md](SSD-19-color-scheme.md) |
| SSD-20 | Copy claro + onboarding contextual (15 tips, 5 grupos) | As-built 2026-12-02 | Guía progresiva / pull revelations | [SSD-20-contextual-onboarding.md](SSD-20-contextual-onboarding.md) |
| SSD-21 | Portal de Clientes PWA (JWT aislado, auto-consulta, PDF) | As-built 2026-12-09 | `Credito.Modern.PortalClientes` + `CREDITO.ClientePortalAcceso` | [SSD-21-portal-clientes.md](SSD-21-portal-clientes.md) |
| SSD-22 | Proyecciones diarias, aislamiento bóveda y Go-Live multisucursal | As-built 2026-12-10 | `CREDITO.ProyeccionDiaria`, `Ver toda la red` Cajas, Día 1 Azure SQL S1 | [SSD-22-proyecciones-y-golive-multisucursal.md](SSD-22-proyecciones-y-golive-multisucursal.md) |
| SSD-23 | Módulo Contable y Tributario (devengo diario, PCGE, cierre, Renta/IGV) | Spec + Fase 1 (2026-12-10) | Spec Kit `007-modulo-contable` + esquema `CONTA.*` | [SSD-23-modulo-contable-tributario.md](SSD-23-modulo-contable-tributario.md) |
| SSD-00 | Cutover y strangler (Azure SQL Standard S1 2026-12-10) | As-built / Azure S1 importado | `DEPLOY-AL-SUBIR.md`, `AZURE-PILOTO-BASIC.md` | [SSD-00-cutover.md](SSD-00-cutover.md) |

## Qué no hacer

- No generar specs vacíos “para que se vea el método”.
- No copiar el `readme.md` (lista de endpoints) a cada spec.
- No fingir fechas de especificación anteriores al código.
- No meter en SSD desviaciones financieras: siguen en la bitácora.

## Relación con OpenSpec / spec-kit

El as-built (SSD-00…12) es el equivalente de `/specify` **después** del hecho.
Los **cambios** se abren con [GitHub Spec Kit](https://github.com/github/spec-kit)
en `docs/speckit/` (constitución → spec → plan → tasks). Primer cambio:

- [SSD-13 experiencia operativa](SSD-13-experiencia-operativa.md) · [001-experiencia-operativa](../speckit/001-experiencia-operativa/spec.md) · [CONSTITUTION-UX](../speckit/CONSTITUTION-UX.md)

## Estado documental (hasta 2026-12-10 — Single Source of Truth)

**Paquete as-built: 100% escrito y navegable** (SSD-00…22 + Spec Kit + Arquitectura + Índices). Ver [DOCUMENTACION.md](../DOCUMENTACION.md).

**Política SSOT (Única Fuente de Verdad):**
- **As-built vigente:** `docs/ssd/SSD-00…22` + `docs/ARCHITECTURE.md` + `docs/DOCUMENTACION.md`.
- **Nuevos cambios (SDD):** [GitHub Spec Kit](../speckit/README.md) (`docs/speckit/NNN-<feature>/` → `spec.md`, `plan.md`, `tasks.md`, `checklist.md`) y al cerrarse se promueve al SSD correspondiente.
- **Desviaciones financieras:** exclusivamente en [BITACORA-DESVIACIONES.md](../migration/BITACORA-DESVIACIONES.md).

**Cerrado 2026-12-10 (producción Azure + Cloudflare):**
- Base de datos `CREDITO` migrada con 41 scripts + apertura limpia Día 1 + reasignación de cartera vigente por sede activa (`1` Central, `4` Huanta, `5` Pichari) e importada vía `.bacpac` en **Azure SQL Standard S1 (20 DTU)**.
- API contenedor OCR (`api-credito-ocr`) en Azure App Service B1 Linux + dos PWAs en **Cloudflare Workers + Assets** (`credito-personal` ERP y `credito-portal-clientes` Portal de Clientes). Ver [AZURE-PILOTO-BASIC.md](../AZURE-PILOTO-BASIC.md).

Incluye: SSD-00…22, [DOCUMENTACION.md](../DOCUMENTACION.md), [ARCHITECTURE.md](../ARCHITECTURE.md), [tickets_comprobantes.md](../tickets_comprobantes.md), [responsive-audit.md](../responsive-audit.md), [GLOSARIO.md](../GLOSARIO.md), [AMBIENTES.md](../AMBIENTES.md), [API-OVERVIEW.md](../API-OVERVIEW.md), [TEST-STRATEGY.md](../TEST-STRATEGY.md), [OPS.md](../OPS.md).
