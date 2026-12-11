
CREATE   FUNCTION [dbo].[ufnFecha]()
RETURNS DATETIME
AS
BEGIN
    -- UTC â†’ hora civil PerÃº (sin DST). No usar GETDATE()+N.
    RETURN CONVERT(
        DATETIME,
        (SYSUTCDATETIME() AT TIME ZONE N'UTC') AT TIME ZONE N'SA Pacific Standard Time'
    );
END
