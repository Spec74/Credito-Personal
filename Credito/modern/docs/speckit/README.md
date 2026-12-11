# Spec Kit — Fuente Única de Verdad (SSOT) para cambios (Credito.Modern)

**Estándar SDD adoptado:** [GitHub Spec Kit](https://github.com/github/spec-kit) (Markdown versionado en Git, compatible con `specify` CLI y cualquier agente IA sin lock-in).  
**Última actualización:** 2026-12-10.

### Jerarquía de Fuente Única de Verdad (SSOT)
1. **Constitución inmutable:** reglas de negocio/dinero en SQL (`usp_*`, ver [ssd/README.md](../ssd/README.md)) + principios UX ([CONSTITUTION-UX.md](CONSTITUTION-UX.md)).
2. **Cambios en curso (Spec-Driven Development):** `docs/speckit/NNN-<feature>/` siguiendo el ciclo:
   `constitution` → `specify` → `clarify` → `plan` → `checklist` → `tasks` → `analyze` → `implement` → `converge`.
3. **Estado as-built vigente:** una vez implementado un cambio, se consolida en su documento canónico en `docs/ssd/SSD-00…22` y en [ARCHITECTURE.md](../ARCHITECTURE.md). No duplicar especificaciones en archivos sueltos.

| Artefacto | Ruta |
|-----------|------|
| Constitución UX (nueva; no pisa la de `usp_*`) | [CONSTITUTION-UX.md](CONSTITUTION-UX.md) |
| Feature 001 — sistema Credix (todas las pantallas) | [001-experiencia-operativa/spec.md](001-experiencia-operativa/spec.md) · [modulos.md](001-experiencia-operativa/modulos.md) · [contrato C](001-experiencia-operativa/contrato-datos-c.md) · [PLA/UIF](001-experiencia-operativa/contrato-pla-uif.md) |
| Feature 002 — avisos y agenda | [002-comunicados-agenda/spec.md](002-comunicados-agenda/spec.md) · [research](002-comunicados-agenda/research.md) · [contrato](002-comunicados-agenda/contrato.md) |
| Feature 003 — shell móvil | [003-movil-shell/spec.md](003-movil-shell/spec.md) · [research](003-movil-shell/research.md) · [plan](003-movil-shell/plan.md) · [auditoría módulos](003-movil-shell/audit-modulos.md) |
| Feature 004 — alcance sucursal vs Central | [004-alcance-red/spec.md](004-alcance-red/spec.md) · [research](004-alcance-red/research.md) · [plan](004-alcance-red/plan.md) |
| Feature 005 — lecciones Facturador Smart | [005-facturador-smart/spec.md](005-facturador-smart/spec.md) · [auditoría](005-facturador-smart/audit-modulos.md) · [research](005-facturador-smart/research.md) · [SSD-16](../ssd/SSD-16-facturador-smart.md) |
| Feature 006 — estructura contemporánea (HTML + chrome) | [006-estructura-contemporanea/spec.md](006-estructura-contemporanea/spec.md) · [SSD-17](../ssd/SSD-17-estructura-contemporanea.md) |
| Feature 007 — Módulo Contable y Tributario (Gerencia 10/12/2026) | [007-modulo-contable/spec.md](007-modulo-contable/spec.md) · [plan](007-modulo-contable/plan.md) · [tasks](007-modulo-contable/tasks.md) · [checklist](007-modulo-contable/checklist.md) · [SSD-23](../ssd/SSD-23-modulo-contable-tributario.md) |
| Cómo aprendes el loop | [COMO-APRENDER.md](COMO-APRENDER.md) |
| SSD catálogo (as-built 00–22) | [../ssd/README.md](../ssd/README.md) · [SSD-13](../ssd/SSD-13-experiencia-operativa.md) · [SSD-14](../ssd/SSD-14-comunicados-agenda.md) · [SSD-15](../ssd/SSD-15-movil-shell.md) · [SSD-16](../ssd/SSD-16-facturador-smart.md) · [SSD-19 color](../ssd/SSD-19-color-scheme.md) · [SSD-21 portal clientes](../ssd/SSD-21-portal-clientes.md) · [SSD-22 proyecciones & go-live](../ssd/SSD-22-proyecciones-y-golive-multisucursal.md) |

As-built (no es change): [../ssd/README.md](../ssd/README.md).

Si más adelante se corre `specify init` en el repo, estos archivos se mapean directamente a `.specify/` / `specs/001-…` sin reescribir el contenido.
