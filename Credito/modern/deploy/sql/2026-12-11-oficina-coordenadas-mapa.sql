-- Coordenadas operativas de sedes para anclar el mapa del dashboard
-- cuando aún no hay GPS de clientes (cobranza diaria lo irá completando).
-- Idempotente: solo rellena Latitud/Longitud si están NULL o en 0.

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF COL_LENGTH(N'MAESTRO.Oficina', N'Latitud') IS NULL
    ALTER TABLE MAESTRO.Oficina ADD Latitud decimal(11, 8) NULL;
IF COL_LENGTH(N'MAESTRO.Oficina', N'Longitud') IS NULL
    ALTER TABLE MAESTRO.Oficina ADD Longitud decimal(11, 8) NULL;
GO

UPDATE MAESTRO.Oficina
SET Latitud = -13.15878000,
    Longitud = -74.22321000
WHERE OficinaId = 1
  AND (Latitud IS NULL OR Longitud IS NULL OR Latitud = 0 OR Longitud = 0);

UPDATE MAESTRO.Oficina
SET Latitud = -12.93990000,
    Longitud = -74.24800000
WHERE OficinaId = 4
  AND (Latitud IS NULL OR Longitud IS NULL OR Latitud = 0 OR Longitud = 0);

UPDATE MAESTRO.Oficina
SET Latitud = -12.39770000,
    Longitud = -73.83550000
WHERE OficinaId = 5
  AND (Latitud IS NULL OR Longitud IS NULL OR Latitud = 0 OR Longitud = 0);

-- Sucursal Ayacucho (si existe / está inactiva): mismo centro urbano
UPDATE MAESTRO.Oficina
SET Latitud = -13.16310000,
    Longitud = -74.22360000
WHERE OficinaId = 3
  AND (Latitud IS NULL OR Longitud IS NULL OR Latitud = 0 OR Longitud = 0);

SELECT OficinaId, Denominacion, Latitud, Longitud
FROM MAESTRO.Oficina
ORDER BY OficinaId;
