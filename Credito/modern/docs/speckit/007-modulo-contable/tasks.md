# Feature 007 — Módulo Contable y Tributario (Tasks)

## Fase 1 — Core financiero (Motor, Descomposición de Pagos, Cierre)
- [x] **T1.1 SQL:** Crear script idempotente `deploy/sql/2026-12-10-modulo-contable-fase1.sql` (esquema `CONTA`, 10 tablas, clave única en `DevengoDiario`, `CHECK` en `PagoDesglose`, semillas PCGE base + configuración de los 4 productos `CREDI RAPP`, `CREDI PRENDARIO`, `CREDI FACIL`, `CREDI SOCIAL` + roles `CONTADOR`/`AUDITOR`).
- [x] **T1.2 Domain:** Implementar `DevengoCalculator` (lineal con 8 decimales y absorción de redondeo en último día + soporte saldo insoluto) y `PagoDesgloseCalculator` (aplicación sin duplicar ingreso devengado + detección saldo a favor).
- [x] **T1.3 Tests Domain:** xUnit cubriendo los escenarios del PDF (`54.19/25.81`, `56.00/24.00`, idempotencia, cobro enero `1080`, mora/IGV/saldo a favor).
- [x] **T1.4 Application + Infrastructure:** Implementar `IContabilidadService` + `ContabilidadService` (ejecución transaccional de devengo por fecha/periodo, descomposición de pagos desde `MovimientoCaja` + `PlanPago`, resumen mensual por agencia/producto/empresa, detalle por crédito, previsualización/cierre/reapertura mensual).
- [x] **T1.5 API:** Exponer `/api/v1/contabilidad/*` (resumen, devengados, cobrados, ejecutar-periodo, cierres, cerrar, reabrir, bitácora) con autorización por rol y `OficinaId`.
- [x] **T1.6 Web SPA:** Crear `src/api/contabilidad.ts` y pantalla `/contabilidad` (`Resumen`, `Devengados y Por devengar`, `Cobrados`, `Cierres mensuales`, `Bitácora`) con filtros periodo/agencia/producto y autorización/reapertura de cierre.

## Fase 2 — Asientos PCGE, Conciliación, Gastos y Reporte Tributario
- [x] **T2.1:** Generador automático de asientos `CONTA.Asiento` / `CONTA.AsientoDetalle` (`Debe = Haber`) para desembolso, devengo, cobro y gasto (idempotente, lee cuentas dinámicas de `CONTA.PlanCuenta`).
- [x] **T2.2:** Conciliación obligatoria (capital, intereses por cobrar, intereses futuros, auxiliar vs. caja/bancos con diferencias).
- [x] **T2.3:** CRUD `CONTA.Gasto` (con enlace opcional a `CajaChica`, deducible vs. no deducible) y `Reporte tributario` (Renta e IGV separados, sin envío automático a SUNAT).
- [x] **T2.4:** Exportación CSV UTF-8 BOM (`/api/v1/contabilidad/export/devengados-csv`) con totales, fecha de emisión, versión de cierre y usuario.

## Fase 3 — Estados Financieros y Auditoría
- [x] **T3.1:** Balance de Comprobación, Libro Mayor resumido por cuenta PCGE y Estado de Resultados por agencia y consolidado empresa (`GET /api/v1/contabilidad/estados-financieros` + pestaña `Estados financieros`).
- [x] **T3.2:** `DevengoDiarioBackgroundService` programado en zona horaria `America/Lima` (23:30 diario, incluido último día calendario aunque sea feriado) + ítem de menú `CONTABILIDAD` (`2026-12-10-menu-contabilidad.sql` + `MenuSpaPathResolver`).
  - **Corrección 2026-12-11:** el hijo debe enlazarse con `Referencia = Orden del padre` (REPORTES `30,0`), no con su `MenuId`. Aplicar `2026-12-11-menu-contabilidad-referencia-fix.sql` en cada ambiente donde ya se ejecutó la versión anterior.
