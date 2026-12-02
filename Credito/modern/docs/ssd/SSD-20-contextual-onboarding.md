# SSD-20 — Copy claro + onboarding contextual

**Estado:** as-built · 2026-12-02  
**Código:** `guides/credixContextualGuide.ts`, `guides/credixGuideLessons.ts`, `guides/CredixGuideProvider.tsx`, `guides/CredixGuideHost.tsx`, `guides/CredixGuideChecklist.tsx`, `guides/CredixGuideHelpButton.tsx`, `styles/credix-guide.css`  
**Complementa:** [SSD-13](SSD-13-experiencia-operativa.md), [CONSTITUTION-UX](../speckit/CONSTITUTION-UX.md) p. 2–3

## 1. Problema

Textos repetidos confunden. Un tutorial modal al primer login se salta y se olvida (NN/g: *push revelations*).

## 2. Método elegido

| Nombre | CrediX |
|--------|--------|
| **Contextual onboarding** / **user-guided tour** | Tips uno a uno al llegar al módulo |
| **Pull revelations** (NN/g) | Descartable, recuperable, sin mask bloqueante |
| Coachmarks masivos / walkthrough al login | **No** |

## 3. Copy operativo

1. Un título. Subtítulo solo si aporta contexto no visible.
2. Un aviso por situación (no hint + Alert + toast).
3. Sin jerga de BD en UI.
4. Avisos de riesgo contable se mantienen.

## 4. Guía primer uso (implementado)

- **7 lecciones:** menú, apariencia, tablero, caja, bóveda, clientes, morosos.
- Progreso en `localStorage` `credix-guide-progress`; pausa en `credix-guide-enabled`.
- Tour Ant Design `mask={false}` anclado a `[data-guide=…]`.
- Header `?` → checklist; Apariencia → panel completo + Reiniciar guía.
- «Ver / Repetir» navega al módulo y reabre el tip.

## 5. Criterios de aceptación

- [x] Usuario nuevo en `/inicio` ve tips de menú → apariencia → tablero (omitibles).
- [x] Al entrar a Caja / Bóveda / Clientes / Morosos aparece el tip pendiente.
- [x] Checklist recuperable desde `?` y Apariencia.
- [x] Oscuro: panel Tour usa tokens (sin flash blanco).
- [x] `vitest` progreso + rutas de lecciones; `tsc -b`.

## 6. Go-live

Listo en Development. Smoke: navegador limpio → login → seguir tips → Reiniciar guía en Apariencia.
