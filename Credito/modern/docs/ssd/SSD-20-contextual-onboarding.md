# SSD-20 — Copy claro + onboarding contextual

**Estado:** as-built · 2026-12-02 (catálogo completo)  
**Código:** `guides/credixContextualGuide.ts`, `guides/credixGuideLessons.ts`, `guides/CredixGuideProvider.tsx`, `guides/CredixGuideHost.tsx`, `guides/CredixGuideChecklist.tsx`, `guides/CredixGuideHelpButton.tsx`, `styles/credix-guide.css` · anclas `data-guide` en shell, hubs y pantallas  
**Complementa:** [SSD-13](SSD-13-experiencia-operativa.md), [SSD-01](SSD-01-auth-inicio.md), [SSD-02](SSD-02-credito.md), [SSD-03](SSD-03-caja.md), [SSD-19](SSD-19-color-scheme.md), [CONSTITUTION-UX](../speckit/CONSTITUTION-UX.md) p. 2–3

## 1. Problema

Textos repetidos confunden. Un tutorial modal al primer login se salta y se olvida (NN/g: *push revelations*).

## 2. Método elegido

| Nombre | CrediX |
|--------|--------|
| **Contextual onboarding** / **user-guided tour** | Tips al llegar al módulo relevante |
| **Pull revelations** (NN/g) | Descartable, recuperable, sin mask bloqueante (`Tour` `mask={false}`) |
| **Una revelación por visita** | Tras «Entendido» / cerrar no se encadena otro tip hasta cambiar de ruta |
| Coachmarks masivos / walkthrough al login | **No** |

## 3. Copy operativo

1. Un título. Subtítulo solo si aporta contexto no visible.
2. Un aviso por situación (no hint + Alert + toast).
3. Sin jerga de BD en UI.
4. Avisos de riesgo contable se mantienen.
5. Cada tip: **título + descripción (1–2 frases) + detalle** (progressive disclosure).

## 4. Guía primer uso (implementado)

### 4.1 Persistencia

| Clave `localStorage` | Uso |
|----------------------|-----|
| `credix-guide-progress` | Mapa `{ [lessonId]: true }` |
| `credix-guide-enabled` | `1` / `0` — tips automáticos (default activo) |

### 4.2 Catálogo (15 lecciones · 5 grupos)

| Grupo | Id | Ruta / condición | Ancla `data-guide` |
|-------|-----|------------------|--------------------|
| Navegación | `shell-menu` | `/inicio` | `shell-menu` |
| Navegación | `shell-help` | `/inicio`, Apariencia | `shell-help` |
| Navegación | `shell-apariencia` | `/inicio`, Apariencia | `shell-apariencia` |
| Navegación | `inicio-tablero` | `/inicio` | `inicio-tablero` |
| Crédito | `credito-hub` | **exacto** `/credito` | `credito-hub` |
| Crédito | `credito-consulta` | `/credito/consulta` (+ persona) | `credito-consulta` |
| Crédito | `credito-panel` | consulta **con** `?creditoId=` | `credito-panel` |
| Crédito | `credito-aprobar` | `/credito/aprobar` | `credito-aprobar` |
| Crédito | `credito-nuevo` | `/credito/nuevo` | `credito-nuevo` |
| Caja | `caja-diario` | `/caja/diario` | `caja-diario` |
| Caja | `caja-cobrar` | diario en pestaña cobranzas | `caja-cobrar` |
| Caja | `boveda-ops` | `/tesoreria/boveda` | `boveda-ops` |
| Clientes | `clientes-buscar` | `/clientes` | `clientes-buscar` |
| Informes | `informes-hub` | **exacto** `/informes` | `informes-hub` |
| Informes | `morosos-semaforo` | `/informes/morosos` | `morosos-semaforo` |

Hubs (`credito-hub`, `informes-hub`) **no** disparan en subrutas.

### 4.3 UX de recuperación

- Header `?` → popover checklist (compacto) + badge de tips pendientes.
- Apariencia → panel «Aprender CrediX» (completo, por grupo) + Reiniciar (con confirmación).
- «Ver / Repetir» navega a `lesson.route` y fuerza el tip (`replayLessonId`).
- Checklist agrupada: Navegación · Crédito · Caja y tesorería · Clientes · Informes.

### 4.4 Host (`CredixGuideHost`)

1. Resuelve lecciones de `pathname` + `search` (`lessonsForPath`).
2. Filtra pendientes; toma **solo la primera**.
3. Espera ancla visible (`waitForTargets`); `scrollIntoView`.
4. Al cerrar/terminar: marca vistas y bloquea otra revelación en la misma visita.

## 5. Criterios de aceptación

- [x] Usuario nuevo en `/inicio` ve un tip a la vez (menú → …); omitible.
- [x] Al entrar a Crédito / Caja / Bóveda / Clientes / Informes / Morosos aparece el tip pendiente si hay ancla.
- [x] Con crédito abierto (`creditoId`) aparece el tip de Plan / Gestión / Movimientos.
- [x] Checklist recuperable desde `?` y Apariencia; reinicio con confirmación.
- [x] Oscuro: Tour y checklist usan tokens (sin flash blanco).
- [x] `vitest` progreso + rutas + hubs exactos + cobro por tab; `tsc -b`.

## 6. Go-live

Listo en Development. Smoke: navegador limpio → login → tips en inicio → `/credito` → `/credito/consulta` → abrir crédito → Caja cobranzas → `?` → Apariencia → Reiniciar guía.
