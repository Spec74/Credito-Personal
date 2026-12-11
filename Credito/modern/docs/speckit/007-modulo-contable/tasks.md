# Feature 007 — Módulo Contable y Tributario (Tasks)

## Fase 1 — Core financiero (Motor, Descomposición de Pagos, Cierre)
- [x] **T1.1 SQL:** Crear script idempotente `deploy/sql/2026-12-10-modulo-contable-fase1.sql` (esquema `CONTA`, 10 tablas, clave única en `DevengoDiario`, `CHECK` en `PagoDesglose`, semillas PCGE base + configuración de los 4 productos `CREDI RAPP`, `CREDI PRENDARIO`, `CREDI FACIL`, `CREDI SOCIAL` + roles `CONTADOR`/`AUDITOR`).
- [x] **T1.2 Domain:** Implementar `DevengoCalculator` (lineal con 8 decimales y absorción de redondeo en último día + soporte saldo insoluto) y `PagoDesgloseCalculator` (aplicación sin duplicar ingreso devengado + detección saldo a favor).
- [x] **T1.3 Tests Domain:** xUnit cubriendo los escenarios del PDF (`54.19/25.81`, `56.00/24.00`, idempotencia, cobro enero `1080`, mora/IGV/saldo a favor).
- [ ] **T1.4 Application + Infrastructure:** Implementar `IContabilidadService` + `ContabilidadService` (ejecución transaccional de devengo por fecha/periodo, descomposición de pagos desde `MovimientoCaja` + `PlanPago`, resumen mensual por agencia/producto/empresa, detalle por crédito, previsualización/cierre/reapertura mensual).
- [ ] **T1.5 API:** Exponer `/api/v1/contabilidad/*` (resumen, devengados, cobrados, por-devengar, ejecutar-devengo, cierres, previsualizar-cierre, cerrar-periodo, reabrir-periodo, bitácora) con autorización por rol y `OficinaId`.
- [ ] **T1.6 Web SPA:** Crear `src/api/contabilidad.ts` y pantallas `/contabilidad/*` (`Resumen`, `Devengados`, `Cobrados`, `Por devengar`, `Cierre`) con filtros periodo/agencia/producto/analista/estado y drill-down al crédito.

## Fase 2 — Asientos PCGE, Conciliación, Gastos y Reporte Tributario
- [ ] **T2.1:** Generador automático de asientos `CONTA.Asiento` / `CONTA.AsientoDetalle` (`Debe = Haber`) para desembolso, devengo, cobro, condonación, remate y gasto.
- [ ] **T2.2:** Conciliación obligatoria (capital, intereses por cobrar, intereses futuros, caja/bóveda/medios digitales con diferencias).
- [ ] **T2.3:** CRUD `CONTA.Gasto` (con enlace opcional a `CajaChica`, deducible vs. no deducible) y `Reporte tributario` (Renta e IGV separados, sin envío automático a SUNAT).
- [ ] **T2.4:** Exportaciones Excel/CSV y PDF (QuestPDF) con totales, fecha de emisión, versión de cierre y usuario.

## Fase 3 — Estados Financieros y Auditoría
- [ ] **T3.1:** Libro Diario, Libro Mayor, Balance de Comprobación y Estado de Resultados por agencia y consolidado empresa.
- [ ] **T3.2:** Pantalla `Auditoría` + `DevengoDiarioBackgroundService` programado (`America/Lima`) con alertas a Contabilidad.
