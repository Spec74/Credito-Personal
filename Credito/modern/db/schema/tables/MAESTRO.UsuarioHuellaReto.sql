-- Tabla: [MAESTRO].[UsuarioHuellaReto]
-- Fuente: deploy/sql/2026-12-02-usuario-huella.sql (reto WebAuthn de un solo uso)

CREATE TABLE [MAESTRO].[UsuarioHuellaReto] (
    [CeremonyId] varchar(32) NOT NULL,
    [Tipo] varchar(16) NOT NULL,
    [OptionsJson] nvarchar(max) NOT NULL,
    [CredentialId] varbinary(1024) NULL,
    [UsuarioId] int NOT NULL,
    [OficinaId] int NOT NULL,
    [Expira] datetime2 NOT NULL
);

-- Indices
--   PRIMARY KEY PK_UsuarioHuellaReto (CLUSTERED): [CeremonyId]
--   INDEX IX_UsuarioHuellaReto_Expira: [Expira]
