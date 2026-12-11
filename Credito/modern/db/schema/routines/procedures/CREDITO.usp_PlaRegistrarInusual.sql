
CREATE   PROC [CREDITO].[usp_PlaRegistrarInusual]
    @OficinaId int,
    @PersonaId int,
    @CreditoId int = NULL,
    @Calificacion varchar(12),
    @Motivo varchar(500),
    @UsuarioId int
AS
BEGIN
    SET NOCOUNT ON;

    IF @OficinaId IS NULL OR @OficinaId < 1
       OR @PersonaId IS NULL OR @PersonaId < 1
       OR @UsuarioId IS NULL OR @UsuarioId < 1
       OR NULLIF(LTRIM(RTRIM(@Motivo)), N'') IS NULL
    BEGIN
        RAISERROR(N'Datos de bitácora incompletos.', 16, 1);
        RETURN;
    END;

    SET @Calificacion = UPPER(LTRIM(RTRIM(@Calificacion)));
    IF @Calificacion NOT IN (N'INUSUAL', N'SOSPECHOSA', N'DESCARTADA')
    BEGIN
        RAISERROR(N'Calificación no válida.', 16, 1);
        RETURN;
    END;

    IF NOT EXISTS (SELECT 1 FROM MAESTRO.Persona WHERE PersonaId = @PersonaId)
    BEGIN
        RAISERROR(N'Persona no encontrada.', 16, 1);
        RETURN;
    END;

    IF @CreditoId IS NOT NULL AND @CreditoId > 0
       AND NOT EXISTS (
            SELECT 1
            FROM CREDITO.Credito
            WHERE CreditoId = @CreditoId
              AND OficinaId = @OficinaId
              AND PersonaId = @PersonaId)
    BEGIN
        RAISERROR(N'Crédito no encontrado en la sede.', 16, 1);
        RETURN;
    END;

    INSERT INTO CREDITO.PlaInusual (
        OficinaId, PersonaId, CreditoId, Calificacion, Motivo, UsuarioRegId, FechaReg)
    VALUES (
        @OficinaId,
        @PersonaId,
        NULLIF(@CreditoId, 0),
        @Calificacion,
        LEFT(LTRIM(RTRIM(@Motivo)), 500),
        @UsuarioId,
        dbo.ufnFecha());

    SELECT
        SCOPE_IDENTITY() AS PlaInusualId,
        @Calificacion AS Calificacion;
END
