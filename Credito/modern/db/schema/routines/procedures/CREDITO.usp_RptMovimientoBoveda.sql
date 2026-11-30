-- Informe de movimientos de una sesión de bóveda.
-- Agente / UsuarioReg = quien registró (BovedaMov.UsuarioRegId).
-- AgenteCaja = responsable de caja diaria vinculada (si hay).
-- Idempotente (CREATE OR ALTER).

SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE [CREDITO].[usp_RptMovimientoBoveda]
    @BovedaId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @BovedaId IS NULL
        SELECT @BovedaId = BovedaId
        FROM CREDITO.Boveda
        WHERE IndCierre = 0;

    IF @BovedaId IS NULL OR @BovedaId < 1
    BEGIN
        RAISERROR(N'BovedaId es obligatorio.', 16, 1);
        RETURN;
    END

    SELECT
        M.MovimientoBovedaId,
        M.FechaReg,
        M.CodOperacion,
        M.Glosa,
        CASE WHEN M.IndEntrada = 1 THEN M.Importe ELSE NULL END AS Entrada,
        CASE WHEN M.IndEntrada = 0 THEN M.Importe ELSE NULL END AS Salida,
        VT.Denominacion AS TipoPago,
        /* Quien registró el asiento (fondeo, remesa, ingreso, TRE, etc.). */
        ISNULL(PReg.NombreCompleto, N'') AS UsuarioReg,
        /* Cajero de la caja diaria vinculada (si el mov. viene de caja). */
        ISNULL(PCaja.NombreCompleto, N'') AS AgenteCaja,
        /* Columna legacy «Agente»: prioriza quien registró; si no, cajero. */
        COALESCE(
            NULLIF(LTRIM(RTRIM(PReg.NombreCompleto)), N''),
            NULLIF(LTRIM(RTRIM(PCaja.NombreCompleto)), N''),
            N'') AS Agente
    FROM CREDITO.BovedaMov AS M
    LEFT JOIN MAESTRO.Usuario AS UReg ON UReg.UsuarioId = M.UsuarioRegId
    LEFT JOIN MAESTRO.Persona AS PReg ON PReg.PersonaId = UReg.PersonaId
    LEFT JOIN CREDITO.CajaDiario AS C ON M.CajaDiarioId = C.CajaDiarioId
    LEFT JOIN MAESTRO.Usuario AS UCaja ON UCaja.UsuarioId = C.UsuarioAsignadoId
    LEFT JOIN MAESTRO.Persona AS PCaja ON PCaja.PersonaId = UCaja.PersonaId
    LEFT JOIN MAESTRO.ValorTabla AS VT
        ON VT.TablaId = 13 AND VT.ItemId = M.TipoPagoId
    WHERE M.Estado = 1
      AND M.BovedaId = @BovedaId
    ORDER BY M.FechaReg, M.MovimientoBovedaId;
END
GO
