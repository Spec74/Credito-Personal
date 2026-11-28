-- Retira VENTAS.TarjetaPuntoDet (detalle huérfano: 0 uso en C#/usp).
-- Conserva VENTAS.TarjetaPunto (cabecera del canje de puntos).
-- Idempotente.

SET NOCOUNT ON;
GO

IF OBJECT_ID(N'VENTAS.TarjetaPuntoDet', N'U') IS NOT NULL
BEGIN
    -- FKs salientes desde la propia tabla
    DECLARE @sql nvarchar(max) = N'';
    SELECT @sql = @sql + N'ALTER TABLE VENTAS.TarjetaPuntoDet DROP CONSTRAINT ' + QUOTENAME(fk.name) + N';'
    FROM sys.foreign_keys AS fk
    WHERE fk.parent_object_id = OBJECT_ID(N'VENTAS.TarjetaPuntoDet');

    IF LEN(@sql) > 0
        EXEC sys.sp_executesql @sql;

    DROP TABLE VENTAS.TarjetaPuntoDet;
    PRINT N'OK: VENTAS.TarjetaPuntoDet eliminada.';
END
ELSE
    PRINT N'OK: VENTAS.TarjetaPuntoDet ya no existe.';
GO
