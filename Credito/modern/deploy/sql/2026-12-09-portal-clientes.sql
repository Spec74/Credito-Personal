/*
  Portal de Clientes (PWA) — Identidad aislada de clientes
  Fecha: 2026-12-09
  Idempotente: seguro de ejecutar múltiples veces en SQL Server / Azure SQL Basic.
  Nota: NO mezcla clientes con MAESTRO.Usuario / MAESTRO.Rol.
*/
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID(N'CREDITO.ClientePortalAcceso', N'U') IS NULL
BEGIN
    CREATE TABLE CREDITO.ClientePortalAcceso
    (
        PersonaId           INT            NOT NULL,
        Dni                 VARCHAR(20)    NOT NULL,
        ClaveHash           NVARCHAR(256)  NOT NULL,
        DebeCambiarClave    BIT            NOT NULL CONSTRAINT DF_ClientePortalAcceso_DebeCambiar DEFAULT (1),
        Activo              BIT            NOT NULL CONSTRAINT DF_ClientePortalAcceso_Activo DEFAULT (1),
        IntentosFallidos    INT            NOT NULL CONSTRAINT DF_ClientePortalAcceso_Intentos DEFAULT (0),
        BloqueadoHasta      DATETIME       NULL,
        UltimoAcceso        DATETIME       NULL,
        FechaCambioClave    DATETIME       NULL,
        UsuarioRegId        INT            NOT NULL,
        FechaReg            DATETIME       NOT NULL CONSTRAINT DF_ClientePortalAcceso_FechaReg DEFAULT (dbo.ufnFecha()),
        UsuarioModId        INT            NULL,
        FechaMod            DATETIME       NULL,
        CONSTRAINT PK_ClientePortalAcceso PRIMARY KEY CLUSTERED (PersonaId),
        CONSTRAINT UQ_ClientePortalAcceso_Dni UNIQUE (Dni),
        CONSTRAINT FK_ClientePortalAcceso_Persona FOREIGN KEY (PersonaId) REFERENCES MAESTRO.Persona (PersonaId),
        CONSTRAINT FK_ClientePortalAcceso_UsuarioReg FOREIGN KEY (UsuarioRegId) REFERENCES MAESTRO.Usuario (UsuarioId),
        CONSTRAINT FK_ClientePortalAcceso_UsuarioMod FOREIGN KEY (UsuarioModId) REFERENCES MAESTRO.Usuario (UsuarioId)
    );
END
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_ClientePortalAcceso_Dni_Activo'
      AND object_id = OBJECT_ID(N'CREDITO.ClientePortalAcceso')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_ClientePortalAcceso_Dni_Activo
        ON CREDITO.ClientePortalAcceso (Dni, Activo)
        INCLUDE (PersonaId, DebeCambiarClave, IntentosFallidos, BloqueadoHasta);
END
GO

/* Índice de apoyo para consultas rápidas de créditos por PersonaId (cuida las 5 DTU en Azure SQL Basic) */
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Credito_PersonaId_Estado_Portal'
      AND object_id = OBJECT_ID(N'CREDITO.Credito')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_Credito_PersonaId_Estado_Portal
        ON CREDITO.Credito (PersonaId, Estado)
        INCLUDE (OficinaId, CreditoId, MontoCredito, NumeroCuotas, FechaAprobacion, FechaDesembolso, FechaPrimerPago, FechaVencimiento, UsuarioRegId);
END
GO

PRINT 'OK: CREDITO.ClientePortalAcceso + índices de Portal de Clientes verificados.';
GO
