-- Tabla: [MAESTRO].[UsuarioHuellaReto]

CREATE TABLE [MAESTRO].[UsuarioHuellaReto] (
    [CeremonyId] varchar(32) NOT NULL,
    [Tipo] varchar(16) NOT NULL,
    [OptionsJson] nvarchar(max) NOT NULL,
    [CredentialId] varbinary(1024) NULL,
    [UsuarioId] int NOT NULL,
    [OficinaId] int NOT NULL,
    [Expira] datetime2(7) NOT NULL
);

-- Indices
--   INDEX IX_UsuarioHuellaReto_Expira (NONCLUSTERED): [Expira]
--   PRIMARY KEY PK_UsuarioHuellaReto (CLUSTERED): [CeremonyId]
