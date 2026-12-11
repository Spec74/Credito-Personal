
CREATE   PROC [MAESTRO].[usp_AgendaDescartar]
    @EventoId int,
    @UsuarioId int
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (
        SELECT 1 FROM MAESTRO.AgendaDescarte
        WHERE EventoId = @EventoId AND UsuarioId = @UsuarioId)
    BEGIN
        INSERT INTO MAESTRO.AgendaDescarte (EventoId, UsuarioId, FechaReg)
        VALUES (@EventoId, @UsuarioId, dbo.ufnFecha());
    END;
    SELECT @EventoId AS EventoId;
END
