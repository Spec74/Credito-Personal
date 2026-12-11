
CREATE   PROC [CREDITO].[usp_PlaListarInusual]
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

    SELECT
        i.PlaInusualId,
        i.OficinaId,
        i.PersonaId,
        p.NumeroDocumento,
        p.NombreCompleto,
        i.CreditoId,
        i.Calificacion,
        i.Motivo,
        i.UsuarioRegId,
        u.NombreUsuario,
        i.FechaReg
    FROM CREDITO.PlaInusual AS i
    INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = i.PersonaId
    LEFT JOIN MAESTRO.Usuario AS u ON u.UsuarioId = i.UsuarioRegId
    WHERE i.OficinaId = @OficinaId
      AND i.FechaReg >= @Desde
      AND i.FechaReg < @Hasta
    ORDER BY i.FechaReg DESC;
END
