# Feature 007 — Módulo Contable y Tributario (Plan Técnico)

**Fecha:** 2026-12-10 · **Spec:** [spec.md](spec.md)

## 1. Arquitectura de capas (.NET 10 + React + SQL Server)

| Capa | Ubicación | Responsabilidad |
|------|-----------|-----------------|
| SQL | `deploy/sql/2026-12-10-modulo-contable-fase1.sql` | Esquema `CONTA`, tablas core (PlanCuenta, ConfiguracionProducto, ConfiguracionFiscal, PagoDesglose, DevengoDiario, Asiento, AsientoDetalle, Gasto, CierreMensual, BitacoraProceso), índices, checks, roles `CONTADOR`/`AUDITOR` |
| Domain | `Credito.Modern.Domain/contabilidad/` | Motores puros de cálculo (`DevengoCalculator`, `PagoDesgloseCalculator`) con `decimal` ≥ 8 dec, sin dependencias externas |
| Application | `Credito.Modern.Application/contabilidad/` | Contratos `IContabilidadService`, DTOs, validaciones de entrada (SSD-12) y reglas de bloqueo de periodo |
| Infrastructure | `Credito.Modern.Infrastructure/contabilidad/` | Dapper + transacciones SQL, `DevengoDiarioBackgroundService` (`America/Lima`), generador PDF QuestPDF y CSV/Excel |
| API | `Credito.Modern.Api/contabilidad/` | Minimal APIs `/api/v1/contabilidad/*`, políticas de rol y alcance por `OficinaId` |
| Web SPA | `Credito.Modern.Web/src/pages/contabilidad/` y `src/api/contabilidad.ts` | Hub y pantallas: Resumen, Devengados, Cobrados, Por devengar, Asientos, Gastos, Conciliación, Reporte tributario, Cierre, Auditoría |
| Tests | `Credito.Modern.Tests/contabilidad/` | xUnit para los 7 escenarios exactos del PDF + contratos API |

## 2. Fases de entrega
- **Fase 1 (Core financiero — en ejecución):** SQL esquema `CONTA.*`, motor puro + 7 pruebas xUnit, descomposición de pagos, ejecución de devengo diario/mensual, cierre mensual con bloqueo/versionado, API Fase 1 y pantallas Web (`Resumen`, `Devengados`, `Cobrados`, `Por devengar`, `Cierre`).
- **Fase 2 (Contabilidad y tributación):** generador automático de asientos PCGE (`Debe = Haber`), conciliación cartera vs. caja/bóveda/medios digitales, módulo `Gastos` (enlace opcional `CajaChica`), `Reporte tributario` (Renta + IGV separados) y exportaciones Excel/CSV/PDF firmadas.
- **Fase 3 (Estados financieros y auditoría):** Libro Diario, Mayor, Balance de Comprobación, Estado de Resultados por sede y consolidado, pantalla `Auditoría` y bitácora de procesos.
