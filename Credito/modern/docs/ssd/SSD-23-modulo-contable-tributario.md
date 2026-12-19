# SSD-23 — Módulo Contable y Tributario

**Estado:** As-built (Fases 1, 2 y 3 completadas) · 2026-12-10  
**Spec Kit:** [007-modulo-contable](../speckit/007-modulo-contable/spec.md) · [plan](../speckit/007-modulo-contable/plan.md) · [tasks](../speckit/007-modulo-contable/tasks.md) · [checklist](../speckit/007-modulo-contable/checklist.md)  
**SQL:** `Credito/modern/deploy/sql/2026-12-10-modulo-contable-fase1.sql`  
**Código:** `Credito.Modern.Domain/contabilidad/`, `Application/contabilidad/`, `Infrastructure/contabilidad/`, `Api/contabilidad/`, `Web/src/pages/contabilidad/`  
**Fuente legacy:** módulo nuevo (requerimiento Gerencia General v1.0, 10/12/2026).

## 1. Propósito y actores
Integrar la operación multisucursal de `Credito.Modern` (`1` Central, `4` Huanta, `5` Pichari) con contabilidad financiera y tributaria: devengamiento diario de intereses, descomposición de cobranzas, cierre mensual bloqueado/versionado, asientos PCGE, conciliaciones, gastos, bases separadas de Renta e IGV y estados financieros.

| Rol | Permisos |
|-----|----------|
| `ADMINISTRADOR` (Central) | Acceso total de red, autorización de cierre y reapertura, configuración PCGE/fiscal |
| `CONTADOR` | Revisión, ajustes, gastos, preparación de cierre, reportes tributarios y financieros |
| `AUDITOR` | Solo lectura de registros, cierres y bitácora de cambios |
| `ENCARGADO` | Solo lectura filtrada a su `OficinaId`. Para ejecutar el devengo necesita además el rol `CONTADOR` en su sede (alcance: solo esa oficina) |
| Analista / Cajero | Sin edición sobre devengos, asientos ni cierres |

## 2. Alcance
Ver [spec.md](../speckit/007-modulo-contable/spec.md) y fases en [plan.md](../speckit/007-modulo-contable/plan.md).

## 3. Paridad MVC
Módulo 100% nuevo en `Credito.Modern`. No modifica los `usp_*` operativos de caja/crédito; opera en el esquema aislado `CONTA.*`.

## 4. Contrato de datos
Tablas en esquema `CONTA`: `PlanCuenta`, `ConfiguracionProducto`, `ConfiguracionFiscal`, `PagoDesglose`, `DevengoDiario`, `Asiento`, `AsientoDetalle`, `Gasto`, `CierreMensual`, `BitacoraProceso`.

## 5. Seguridad y validación
- Precisión `DECIMAL(18,8)` interna y `DECIMAL(18,2)` contable.
- Clave única `(CreditoId, Fecha, Concepto, Version)` en `CONTA.DevengoDiario`.
- `CHECK` de cuadre exacto en `CONTA.PagoDesglose` y `Debe = Haber` en `CONTA.AsientoDetalle`.
- Periodos cerrados inmutables; pagos tardíos disparan alerta + ajuste autorizado.
- Sin envío automático a SUNAT.

## 6. Criterios de aceptación
Ver [checklist.md](../speckit/007-modulo-contable/checklist.md).
