
CREATE   PROC [MAESTRO].[usp_AgendaBaja]
    @EventoId int,
    @UsuarioId int
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE MAESTRO.AgendaEvento
    SET Estado = 0
    WHERE EventoId = @EventoId
      AND Estado = 1
      AND UsuarioId = @UsuarioId;
    SELECT @@ROWCOUNT AS Filas;
END
