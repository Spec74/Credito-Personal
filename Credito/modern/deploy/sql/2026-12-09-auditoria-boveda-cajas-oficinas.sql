-- ============================================================================
-- Auditoría de consistencia Bóveda y Caja Diario por Oficina (Solo Lectura)
-- Fecha: 2026-12-09 · Rama: Eber-migracion
-- Verifica:
--   1) Cuadre de bóvedas abiertas (SaldoInicial + Entradas - Salidas = SaldoFinal)
--   2) Cuadre de cajas abiertas por oficina (incl. redondeo efectivo S/ 0.10)
--   3) Movimientos de migración de medios en Bóveda Principal
-- ============================================================================

PRINT '=== 1. BOVEDAS ABIERTAS POR OFICINA ===';
SELECT b.BovedaId,
       b.OficinaId,
       o.Denominacion AS Oficina,
       b.SaldoInicial,
       b.Entradas,
       b.Salidas,
       b.SaldoFinal,
       (b.SaldoInicial + b.Entradas - b.Salidas) AS Calculado,
       b.SaldoFinal - (b.SaldoInicial + b.Entradas - b.Salidas) AS Diferencia
FROM CREDITO.Boveda AS b
INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = b.OficinaId
WHERE b.IndCierre = 0
ORDER BY b.OficinaId, b.BovedaId;

PRINT '=== 2. CAJAS ABIERTAS POR OFICINA (DETALLE Y REDONDEO 0.10) ===';
SELECT c.OficinaId,
       o.Denominacion AS Oficina,
       cd.CajaDiarioId,
       c.Denominacion AS Caja,
       u.NombreUsuario,
       cd.SaldoInicial,
       cd.Entradas,
       cd.Salidas,
       cd.SaldoFinal,
       cd.SaldoFinal - (cd.SaldoInicial + cd.Entradas - cd.Salidas) AS DiffRedondeo
FROM CREDITO.CajaDiario AS cd
INNER JOIN CREDITO.Caja AS c ON c.CajaId = cd.CajaId
INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = cd.UsuarioAsignadoId
WHERE cd.IndCierre = 0
ORDER BY c.OficinaId, cd.CajaDiarioId;

PRINT '=== 3. TOTAL EFECTIVO EN CAJAS ABIERTAS POR OFICINA ===';
SELECT c.OficinaId,
       o.Denominacion AS Oficina,
       COUNT(*) AS CajasAbiertas,
       SUM(cd.SaldoFinal) AS TotalEnCajas
FROM CREDITO.CajaDiario AS cd
INNER JOIN CREDITO.Caja AS c ON c.CajaId = cd.CajaId
INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
WHERE cd.IndCierre = 0
GROUP BY c.OficinaId, o.Denominacion
ORDER BY c.OficinaId;

PRINT '=== 4. ASIENTOS DE MIGRACION DE MEDIOS (BOVEDA PRINCIPAL) ===';
SELECT bm.MovimientoBovedaId,
       bm.BovedaId,
       bm.FechaReg,
       bm.CodOperacion,
       bm.Importe,
       bm.IndEntrada,
       bm.Glosa
FROM CREDITO.BovedaMov AS bm
WHERE bm.Glosa LIKE '%MIGRACION%GERENTE%'
ORDER BY bm.MovimientoBovedaId;
