/*
  Portal de Clientes (PWA) — Activación con código de un solo uso + PIN
  Fecha: 2026-12-19
  Depende de: 2026-12-09-portal-clientes.sql
  Idempotente: seguro de ejecutar múltiples veces en SQL Server / Azure SQL.

  Cambios:
    1. ClaveHash admite NULL (acceso habilitado y aún sin PIN).
    2. Columnas de activación: código hasheado, vencimiento, intentos, fecha de activación.
    3. Bitácora de eventos del acceso (quién habilitó/restableció y cuándo).
*/
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* 1. ClaveHash nullable */
IF EXISTS (
    SELECT 1
    FROM sys.columns
    WHERE object_id = OBJECT_ID(N'CREDITO.ClientePortalAcceso')
      AND name = N'ClaveHash'
      AND is_nullable = 0
)
BEGIN
    ALTER TABLE CREDITO.ClientePortalAcceso ALTER COLUMN ClaveHash NVARCHAR(256) NULL;
END
GO

/* 2. Columnas de activación */
IF COL_LENGTH(N'CREDITO.ClientePortalAcceso', N'CodigoActivacionHash') IS NULL
    ALTER TABLE CREDITO.ClientePortalAcceso ADD CodigoActivacionHash NVARCHAR(256) NULL;
GO

IF COL_LENGTH(N'CREDITO.ClientePortalAcceso', N'CodigoActivacionExpira') IS NULL
    ALTER TABLE CREDITO.ClientePortalAcceso ADD CodigoActivacionExpira DATETIME NULL;
GO

IF COL_LENGTH(N'CREDITO.ClientePortalAcceso', N'CodigoActivacionIntentos') IS NULL
    ALTER TABLE CREDITO.ClientePortalAcceso
        ADD CodigoActivacionIntentos INT NOT NULL
            CONSTRAINT DF_ClientePortalAcceso_CodIntentos DEFAULT (0);
GO

IF COL_LENGTH(N'CREDITO.ClientePortalAcceso', N'ActivadoEn') IS NULL
    ALTER TABLE CREDITO.ClientePortalAcceso ADD ActivadoEn DATETIME NULL;
GO

/* Cuentas que ya cambiaron su clave en el esquema anterior quedan como activadas. */
UPDATE CREDITO.ClientePortalAcceso
SET ActivadoEn = FechaCambioClave
WHERE ActivadoEn IS NULL
  AND FechaCambioClave IS NOT NULL;
GO

/* 3. Bitácora de eventos */
IF OBJECT_ID(N'CREDITO.ClientePortalAccesoLog', N'U') IS NULL
BEGIN
    CREATE TABLE CREDITO.ClientePortalAccesoLog
    (
        LogId      BIGINT         IDENTITY(1, 1) NOT NULL,
        PersonaId  INT            NOT NULL,
        Evento     VARCHAR(30)    NOT NULL,
        UsuarioId  INT            NULL,
        Fecha      DATETIME       NOT NULL CONSTRAINT DF_ClientePortalAccesoLog_Fecha DEFAULT (dbo.ufnFecha()),
        Detalle    NVARCHAR(200)  NULL,
        CONSTRAINT PK_ClientePortalAccesoLog PRIMARY KEY CLUSTERED (LogId),
        CONSTRAINT FK_ClientePortalAccesoLog_Persona FOREIGN KEY (PersonaId) REFERENCES MAESTRO.Persona (PersonaId)
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_ClientePortalAccesoLog_Persona_Fecha'
      AND object_id = OBJECT_ID(N'CREDITO.ClientePortalAccesoLog')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_ClientePortalAccesoLog_Persona_Fecha
        ON CREDITO.ClientePortalAccesoLog (PersonaId, Fecha DESC)
        INCLUDE (Evento, UsuarioId);
END
GO

PRINT 'OK: Portal de Clientes — activación con código + PIN verificado.';
GO
