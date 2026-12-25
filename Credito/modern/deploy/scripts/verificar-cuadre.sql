/*
  VERIFICACIÓN DE CUADRE (solo lectura; no modifica nada). Ejecutar con: sqlcmd -I -d CREDITO -i verificar-cuadre.sql
  Cada bloque dice qué resultado se espera. Cambie @Desde para acotar el periodo.
  Origen: docs/AUDITORIA-CUADRE-DINERO.md.
*/
SET NOCOUNT ON;
DECLARE @Desde DATE = '20260101';

/* 1. Caja: Entradas y Salidas guardadas = suma de movimientos activos. ESPERADO: 0 filas. */
SELECT '1 caja: entradas/salidas guardadas vs movimientos' AS verificacion, d.CajaDiarioId, d.FechaIniOperacion,
       d.Entradas, ISNULL(m.E, 0) AS entradas_mov, d.Salidas, ISNULL(m.S, 0) AS salidas_mov
FROM CREDITO.CajaDiario d
OUTER APPLY (SELECT SUM(CASE WHEN IndEntrada = 1 THEN ImportePago END) E,
                    SUM(CASE WHEN IndEntrada = 0 THEN ImportePago END) S
             FROM CREDITO.MovimientoCaja WHERE CajaDiarioId = d.CajaDiarioId AND Estado = 1) m
WHERE d.FechaIniOperacion >= @Desde
  AND (d.Entradas <> ISNULL(m.E, 0) OR d.Salidas <> ISNULL(m.S, 0));

/* 2. Caja cerrada: lo devuelto a la bóveda (TRE) = saldo real de la caja. ESPERADO: 0 filas.
      Diferencias <= 0,05 son el redondeo a décimos del cierre anterior a 2026-11-11 (histórico). */
WITH c AS (
    SELECT d.CajaDiarioId, d.FechaFinOperacion,
           CAST(d.SaldoInicial + ISNULL(m.neto, 0) AS decimal(16,2)) AS saldo_real
    FROM CREDITO.CajaDiario d
    OUTER APPLY (SELECT SUM(IIF(IndEntrada = 1, ImportePago, -ImportePago)) neto
                 FROM CREDITO.MovimientoCaja WHERE CajaDiarioId = d.CajaDiarioId AND Estado = 1) m
    WHERE d.IndCierre = 1 AND d.TransBoveda = 1 AND d.FechaIniOperacion >= @Desde),
b AS (
    SELECT CajaDiarioId, SUM(Importe) AS devuelto
    FROM CREDITO.BovedaMov
    WHERE Estado = 1 AND CajaDiarioId IS NOT NULL AND CodOperacion = 'TRE' AND IndEntrada = 1
    GROUP BY CajaDiarioId)
SELECT '2 cierre: devuelto a bóveda vs saldo real' AS verificacion, c.CajaDiarioId, c.FechaFinOperacion,
       c.saldo_real, ISNULL(b.devuelto, 0) AS devuelto_a_boveda,
       CAST(ISNULL(b.devuelto, 0) - c.saldo_real AS decimal(16,2)) AS diferencia
FROM c LEFT JOIN b ON b.CajaDiarioId = c.CajaDiarioId
WHERE ISNULL(b.devuelto, 0) <> c.saldo_real
ORDER BY ABS(ISNULL(b.devuelto, 0) - c.saldo_real) DESC;

/* 3. Movimientos activos registrados DESPUÉS del cierre de su caja (dinero que nunca llegó a la bóveda). ESPERADO: 0 filas. */
SELECT '3 movimiento posterior al cierre' AS verificacion, m.MovimientoCajaId, m.CajaDiarioId, m.Operacion,
       m.ImportePago, m.IndEntrada, m.FechaReg, d.FechaFinOperacion
FROM CREDITO.MovimientoCaja m
JOIN CREDITO.CajaDiario d ON d.CajaDiarioId = m.CajaDiarioId
WHERE d.IndCierre = 1 AND m.Estado = 1 AND d.FechaIniOperacion >= @Desde
  AND m.FechaReg > DATEADD(SECOND, 5, d.FechaFinOperacion);

/* 4. Bóveda: saldo guardado = inicial + entradas - salidas de sus movimientos. ESPERADO: 0 filas
      (la bóveda temporal ya cerrada 6764 es un caso histórico conocido). */
SELECT '4 bóveda: saldo guardado vs movimientos' AS verificacion, bv.BovedaId, bv.SaldoFinal,
       CAST(bv.SaldoInicial + ISNULL(x.neto, 0) AS decimal(16,2)) AS saldo_calculado
FROM CREDITO.Boveda bv
OUTER APPLY (SELECT SUM(IIF(IndEntrada = 1, Importe, -Importe)) neto
             FROM CREDITO.BovedaMov WHERE BovedaId = bv.BovedaId AND Estado = 1) x
WHERE bv.SaldoFinal <> CAST(bv.SaldoInicial + ISNULL(x.neto, 0) AS decimal(16,2));

/* 5. Caja vs cartera: cobrado en caja (CUO) = cuotas aplicadas + mora, por crédito. ESPERADO: 0 filas con cobrado > aplicado.
      El exceso es dinero cobrado que ninguna cuota absorbió (lo previene usp_PagarCuotaPagoLibre desde el script #57). */
WITH c AS (
    SELECT CreditoId, SUM(ImportePago) AS cobrado
    FROM CREDITO.MovimientoCaja WHERE Operacion = 'CUO' AND Estado = 1
      AND Descripcion NOT LIKE 'RENOVACION PRENDARIA%'   -- interés de un período nuevo: prorroga el vencimiento, no paga cuota
    GROUP BY CreditoId HAVING MAX(FechaReg) >= @Desde),
a AS (
    SELECT pp.CreditoId,
           -- Prendario (ProductoId 2): el abono libre amortiza capital y queda en PagoLibre aunque la cuota termine PAG.
           SUM(CASE WHEN pp.Estado = 'PAG' THEN pp.PagoCuota + IIF(cr.ProductoId = 2, ISNULL(pp.PagoLibre, 0), 0)
                    ELSE ISNULL(pp.PagoLibre, 0) END) AS aplicado,
           SUM(ISNULL(pp.ImporteMora, 0)) AS mora
    FROM CREDITO.PlanPago pp JOIN CREDITO.Credito cr ON cr.CreditoId = pp.CreditoId
    GROUP BY pp.CreditoId)
SELECT '5 cartera: cobrado sin aplicar' AS verificacion, c.CreditoId, c.cobrado, a.aplicado, a.mora,
       CAST(c.cobrado - a.aplicado - a.mora AS decimal(16,2)) AS sin_aplicar
FROM c JOIN a ON a.CreditoId = c.CreditoId
WHERE c.cobrado <> a.aplicado                       -- si coincide, la mora es solo devengada (aún sin cobrar)
  AND ABS(c.cobrado - a.aplicado - a.mora) >= 0.011
ORDER BY ABS(c.cobrado - a.aplicado - a.mora) DESC;

/* 6. Efectivo por caja nunca negativo (observación, no error: hoy la API valida contra el saldo total, no por medio). */
WITH n AS (
    SELECT d.CajaDiarioId, d.FechaIniOperacion, MAX(d.SaldoInicial) si,
           SUM(IIF(m.IndEntrada = 1, m.ImportePago, -m.ImportePago)) mov
    FROM CREDITO.CajaDiario d
    JOIN CREDITO.MovimientoCaja m ON m.CajaDiarioId = d.CajaDiarioId AND m.Estado = 1 AND ISNULL(m.TipoPagoId, 1) = 1
    WHERE d.FechaIniOperacion >= @Desde
    GROUP BY d.CajaDiarioId, d.FechaIniOperacion)
SELECT '6 caja con efectivo negativo' AS verificacion, CajaDiarioId, FechaIniOperacion,
       CAST(si + mov AS decimal(16,2)) AS efectivo_neto
FROM n WHERE si + mov < 0 ORDER BY si + mov;
