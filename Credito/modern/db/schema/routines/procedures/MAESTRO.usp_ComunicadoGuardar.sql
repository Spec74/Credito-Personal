
CREATE   PROC [MAESTRO].[usp_ComunicadoGuardar]
    @ComunicadoId int = NULL,
    @Titulo varchar(160),
    @Cuerpo varchar(4000),
    @Alcance varchar(12),
    @OficinaId int,
    @FechaIni datetime,
    @FechaFin datetime = NULL,
    @UsuarioId int
AS
BEGIN
    SET NOCOUNT ON;

    IF NULLIF(LTRIM(RTRIM(@Titulo)), N'') IS NULL
       OR NULLIF(LTRIM(RTRIM(@Cuerpo)), N'') IS NULL
       OR @UsuarioId IS NULL OR @UsuarioId < 1
    BEGIN
        RAISERROR(N'Datos del aviso incompletos.', 16, 1);
        RETURN;
    END;

    SET @Alcance = UPPER(LTRIM(RTRIM(@Alcance)));
    IF @Alcance NOT IN (N'RED', N'OFICINA')
    BEGIN
        RAISERROR(N'Alcance no válido.', 16, 1);
        RETURN;
    END;

    IF @Alcance = N'OFICINA' AND (@OficinaId IS NULL OR @OficinaId < 1)
    BEGIN
        RAISERROR(N'Elija la sede donde será visible el aviso.', 16, 1);
        RETURN;
    END;

    IF @Alcance = N'OFICINA'
       AND NOT EXISTS (SELECT 1 FROM MAESTRO.Oficina WHERE OficinaId = @OficinaId AND Estado = 1)
    BEGIN
        RAISERROR(N'La sede no existe o está inactiva.', 16, 1);
        RETURN;
    END;

    IF @FechaFin IS NOT NULL AND @FechaFin < @FechaIni
    BEGIN
        RAISERROR(N'La fecha fin no puede ser anterior al inicio.', 16, 1);
        RETURN;
    END;

    IF @ComunicadoId IS NULL OR @ComunicadoId < 1
    BEGIN
        INSERT INTO MAESTRO.Comunicado (
            Titulo, Cuerpo, Alcance, OficinaId, FechaIni, FechaFin, Estado, UsuarioRegId, FechaReg)
        VALUES (
            LEFT(LTRIM(RTRIM(@Titulo)), 160),
            LEFT(LTRIM(RTRIM(@Cuerpo)), 4000),
            @Alcance,
            CASE WHEN @Alcance = N'RED' THEN NULL ELSE @OficinaId END,
            @FechaIni,
            @FechaFin,
            1,
            @UsuarioId,
            dbo.ufnFecha());
        SET @ComunicadoId = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
        UPDATE MAESTRO.Comunicado
        SET Titulo = LEFT(LTRIM(RTRIM(@Titulo)), 160),
            Cuerpo = LEFT(LTRIM(RTRIM(@Cuerpo)), 4000),
            Alcance = @Alcance,
            OficinaId = CASE WHEN @Alcance = N'RED' THEN NULL ELSE @OficinaId END,
            FechaIni = @FechaIni,
            FechaFin = @FechaFin
        WHERE ComunicadoId = @ComunicadoId
          AND Estado = CAST(1 AS bit);
        IF @@ROWCOUNT = 0
        BEGIN
            RAISERROR(N'Aviso no encontrado.', 16, 1);
            RETURN;
        END
    END;

    SELECT @ComunicadoId AS ComunicadoId;
END
