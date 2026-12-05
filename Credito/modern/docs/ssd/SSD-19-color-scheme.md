# SSD-19 — Esquema de color (claro / oscuro)

**Estado:** as-built · 2026-10-27 · saldos/avisos/cards 2026-11-09 · login petróleo 2026-12-02 · apariencia configurable 2026-12-02  
**Código:** `theme/credixColorScheme.ts`, `theme/credixAppearance.ts`, `theme/CredixAppearanceProvider.tsx`, `theme/CredixColorSchemeProvider.tsx`, `pages/configuracion/AparienciaPage.tsx`, `styles/credix-apariencia.css`, ancho en `styles/credix-module-layout.css`, densidad en `styles/credix-oleada-a.css`, tokens en `credix-design-system.css`, login en `styles/credix-login.css`  
**Complementa:** [SSD-13](SSD-13-experiencia-operativa.md) (anatomía), [SSD-15](SSD-15-movil-shell.md), [SSD-17](SSD-17-estructura-contemporanea.md) (host), [SSD-01](SSD-01-auth-inicio.md) (login), [CONSTITUTION-UX](../speckit/CONSTITUTION-UX.md) p. 4, 6, 14

El operador elige claro u oscuro. El oscuro **no** es invertir la pantalla. En `/configuracion/apariencia` (engranaje del header) también configura menú contraído/expandido, densidad, vista de inicio y ancho de contenido (preferencias en `localStorage`, este navegador).

## 1. Propósito y actores

Quien opera de noche o con Windows en oscuro debe leer importes, menú e informes sin halo, sin fotos invertidas y sin bloques blancos sueltos.

| Rol | Superficie |
|-----|------------|
| Todos | Toggle sol/luna en cabecera; login también |
| Informática | Tokens `--credix-*` + `data-theme` en `html` |

## 2. Alcance

**Entra**

- Preferencia `light` / `dark` / `system` (`localStorage` `credix-color-scheme`)
- Apariencia: menú, densidad (`auto`/`compact`/`comfortable`), startup (`inicio`/`last`), ancho (`standard`/`wide`) en `credix-appearance`
- Ancho `standard` = `.credix-page` acotado a `--credix-content-max` (1440px PC); bajo 992px = 100%; `wide` = sin tope (CSS global)
- Densidad alimenta Ant (`ConfigProvider` anidado) + chrome Credix (`--credix-density-*`); auto usa breakpoint 991px alineado al drawer
- Overlays Ant (popover/tooltip/message/notification), autofill y disabled usan tokens en oscuro
- Semáforos/chips: tinte + texto cromático (claro y oscuro); sin neón + `#fff`
- Lienzo oscuro `#12151a` / texto `#e6e8ec` (no `#000` / `#fff` de cuerpo); foco oscuro `--credix-ink-brand`
- `/configuracion/apariencia` siempre permitida (sin ítem SQL); Restablecer también vuelve el tema a `system`
- Primera visita: sigue `prefers-color-scheme` del SO
- Tokens WCAG 2.2 AA (texto 4.5:1, UI 3:1, foco visible, target ≥24 px / ≥40 px táctil)
- Tema Ant Design `darkAlgorithm` + menú `theme="dark"`
- Menú inline, flyout colapsado, accesos rápidos, drawer, tarjetas de informe

**No entra**

- Invertir fotos de prenda, logo o capturas
- Oscuro obligatorio (el claro sigue siendo válido)
- Reordenar ítems de `MAESTRO.Menu` (el orden sigue siendo SQL / RolMenu)
- Preferencias de apariencia en Azure SQL (van en el navegador)
- Recalcular `usp_*` / cambiar marca navy de cabecera
- Chrome Translate (sigue `translate="no"`; si el usuario lo fuerza, dobla letras)

## 3. Paridad MVC

El legado no tenía esquema de color. Desviación de producto (bitácora).

## 4. Contrato de datos

Ninguno. No hay columna ni `usp_*` de tema.

## 5. API y SPA

Sin API. El FOUC se evita con script en `index.html` que pone `data-theme` antes del bundle.

| Pieza | Dónde |
|-------|--------|
| Resolución | `resolveCredixColorScheme` |
| Tokens oscuros | `:root[data-theme='dark']` |
| Ant | `credixDarkTheme` (`colorPrimary` `#2e69ae`, enlaces `#8cb6e8`) |
| Toggle | `CredixColorSchemeToggle` (cabecera + login) |
| Login | `LoginPage` + `credix-login.css`: botón claro `#0f4c68`, botón oscuro `#1f7a9c`, superficie oscura `#141b22`. Esferas oscuras en petróleo saturado (`#1a6f96` → `#0a2238`), sin stop `#8cb6e8`. Campos: fondo/borde en `.input-group`; autofill forzado al token `--color-input-bg` (sin “sin formato” al recargar) |

## 6. Seguridad

Sin cambio de JWT. `color-scheme` solo informa al UA (scrollbars, inputs nativos).

## 7. Criterios de aceptación (WCAG 2.2 AA)

- [x] Lienzo ≠ `#000` (halo). Texto de cuerpo ≠ `#fff` puro.
- [x] Login: botón claro `#0f4c68` y oscuro `#1f7a9c`; esferas oscuras sin celeste blanquecino; autofill sin “particiones” ni flash sin marco al recargar; padding cómodo icono↔texto; un solo ojito (sin `::-ms-reveal`); superficie oscura `#141b22`.
- [x] Texto secundario ≥ 4.5:1 sobre canvas y cards (`--credix-text-muted`).
- [x] Enlaces y selección en oscuro usan `--credix-ink-brand` (`#8cb6e8`), no navy `#114885` (falla contraste sobre fondo oscuro).
- [x] Cabecera y botón primario conservan navy + blanco (≥ 8:1). Acción en canvas oscuro: `--credix-action` `#2e69ae`.
- [x] Submenús, flyouts y accesos rápidos usan superficie oscura (no degradé blanco).
- [x] Pies de tarjeta de informe, selectores y date pickers no quedan blancos.
- [x] PDF/XLS en oscuro: `--credix-pdf` / `--credix-xls` (rojo/verde claros ≥ 4.5:1).
- [x] `img` / video / foto de prenda: `filter: none`.
- [x] Foco visible (2.4.13) y toque ≥ 40 px en el toggle (2.5.8 / 2.5.5).
- [x] Tests de resolución de preferencia (`credixColorScheme.test.ts`).
- [x] Superficies de módulo (`#f8fafc`, degradés a `#fff`, thead/summary Ant, scroll de tabla) usan tokens (`--credix-surface`, `--credix-surface-muted`, `--credix-table-head`, `--credix-scroll-*`).
- [x] Bóveda (tarjetas medio), caja diario (Crédito activo + leyenda), caja saldos (thead + TOTAL + hover + summary + banner + popover resumen), crédito tareas (subtarea) y aprobar no dejan bloques blancos en oscuro.
- [x] Avisos/campana: popover, inbox y gestión usan `--credix-surface` / `--credix-row-hover` en oscuro (2026-11-09).
- [x] Cards móviles globales (`.credix-mobile-card*`) usan `--credix-border` / `--credix-brand-light` (sin hex claros fijos).
- [x] Semáforo (morosos, SBS): en oscuro tinte + texto cromático (`--credix-chip-*`), no relleno neón. Buscador de créditos usa `--credix-surface`.
- [x] Cierre gerencial: `SIN CONFIGURAR`, PRODUCTIVA/ESPECIAL, barra de cierre oficial y `ant-tag-*` usan chips/tokens (no `#eef2f5` ni navy `#0f4c81` como texto).
- [x] Overlays Ant globales (popover/tooltip/message/notification) y autofill/disabled en oscuro usan tokens (sin flash blanco).
- [x] Foco global en oscuro: `--credix-ink-brand` (no navy `#114885` sobre `#12151a`).
- [x] Chips semáforo (morosos/SBS/cierre) en claro: tinte + fg cromático (≥ 4.5:1), no relleno saturado + `#fff`.
- [x] Densidad de Apariencia aplica a botones/tablas/forms/modales Ant + chrome Credix; auto alineado a 991px.

## 8. Desviaciones

- **2026-12-02 — login autofill estable:** placa del control + reglas `:autofill` / animación al cargar ([BITACORA](../migration/BITACORA-DESVIACIONES.md), [SSD-01](SSD-01-auth-inicio.md)).
- **2026-12-02 — login petróleo y esferas oscuras:** botón claro `#0f4c68`, oscuro `#1f7a9c`; el degradado oscuro no usa `#8cb6e8` ([BITACORA](../migration/BITACORA-DESVIACIONES.md)).
- **2026-11-28 — login Gemini oscuro AA:** [BITACORA](../migration/BITACORA-DESVIACIONES.md), [SSD-01](SSD-01-auth-inicio.md).
- **2026-10-27 — esquema de color moderno:** [BITACORA](../migration/BITACORA-DESVIACIONES.md).

## 9. Pruebas

`vitest` tema + apariencia + guía (`credixContextualGuide.test.ts`) + `tsc -b`. Smoke: `/login` (claro/oscuro + móvil; recargar con autofill y comprobar marco), engranaje → `/configuracion/apariencia` (menú/tema/densidad/inicio/ancho + Aprender CrediX + Restablecer), `/tesoreria/boveda`, `/caja/diario`, `/caja/saldos`, `/comunicados` (avisos), campana, `/credito/consulta`, `/credito/aprobar`, `/reportes/credito`, `/informes/cierre-gerencial`. Alternar sol/luna.

## 10. Go-live

Listo en Development. No bloquea cutover SSD-00. No requiere script SQL.
