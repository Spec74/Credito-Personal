# Feature 007 — Checklist de Aceptación (PDF §07 y §08)

## Pruebas obligatorias (PDF §07)
- [ ] Crédito 10/12/2026 → 10/01/2027 (S/ 1,000 + S/ 80, 31 días): Dic = `54.19`, Ene = `25.81`, Total = `80.00`.
- [ ] Crédito 26 cuotas L–S (11/12/2026 → 09/01/2027, 30 días): Dic = `56.00`, Ene = `24.00`, Total = `80.00`.
- [ ] Re-ejecutar proceso diario: `0` duplicados en `CONTA.DevengoDiario` ni `CONTA.Asiento`.
- [ ] Cobro total en enero (`S/ 1,080`): ingreso enero = `25.81`, cobro intereses = `80.00`.
- [ ] Pago anticipado, renovación, mora y condonación: conceptos separados, sin doble reconocimiento, historial intacto.
- [ ] Pago tardío sobre periodo `CERRADO`: alerta generada + ajuste autorizado, sin edición silenciosa.
- [ ] Cierre mensual bloqueado y exportaciones reproducibles con totales, fecha, versión y usuario.

## Aprobaciones previas a activar en producción (PDF §08)
- [ ] Contabilidad aprueba `CONTA.ConfiguracionProducto` (método de devengo y base de días por producto).
- [ ] Contabilidad aprueba `CONTA.ConfiguracionFiscal` (régimen renta, pagos a cuenta, tratamiento IGV).
- [ ] Contabilidad aprueba `CONTA.PlanCuenta` (códigos PCGE definitivos) y saldos iniciales de arranque.
