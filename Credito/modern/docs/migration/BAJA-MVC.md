# Baja del MVC (legacy) — veredicto y retiro

**Fecha:** 2026-12-25 · **Estado: código legacy retirado del repositorio** (tag `legacy-mvc-final` en el último commit que lo contiene; recuperar con `git checkout legacy-mvc-final -- Credito/Web Credito/ITB.VENDIX.BE Credito/ITB.VENDIX.BL Credito/ITB.VENDIX.DA`) · **Spec relacionada:** [SSD-00](../ssd/SSD-00-cutover.md) · **Despliegue:** [DEPLOY-AL-SUBIR.md](DEPLOY-AL-SUBIR.md)

Este documento reemplaza a los antiguos `MIGRATION-CLOSURE`, `STRANGLER-MIGRATION` y `PHASE-5-OPERATIONS-CUTOVER`,
que estaban enlazados pero nunca se escribieron. Todo lo de abajo se midió contra el código y la API (no es estimación).

## 1. Qué se verificó (evidencia)

| Comprobación | Resultado |
|--------------|-----------|
| Menú de ADMIN (`GET /api/v1/menu`): hojas con ruta SPA resuelta | **30 / 30**, ninguna «retirada» ni sin ruta |
| Esas 30 rutas existen en el router de la SPA | **30 / 30** |
| Pantallas del MVC (acciones que devuelven vista) | 43; **32** con redirect nginx → SPA. Las otras 11: `CierreGerencial`, `Condonacion`, `Tareas`, `Credito/CajaDiario` y `Dashboard` están en el menú de ADMIN con ruta SPA; de `Cliente/Mantener`, `ListaPrecio/Consulta`, `Credito/CobroBloque`, `Reporte/CobrosdelDia` y `Home/Index` hay equivalente en el moderno (`MenuSpaPathResolver`, endpoints `cobro-planilla-bloque`, `rpt-cobro-diario`) pero no se probó su acceso con sesión |
| Informes del `ReporteController` (51 acciones) | cobertura medida por `GET /api/v1/reportes/catalogo-cobertura`: los 52 informes del MVC quedan así: **41 completos** (datos + CSV + PDF), **8 parciales** (§2) y **3 solo índice** (sin datos); `soloMvc` = 0. El endpoint además suma 5 informes que existen solo en la API, por eso muestra «46 completos» sobre un total de 52 |
| La SPA llama al MVC en tiempo de ejecución | **No.** Se eliminaron `legacyreporturls.ts` (52 de 55 funciones sin consumidores, apuntaban a `/Reporte/...`, `/Boveda/...`), `creditolegacyreports.ts` y `legacyReportDate.ts`. Las 3 funciones vivas ya abrían PDFs de la API y ahora se llaman directo. `VITE_LEGACY_ORIGIN` ya no existe. |

## 2. Brechas reales (lo único que el MVC hace y el moderno no igual)

Ninguna es de datos ni de reglas; son de **presentación RDLC**:

| Informe | Diferencia | Decisión de negocio |
|---------|------------|---------------------|
| Cobranza/pagos | PDF tabular pendiente; Excel y JSON completos | ¿Basta Excel? |
| Ticket movimiento caja / caja chica / bóveda | Ticket QuestPDF con otro layout que el RDLC | Firmar el ticket nuevo |
| Saldo caja actual / saldo caja chica | Mismo dato con `rpt-saldos-caja`, layout RDLC distinto | Firmar |
| Etiquetas de código de barras (stickers) | Solo el listado; el sticker RDLC (`rptCodigo`) no se migró | **Solo si el negocio imprime stickers** |

Almacén y ventas (SSD-10/11) no son rebanada del menú vivo de la oficina 1.

## 3. Lo que falta para apagar el MVC (no es código)

1. **Aplicar el manifiesto de 56 scripts** (`deploy/sql/PRODUCTION-CUTOVER-ORDER.md`) en la copia restaurada y correr `deploy/scripts/verify-db-schema.ps1`. La base de producción hoy opera **solo con legacy**.
2. **Pruebas con sesión por rol × oficina** en esa copia (SSD-00 §7), con un usuario de prueba creado para eso.
3. **Firma de negocio** de los parciales de §2 y del resto de SSD-00 §7.
4. **Ventana de convivencia**: dejar el MVC solo-lectura (o detrás de nginx con 302 a `/app/`) un ciclo de cierre mensual completo antes de apagarlo.
5. **Redirects**: completar `deploy/nginx/spa-legacy-redirects.conf` para esas 11 pantallas (`/CierreGerencial`, `/Condonacion`, `/Tareas`, `/Dashboard/Admin|Gestor`, `/Home/Index`, `/Cliente/Mantener`, `/Credito/CobroBloque`, `/Credito/CajaDiario`, `/Reporte/CobrosdelDia`, `/ListaPrecio/Consulta`). Solo afecta marcadores/enlaces viejos.
6. **Rollback**: mientras el MVC exista, un fallo se revierte reenrutando la rebanada en nginx; después de la baja el rollback es restaurar el MVC desde su imagen/publicación. Conservar el último build y el `.bak` previo.

## 4. Orden de baja propuesto

1. Convivencia con nginx: todo `GET` de pantalla del MVC → 302 a `/app/...`; MVC solo accesible por IP interna.
2. Un cierre mensual completo en el moderno sin incidencias.
3. Apagar el sitio MVC (no borrar): conservar publicación y BD intactas 90 días.
4. ~~Retirar `ITB.VENDIX.*`/`Web` del repositorio~~ — hecho (§6); los `usp_*` **se conservan** (el moderno los usa).

## 5. Qué NO se retira

- Procedimientos almacenados y esquema: son el contrato de datos del moderno.
- `Credito/` legado en el repositorio: se archiva en una rama/tag, no se borra, hasta cumplir el paso 4.

## 6. Retiro ejecutado en el repositorio (2026-12-25)

- Eliminados `Credito/Web`, `Credito/ITB.VENDIX.BE|BL|DA` y `Credito/Creditos.sln` (2364 archivos). Antes se comprobó que ningún proyecto, prueba, workflow de CI ni código del moderno los referenciaba.
- nginx (`default.conf`, `production.conf.example`): sin upstream MVC; `/` → 302 `/app/login`, redirects de URLs antiguas y cualquier otra ruta → 404. Compose sin montajes de `Web/css` ni `Web/img` (la SPA mapea los iconos del menú a Ant Design y nunca los cargó).
- Scripts exclusivos del MVC eliminados (puerto, diagnóstico, EF/EDMX, login MVC, E2E con F5); `smoke-strangler-proxy.ps1` ahora comprueba `/` → 302 y ruta desconocida → 404.
- **No se tocó** la base de datos ni los `usp_*`, ni el sitio MVC desplegado en producción: apagarlo sigue siendo un paso operativo (§3, §4) que decide el negocio.
