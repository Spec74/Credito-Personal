
CREATE   PROC [CREDITO].[usp_PlaCandidatosRo]
    @OficinaId int,
    @Anio int,
    @Mes int
AS
BEGIN
    SET NOCOUNT ON;

    IF @OficinaId IS NULL OR @OficinaId < 1
       OR @Anio IS NULL OR @Anio < 2000
       OR @Mes IS NULL OR @Mes < 1 OR @Mes > 12
    BEGIN
        RAISERROR(N'Oficina y periodo inválidos.', 16, 1);
        RETURN;
    END;

    DECLARE @Desde datetime = DATEFROMPARTS(@Anio, @Mes, 1);
    DECLARE @Hasta datetime = DATEADD(MONTH, 1, @Desde);
    DECLARE @IndividualUsd decimal(18, 2);
    DECLARE @MultipleUsd decimal(18, 2);
    DECLARE @Tc decimal(12, 4);
    DECLARE @TieneTc bit;
    DECLARE @UmbralIndividualPen decimal(18, 2);
    DECLARE @UmbralMultiplePen decimal(18, 2);

    SELECT
        @IndividualUsd = COALESCE(UmbralIndividualMenorUsd, IndividualUsd),
        @MultipleUsd = COALESCE(UmbralMultipleMenorUsd, MultipleUsd),
        @Tc = TcVentaMesAnterior
    FROM CREDITO.PlaParametro
    WHERE PlaParametroId = 1;

    SET @TieneTc = CASE WHEN @Tc IS NULL OR @Tc <= 0 THEN 0 ELSE 1 END;
    SET @UmbralIndividualPen = CASE WHEN @TieneTc = 1 THEN @IndividualUsd * @Tc END;
    SET @UmbralMultiplePen = CASE WHEN @TieneTc = 1 THEN @MultipleUsd * @Tc END;

    ;WITH Ops AS (
        SELECT
            CAST(N'DESEMBOLSO' AS varchar(16)) AS Tipo,
            c.CreditoId,
            c.PersonaId,
            c.OficinaId,
            CAST(COALESCE(c.MontoDesembolso, c.MontoCredito) AS decimal(16, 2)) AS Monto,
            CAST(COALESCE(c.FechaDesembolso, c.FechaReg) AS datetime) AS FechaOp
        FROM CREDITO.Credito AS c
        WHERE c.OficinaId = @OficinaId
          AND c.FechaDesembolso IS NOT NULL
          AND c.FechaDesembolso >= @Desde
          AND c.FechaDesembolso < @Hasta

        UNION ALL

        SELECT
            CAST(N'COBRANZA' AS varchar(16)),
            mc.CreditoId,
            COALESCE(mc.PersonaId, c.PersonaId),
            cj.OficinaId,
            CAST(mc.ImportePago AS decimal(16, 2)),
            mc.FechaReg
        FROM CREDITO.MovimientoCaja AS mc
        INNER JOIN CREDITO.CajaDiario AS cd ON cd.CajaDiarioId = mc.CajaDiarioId
        INNER JOIN CREDITO.Caja AS cj ON cj.CajaId = cd.CajaId
        LEFT JOIN CREDITO.Credito AS c ON c.CreditoId = mc.CreditoId
        WHERE cj.OficinaId = @OficinaId
          AND mc.Estado = CAST(1 AS bit)
          AND mc.IndEntrada = CAST(1 AS bit)
          AND mc.Operacion = 'CUO'
          AND mc.ImportePago > 0
          AND mc.FechaReg >= @Desde
          AND mc.FechaReg < @Hasta
    ),
    Multiples AS (
        SELECT
            o.PersonaId,
            SUM(o.Monto) AS MontoMes
        FROM Ops AS o
        WHERE o.PersonaId IS NOT NULL
        GROUP BY o.PersonaId
    )
    SELECT
        o.Tipo,
        o.CreditoId,
        o.PersonaId,
        p.NumeroDocumento,
        p.NombreCompleto,
        o.Monto,
        o.FechaOp,
        CASE
            WHEN @TieneTc = 0 THEN CAST(0 AS bit)
            WHEN o.Monto >= @UmbralIndividualPen THEN CAST(1 AS bit)
            WHEN m.MontoMes >= @UmbralMultiplePen THEN CAST(1 AS bit)
            ELSE CAST(0 AS bit)
        END AS SuperaUmbral,
        CASE
            WHEN @TieneTc = 0 THEN N'Falta tipo de cambio SBS (promedio venta mes anterior)'
            WHEN o.Monto >= @UmbralIndividualPen THEN N'RO individual'
            WHEN m.MontoMes >= @UmbralMultiplePen THEN N'RO múltiples del mes'
            ELSE N'Bajo umbral'
        END AS MotivoRo,
        CASE WHEN NULLIF(LTRIM(RTRIM(p.NumeroDocumento)), N'') IS NULL
             THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS FaltaDocumento,
        CASE WHEN NULLIF(LTRIM(RTRIM(p.Direccion)), N'') IS NULL
             THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS FaltaDireccion,
        CASE WHEN cl.ActividadEconId IS NULL
             THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END AS FaltaOcupacion,
        @IndividualUsd AS IndividualEfectivoUsd,
        @MultipleUsd AS MultipleEfectivoUsd,
        @Tc AS TcVentaMesAnterior,
        @UmbralIndividualPen AS UmbralIndividualPen,
        @UmbralMultiplePen AS UmbralMultiplePen,
        @TieneTc AS TieneTipoCambio,
        m.MontoMes
    FROM Ops AS o
    LEFT JOIN MAESTRO.Persona AS p ON p.PersonaId = o.PersonaId
    LEFT JOIN MAESTRO.Cliente AS cl ON cl.PersonaId = o.PersonaId
    LEFT JOIN Multiples AS m ON m.PersonaId = o.PersonaId
    ORDER BY
        CASE
            WHEN @TieneTc = 1 AND o.Monto >= @UmbralIndividualPen THEN 0
            WHEN @TieneTc = 1 AND m.MontoMes >= @UmbralMultiplePen THEN 1
            ELSE 2
        END,
        o.Monto DESC,
        o.FechaOp DESC;
END
