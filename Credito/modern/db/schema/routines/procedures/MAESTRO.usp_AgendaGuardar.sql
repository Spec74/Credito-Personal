
CREATE   PROC [MAESTRO].[usp_AgendaGuardar]
    @EventoId int = NULL,
    @Titulo varchar(160),
    @Notas varchar(1000) = NULL,
    @FechaIni datetime,
    @FechaFin datetime = NULL,
    @TodoElDia bit,
    @RecordatorioMinutos int = NULL,
    @Alcance varchar(12),
    @OficinaId int,
    @UsuarioId int
AS
BEGIN
    SET NOCOUNT ON;
    IF NULLIF(LTRIM(RTRIM(@Titulo)), N'') IS NULL OR @FechaIni IS NULL
    BEGIN
        RAISERROR(N'Datos de agenda incompletos.', 16, 1);
        RETURN;
    END;
    SET @Alcance = UPPER(LTRIM(RTRIM(@Alcance)));
    IF @Alcance NOT IN (N'PERSONAL', N'OFICINA')
    BEGIN
        RAISERROR(N'Alcance de agenda no válido.', 16, 1);
        RETURN;
    END;

    IF @EventoId IS NULL OR @EventoId < 1
    BEGIN
        INSERT INTO MAESTRO.AgendaEvento (
            Titulo, Notas, FechaIni, FechaFin, TodoElDia, RecordatorioMinutos,
            Alcance, OficinaId, UsuarioId, Estado, UsuarioRegId, FechaReg)
        VALUES (
            LEFT(LTRIM(RTRIM(@Titulo)), 160),
            NULLIF(LTRIM(RTRIM(@Notas)), N''),
            @FechaIni,
            @FechaFin,
            @TodoElDia,
            @RecordatorioMinutos,
            @Alcance,
            CASE WHEN @Alcance = N'OFICINA' THEN @OficinaId ELSE NULL END,
            @UsuarioId,
            1,
            @UsuarioId,
            dbo.ufnFecha());
        SET @EventoId = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
        UPDATE MAESTRO.AgendaEvento
        SET Titulo = LEFT(LTRIM(RTRIM(@Titulo)), 160),
            Notas = NULLIF(LTRIM(RTRIM(@Notas)), N''),
            FechaIni = @FechaIni,
            FechaFin = @FechaFin,
            TodoElDia = @TodoElDia,
            RecordatorioMinutos = @RecordatorioMinutos,
            Alcance = @Alcance,
            OficinaId = CASE WHEN @Alcance = N'OFICINA' THEN @OficinaId ELSE NULL END
        WHERE EventoId = @EventoId
          AND Estado = 1
          AND UsuarioId = @UsuarioId;
        IF @@ROWCOUNT = 0
        BEGIN
            RAISERROR(N'Evento no encontrado o no es suyo.', 16, 1);
            RETURN;
        END
    END;
    SELECT @EventoId AS EventoId;
END
