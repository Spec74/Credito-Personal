# Feature 007 — Módulo Contable y Tributario (Spec)

**Fecha:** 2026-12-10 · **Solicitante:** Gerencia General (Inversiones CrediConfiable S.A.C.)  
**Fuente:** `Requerimiento_Modulo_Contable_CrediConfiable.pdf` (v1.0, 10/12/2026)  
**SSD canónico:** [SSD-23-modulo-contable-tributario.md](../../ssd/SSD-23-modulo-contable-tributario.md)  
**Constitución:** [ssd/README.md](../../ssd/README.md) · [CONSTITUTION-UX.md](../CONSTITUTION-UX.md)

---

## 1. Objetivo
Integrar `Credito.Modern` (multisucursal: Central `1`, Huanta `4`, Pichari `5`) con un módulo contable y tributario en un bounded context aislado (`CONTA.*`) para:
- Calcular el **devengamiento diario de intereses** por crédito, producto y agencia con histórico inmutable.
- Descomponer cada cobro (`CREDITO.MovimientoCaja`) en capital, interés devengado, interés no devengado, mora, gastos administrativos, IGV, saldo a favor y otros, sin duplicar ingresos.
- Ejecutar **cierre mensual** al último día calendario de cada mes (incluso feriado) por agencia y consolidado empresa, con bloqueo, versionado y trazabilidad.
- Generar asientos contables automáticos (`Debe = Haber`) con PCGE parametrizable, conciliaciones obligatorias, registro de gastos, reportes tributarios (bases de Renta e IGV separadas, sin envío automático a SUNAT) y estados financieros.

## 2. Reglas de negocio inmutables
1. **No tocar `usp_*` operativos de caja/crédito:** `CONTA.*` lee `CREDITO.Credito`, `CREDITO.PlanPago`, `CREDITO.MovimientoCaja`, `CREDITO.Boveda` y `CREDITO.CajaChica`, y persiste su propio auxiliar inmutable.
2. **Precisión aritmética:** `DECIMAL(18,8)` interno y `DECIMAL(18,2)` contable. Nunca `float`/`double`. El último día del plazo absorbe diferencias de redondeo.
3. **Fórmula lineal aprobada:**
   - `DiasTotales = FechaVencimiento - FechaDesembolso` (excluye día de desembolso, incluye día de vencimiento).
   - `AcumuladoDia = InteresTotal * DiasTranscurridos / DiasTotales` (topado al plazo contractual).
   - `ImporteDiario = Round(AcumuladoHoy, 2) - Round(AcumuladoAyer, 2)`.
   - `InteresMes = SUM(ImporteDiario)` del periodo.
   - Si el producto usa `SALDO_INSOLUTO` o `TASA_EFECTIVA`, se aplica su calculadora específica parametrizada en `CONTA.ConfiguracionProducto`.
4. **Cero duplicidad:** clave única `(CreditoId, Fecha, Concepto, Version)` en `CONTA.DevengoDiario`. Cobrar interés ya devengado reduce `Intereses por cobrar` y nunca vuelve a reconocer ingreso.
5. **Inmutabilidad y periodo cerrado:** prohibido borrar registros. Anulaciones generan reversos vinculados. Un pago tardío que afecte un periodo `CERRADO` genera alerta y ajuste autorizado (o reapertura versionada), nunca edición silenciosa.
6. **Criterio tributario configurable:** tasas de Renta, tratamiento de IGV, plan de cuentas PCGE y reglas de devengo en mora viven en `CONTA.ConfiguracionFiscal`, `CONTA.ConfiguracionProducto` y `CONTA.PlanCuenta`, aprobados por Contabilidad antes de producción.
7. **Zona horaria oficial:** `America/Lima` (UTC-5).

## 3. Roles y alcance multisucursal
- **`ADMINISTRADOR` en Central:** acceso total de red, autorización de cierre/reapertura, configuración PCGE/fiscal.
- **`CONTADOR`:** revisión, ajustes, gastos, preparación de cierre, reportes tributarios y financieros (red completa si está en Central; su sede si está en sucursal).
- **`AUDITOR`:** solo lectura total (devengos, asientos, cierres, bitácora y cambios).
- **`ENCARGADO` de sede:** solo lectura de su `OficinaId`.
- **Analista / Cajero:** sin permisos de edición sobre devengos, asientos ni cierres.

## 4. Casos de aceptación obligatorios (PDF §07)
1. **Crédito S/ 1,000 + S/ 80 (10/12/2026 → 10/01/2027, 31 días):** Dic `54.19`, Ene `25.81`, total `80.00`.
2. **Crédito 26 cuotas L–S (11/12/2026 → 09/01/2027, 30 días calendario):** Dic `56.00`, Ene `24.00`, total `80.00`.
3. **Re-ejecución idempotente:** re-correr el proceso diario no duplica devengos ni asientos.
4. **Cobro total en enero (S/ 1,080):** ingreso enero `25.81`, cobro de intereses `80.00` (54.19 de dic + 25.81 de ene).
5. **Pago anticipado, renovación, mora y condonación:** conceptos separados, historial intacto, sin doble reconocimiento.
6. **Pago tardío sobre periodo cerrado:** genera alerta + ajuste autorizado, nunca edición silenciosa.
7. **Cierre y exportación:** totales conciliados (`Debe = Haber`, capital, intereses por cobrar, caja/bancos), periodo bloqueado, Excel/CSV y PDF reproducibles con versión y usuario.
