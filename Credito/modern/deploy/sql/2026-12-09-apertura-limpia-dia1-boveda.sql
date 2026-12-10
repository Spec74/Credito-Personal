/*
  Apertura limpia Día 1 (corte desde backup legacy cerrado de producción).
  Acuerdo confirmado con gerencia (2026-12-09):
    - Los saldos digitales arrastrados del legacy no son reales; solo el efectivo
      de cabecera de la bóveda principal abierta (S/ 112,503.00) es real.
    - NO se borra ningún medio de MAESTRO.ValorTabla ni ningún histórico de bóvedas cerradas.
    - Variantes obsoletas 6, 7, 8 se marcan como OBSOLETO.
    - Se aseguran las oficinas activas HUANTA y PICHARI con bóveda abierta en S/ 0.00
      y medios modernos en CREDITO.OficinaMedioPago.
    - En la bóveda abierta de Central se limpian los asientos automáticos de migración
      y los saldos digitales ficticios, dejando TipoPagoId = 1 (EFECTIVO) = SaldoFinal
      para arrancar con Diferencia = 0.00 en todas las sedes activas.
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;

BEGIN TRAN;

-- 1) Marcar variantes legacy de sede (6, 7, 8) como OBSOLETO (sin DELETE).
UPDATE MAESTRO.ValorTabla
SET DesCorta = N'OBSOLETO'
WHERE TablaId = 13
  AND ItemId IN (6, 7, 8)
  AND ISNULL(DesCorta, N'') <> N'OBSOLETO';

-- 2) Asegurar sucursales HUANTA y PICHARI activas (sin tocar OFICINA PRINCIPAL ni SUCURSAL AYACUCCHO inactiva).
IF NOT EXISTS (SELECT 1 FROM MAESTRO.Oficina WHERE UPPER(LTRIM(RTRIM(Denominacion))) LIKE N'%HUANTA%')
BEGIN
    INSERT INTO MAESTRO.Oficina (Denominacion, Descripcion, Telefono, IndPrincipal, Estado, UsuarioAsignadoId)
    VALUES (N'HUANTA', N'Sucursal Huanta', NULL, CAST(0 AS bit), CAST(1 AS bit), NULL);
END
ELSE
BEGIN
    UPDATE MAESTRO.Oficina
    SET Estado = CAST(1 AS bit), IndPrincipal = CAST(0 AS bit)
    WHERE UPPER(LTRIM(RTRIM(Denominacion))) LIKE N'%HUANTA%';
END

IF NOT EXISTS (SELECT 1 FROM MAESTRO.Oficina WHERE UPPER(LTRIM(RTRIM(Denominacion))) LIKE N'%PICHARI%')
BEGIN
    INSERT INTO MAESTRO.Oficina (Denominacion, Descripcion, Telefono, IndPrincipal, Estado, UsuarioAsignadoId)
    VALUES (N'PICHARI', N'Sucursal Pichari', NULL, CAST(0 AS bit), CAST(1 AS bit), NULL);
END
ELSE
BEGIN
    UPDATE MAESTRO.Oficina
    SET Estado = CAST(1 AS bit), IndPrincipal = CAST(0 AS bit)
    WHERE UPPER(LTRIM(RTRIM(Denominacion))) LIKE N'%PICHARI%';
END

-- 3) Asegurar bóveda principal abierta en S/ 0.00 para cada oficina activa que no tenga una.
INSERT INTO CREDITO.Boveda (
    OficinaId, SaldoInicial, Entradas, Salidas, SaldoFinal,
    FechaIniOperacion, FechaFinOperacion, IndCierre, IndTemporal
)
SELECT
    o.OficinaId, 0.00, 0.00, 0.00, 0.00,
    dbo.ufnFecha(), NULL, CAST(0 AS bit), CAST(0 AS bit)
FROM MAESTRO.Oficina AS o
WHERE o.Estado = CAST(1 AS bit)
  AND NOT EXISTS (
      SELECT 1
      FROM CREDITO.Boveda AS b
      WHERE b.OficinaId = o.OficinaId
        AND b.IndCierre = CAST(0 AS bit)
        AND b.IndTemporal = CAST(0 AS bit)
  );

-- 4) Sembrar medios de pago modernos (1,2,3,4,5,9) en CREDITO.OficinaMedioPago para sucursales nuevas.
INSERT INTO CREDITO.OficinaMedioPago (
    OficinaId, ParentOficinaMedioPagoId, TipoPagoId, Nombre, MarcaCodigo,
    Orden, Activo, EsDigital, UsaCelular, Telefono, UsaCuenta, NumeroCuenta,
    Cci, UsaQr, QrEmvPayload, QrNota, FamiliaCodigo, SoloCentral,
    CreatedAtUtc, UpdatedAtUtc
)
SELECT
    o.OficinaId,
    NULL,
    src.TipoPagoId,
    src.Nombre,
    src.MarcaCodigo,
    src.Orden,
    CAST(1 AS bit),
    src.EsDigital,
    src.UsaCelular,
    NULL,
    src.UsaCuenta,
    NULL,
    NULL,
    src.UsaQr,
    NULL,
    NULL,
    src.FamiliaCodigo,
    CAST(0 AS bit),
    SYSUTCDATETIME(),
    SYSUTCDATETIME()
FROM MAESTRO.Oficina AS o
CROSS JOIN CREDITO.OficinaMedioPago AS src
WHERE o.Estado = CAST(1 AS bit)
  AND ISNULL(o.IndPrincipal, 0) = 0
  AND src.OficinaId = (SELECT TOP (1) OficinaId FROM MAESTRO.Oficina WHERE IndPrincipal = CAST(1 AS bit) AND Estado = CAST(1 AS bit) ORDER BY OficinaId)
  AND src.TipoPagoId IN (1, 2, 3, 4, 5, 9)
  AND NOT EXISTS (
      SELECT 1
      FROM CREDITO.OficinaMedioPago AS omp
      WHERE omp.OficinaId = o.OficinaId
        AND omp.TipoPagoId = src.TipoPagoId
  );

-- 5) Limpiar la bóveda abierta de Central (IndPrincipal = 1) para arrancar Día 1 con efectivo real = SaldoFinal.
DECLARE @OficinaCentralId INT = (
    SELECT TOP (1) OficinaId
    FROM MAESTRO.Oficina
    WHERE IndPrincipal = CAST(1 AS bit) AND Estado = CAST(1 AS bit)
    ORDER BY OficinaId
);

DECLARE @BovedaCentralId INT = (
    SELECT TOP (1) BovedaId
    FROM CREDITO.Boveda
    WHERE OficinaId = @OficinaCentralId
      AND IndCierre = CAST(0 AS bit)
      AND IndTemporal = CAST(0 AS bit)
    ORDER BY BovedaId DESC
);

IF @BovedaCentralId IS NULL
BEGIN
    ROLLBACK;
    RAISERROR(N'No se encontró bóveda abierta en Oficina Principal.', 16, 1);
    RETURN;
END

-- Eliminar únicamente los asientos sintéticos de migración recién creados en la bóveda abierta de Día 1.
DELETE FROM CREDITO.BovedaMov
WHERE BovedaId = @BovedaCentralId
  AND Glosa LIKE N'MIGRACION %GERENTE%';

DECLARE @EfectivoReal DECIMAL(16, 2) = (
    SELECT SaldoInicial FROM CREDITO.Boveda WHERE BovedaId = @BovedaCentralId
);

-- Dejar BovedaCuenta de la bóveda abierta de Central únicamente con Efectivo real = SaldoInicial.
DELETE FROM CREDITO.BovedaCuenta
WHERE BovedaId = @BovedaCentralId;

INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
VALUES (@BovedaCentralId, 1, @EfectivoReal);

EXEC CREDITO.usp_ActualizarSaldosBoveda @BovedaId = @BovedaCentralId;

-- Limpiar BovedaCuenta en cero de sucursales activas abiertas (sin movimientos)
DELETE bc
FROM CREDITO.BovedaCuenta AS bc
INNER JOIN CREDITO.Boveda AS b ON b.BovedaId = bc.BovedaId
INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = b.OficinaId
WHERE o.Estado = CAST(1 AS bit)
  AND ISNULL(o.IndPrincipal, 0) = 0
  AND b.IndCierre = CAST(0 AS bit)
  AND b.IndTemporal = CAST(0 AS bit)
  AND bc.SaldoInicial = 0;

COMMIT;

PRINT '=== VERIFICACION APERTURA LIMPIA DIA 1 (OFICINAS ACTIVAS) ===';
SELECT
    o.OficinaId,
    o.Denominacion,
    o.IndPrincipal,
    b.BovedaId,
    b.SaldoInicial,
    b.Entradas,
    b.Salidas,
    b.SaldoFinal,
    CAST(ISNULL(m.SumaMedios, 0) AS decimal(16, 2)) AS SumaMedios,
    CAST(ISNULL(m.SumaMedios, 0) - b.SaldoFinal AS decimal(16, 2)) AS Diferencia
FROM MAESTRO.Oficina AS o
INNER JOIN CREDITO.Boveda AS b
    ON b.OficinaId = o.OficinaId
   AND b.IndCierre = CAST(0 AS bit)
   AND b.IndTemporal = CAST(0 AS bit)
OUTER APPLY (
    SELECT SUM(ISNULL(bc.SaldoInicial, 0)) AS SumaMedios
    FROM CREDITO.BovedaCuenta AS bc
    WHERE bc.BovedaId = b.BovedaId
) AS m
WHERE o.Estado = CAST(1 AS bit)
ORDER BY o.IndPrincipal DESC, o.OficinaId;

PRINT '=== MEDIOS CONFIGURADOS POR OFICINA ACTIVA ===';
SELECT
    o.OficinaId,
    o.Denominacion,
    COUNT(*) AS MediosActivos
FROM CREDITO.OficinaMedioPago AS omp
INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = omp.OficinaId
WHERE o.Estado = CAST(1 AS bit) AND omp.Activo = CAST(1 AS bit)
GROUP BY o.OficinaId, o.Denominacion
ORDER BY o.OficinaId;
