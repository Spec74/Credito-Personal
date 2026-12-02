-- Huella WebAuthn. Idempotente: se puede ejecutar de nuevo en local y en Azure.
-- La llave privada se queda en el equipo; la huella o el rostro solo la desbloquean.
-- Aquí se guarda la llave pública (PublicKey) y el identificador de esa credencial.
-- UsuarioHuellaReto guarda el reto de un solo uso para que cualquier instancia de la API pueda cerrarlo.

SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO

IF OBJECT_ID(N'MAESTRO.UsuarioHuella', N'U') IS NULL
BEGIN
    CREATE TABLE MAESTRO.UsuarioHuella (
        UsuarioHuellaId INT IDENTITY(1, 1) NOT NULL CONSTRAINT PK_UsuarioHuella PRIMARY KEY,
        UsuarioId INT NOT NULL,
        OficinaId INT NOT NULL,
        UsuarioOficinaId INT NOT NULL,
        CredentialId VARBINARY(1024) NOT NULL,
        PublicKey VARBINARY(1024) NOT NULL,
        SignCount INT NOT NULL,
        UserHandle VARBINARY(64) NOT NULL,
        FechaRegistro DATETIME2 NOT NULL CONSTRAINT DF_UsuarioHuella_FechaRegistro DEFAULT (SYSUTCDATETIME()),
        FechaUltimoUso DATETIME2 NULL,
        Activo BIT NOT NULL CONSTRAINT DF_UsuarioHuella_Activo DEFAULT (1)
    );
END
GO

IF OBJECT_ID(N'MAESTRO.UsuarioHuella', N'U') IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'UX_UsuarioHuella_CredentialId'
      AND object_id = OBJECT_ID(N'MAESTRO.UsuarioHuella')
)
    CREATE UNIQUE INDEX UX_UsuarioHuella_CredentialId
        ON MAESTRO.UsuarioHuella (CredentialId);
GO

IF OBJECT_ID(N'MAESTRO.UsuarioHuella', N'U') IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_UsuarioHuella_UsuarioOficina'
      AND object_id = OBJECT_ID(N'MAESTRO.UsuarioHuella')
)
    CREATE INDEX IX_UsuarioHuella_UsuarioOficina
        ON MAESTRO.UsuarioHuella (UsuarioId, OficinaId, Activo, FechaRegistro DESC)
        INCLUDE (UsuarioHuellaId);
GO

IF OBJECT_ID(N'MAESTRO.UsuarioHuellaReto', N'U') IS NULL
BEGIN
    CREATE TABLE MAESTRO.UsuarioHuellaReto (
        CeremonyId VARCHAR(32) NOT NULL CONSTRAINT PK_UsuarioHuellaReto PRIMARY KEY,
        Tipo VARCHAR(16) NOT NULL,
        OptionsJson NVARCHAR(MAX) NOT NULL,
        CredentialId VARBINARY(1024) NULL,
        UsuarioId INT NOT NULL,
        OficinaId INT NOT NULL,
        Expira DATETIME2 NOT NULL
    );
END
GO

IF OBJECT_ID(N'MAESTRO.UsuarioHuellaReto', N'U') IS NOT NULL
AND NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_UsuarioHuellaReto_Expira'
      AND object_id = OBJECT_ID(N'MAESTRO.UsuarioHuellaReto')
)
    CREATE INDEX IX_UsuarioHuellaReto_Expira
        ON MAESTRO.UsuarioHuellaReto (Expira);
GO
