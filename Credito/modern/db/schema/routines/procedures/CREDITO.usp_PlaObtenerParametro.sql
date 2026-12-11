
CREATE   PROC [CREDITO].[usp_PlaObtenerParametro]
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        p.PlaParametroId,
        p.IndividualUsd,
        p.MultipleUsd,
        p.UmbralIndividualMenorUsd,
        p.UmbralMultipleMenorUsd,
        CAST(COALESCE(p.UmbralIndividualMenorUsd, p.IndividualUsd) AS decimal(18, 2))
            AS IndividualEfectivoUsd,
        CAST(COALESCE(p.UmbralMultipleMenorUsd, p.MultipleUsd) AS decimal(18, 2))
            AS MultipleEfectivoUsd,
        p.TcVentaMesAnterior,
        p.TcPeriodo,
        p.FuenteNorma,
        CASE WHEN p.TcVentaMesAnterior IS NULL OR p.TcVentaMesAnterior <= 0
             THEN CAST(0 AS bit) ELSE CAST(1 AS bit) END AS TieneTipoCambio
    FROM CREDITO.PlaParametro AS p
    WHERE p.PlaParametroId = 1;
END
