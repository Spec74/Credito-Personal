
CREATE   PROC [CREDITO].[usp_PlaGuardarParametro]
    @TcVentaMesAnterior decimal(12, 4) = NULL,
    @TcPeriodo char(7) = NULL,
    @UmbralIndividualMenorUsd decimal(18, 2) = NULL,
    @UmbralMultipleMenorUsd decimal(18, 2) = NULL,
    @UsuarioId int
AS
BEGIN
    SET NOCOUNT ON;

    IF @UsuarioId IS NULL OR @UsuarioId < 1
    BEGIN
        RAISERROR(N'Usuario inválido.', 16, 1);
        RETURN;
    END;

    DECLARE @IndividualUsd decimal(18, 2);
    DECLARE @MultipleUsd decimal(18, 2);

    SELECT
        @IndividualUsd = IndividualUsd,
        @MultipleUsd = MultipleUsd
    FROM CREDITO.PlaParametro
    WHERE PlaParametroId = 1;

    IF @IndividualUsd IS NULL
    BEGIN
        RAISERROR(N'Falta fila CREDITO.PlaParametro.', 16, 1);
        RETURN;
    END;

    IF @TcVentaMesAnterior IS NOT NULL AND @TcVentaMesAnterior <= 0
    BEGIN
        RAISERROR(N'El tipo de cambio SBS debe ser mayor que cero.', 16, 1);
        RETURN;
    END;

    IF @UmbralIndividualMenorUsd IS NOT NULL
       AND (@UmbralIndividualMenorUsd <= 0 OR @UmbralIndividualMenorUsd > @IndividualUsd)
    BEGIN
        RAISERROR(N'El umbral menor individual debe ser > 0 y no superar el piso legal.', 16, 1);
        RETURN;
    END;

    IF @UmbralMultipleMenorUsd IS NOT NULL
       AND (@UmbralMultipleMenorUsd <= 0 OR @UmbralMultipleMenorUsd > @MultipleUsd)
    BEGIN
        RAISERROR(N'El umbral menor múltiple debe ser > 0 y no superar el piso legal.', 16, 1);
        RETURN;
    END;

    UPDATE CREDITO.PlaParametro
    SET TcVentaMesAnterior = @TcVentaMesAnterior,
        TcPeriodo = NULLIF(LTRIM(RTRIM(@TcPeriodo)), N''),
        UmbralIndividualMenorUsd = @UmbralIndividualMenorUsd,
        UmbralMultipleMenorUsd = @UmbralMultipleMenorUsd,
        UsuarioModId = @UsuarioId,
        FechaMod = dbo.ufnFecha()
    WHERE PlaParametroId = 1;

    EXEC CREDITO.usp_PlaObtenerParametro;
END
