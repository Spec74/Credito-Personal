/*
  Renombra menú prendario: quita etiquetas legacy CREDI / PRENDARIO - *.
  Rutas MVC (Prendario, Prendario/Create) se mantienen; MenuSpaPathResolver → SPA.

  Antes → Después
  CREDI PRENDARIO      → Prendario
  PRENDARIO - Listado  → Cartera
  PRENDARIO - Nuevo    → Nuevo
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRAN;

UPDATE m
SET m.Denominacion = N'Prendario'
FROM MAESTRO.Menu AS m
WHERE m.Denominacion = N'CREDI PRENDARIO'
  AND m.IndPadre = 1;

UPDATE m
SET m.Denominacion = N'Cartera'
FROM MAESTRO.Menu AS m
WHERE m.Denominacion = N'PRENDARIO - Listado';

UPDATE m
SET m.Denominacion = N'Nuevo'
FROM MAESTRO.Menu AS m
WHERE m.Denominacion = N'PRENDARIO - Nuevo';

/* Idempotente si aún no existen (BD fresca) */
IF NOT EXISTS (SELECT 1 FROM MAESTRO.Menu WHERE Denominacion = N'Prendario' AND IndPadre = 1)
BEGIN
    INSERT INTO MAESTRO.Menu (Denominacion, Modulo, Url, Icono, IndPadre, Orden, Referencia)
    VALUES (N'Prendario', N'', NULL, N'img/icons/packs/fugue/16x16/box.png', 1, 70.0, NULL);
END;

IF NOT EXISTS (
    SELECT 1 FROM MAESTRO.Menu
    WHERE Denominacion IN (N'Cartera', N'PRENDARIO - Listado') AND Modulo = N'PRENDARIO')
BEGIN
    INSERT INTO MAESTRO.Menu (Denominacion, Modulo, Url, Icono, IndPadre, Orden, Referencia)
    VALUES (N'Cartera', N'PRENDARIO', N'Prendario', N'icon-list', 0, 70.1, 70.0);
END;

IF NOT EXISTS (
    SELECT 1 FROM MAESTRO.Menu
    WHERE Denominacion IN (N'Nuevo', N'PRENDARIO - Nuevo') AND Modulo = N'PRENDARIO')
BEGIN
    INSERT INTO MAESTRO.Menu (Denominacion, Modulo, Url, Icono, IndPadre, Orden, Referencia)
    VALUES (N'Nuevo', N'PRENDARIO', N'Prendario/Create', N'icon-list', 0, 70.2, 70.0);
END;

INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
SELECT r.RolId, m.MenuId
FROM MAESTRO.Rol AS r
CROSS JOIN MAESTRO.Menu AS m
WHERE r.Denominacion = N'ANALISTA'
  AND m.Denominacion IN (N'Cartera', N'Nuevo')
  AND m.Modulo = N'PRENDARIO'
  AND NOT EXISTS (
      SELECT 1 FROM MAESTRO.RolMenu AS rm
      WHERE rm.RolId = r.RolId AND rm.MenuId = m.MenuId);

COMMIT TRAN;

SELECT MenuId, Denominacion, Modulo, Url, IndPadre, Orden, Referencia
FROM MAESTRO.Menu
WHERE Modulo = N'PRENDARIO'
   OR (Denominacion = N'Prendario' AND IndPadre = 1)
ORDER BY Orden, MenuId;
