-- Tabla: [MAESTRO].[UsuarioHuella]

CREATE TABLE [MAESTRO].[UsuarioHuella] (
    [UsuarioHuellaId] int IDENTITY NOT NULL,
    [UsuarioId] int NOT NULL,
    [OficinaId] int NOT NULL,
    [UsuarioOficinaId] int NOT NULL,
    [CredentialId] varbinary(1024) NOT NULL,
    [PublicKey] varbinary(1024) NOT NULL,
    [SignCount] int NOT NULL,
    [UserHandle] varbinary(64) NOT NULL,
    [FechaRegistro] datetime2(7) NOT NULL DEFAULT (sysutcdatetime()),
    [FechaUltimoUso] datetime2(7) NULL,
    [Activo] bit NOT NULL DEFAULT ((1))
);

-- Indices
--   INDEX IX_UsuarioHuella_UsuarioOficina (NONCLUSTERED): [UsuarioId], [OficinaId], [Activo], [FechaRegistro] DESC INCLUDE ([UsuarioHuellaId])
--   PRIMARY KEY PK_UsuarioHuella (CLUSTERED): [UsuarioHuellaId]
--   UNIQUE UX_UsuarioHuella_CredentialId (NONCLUSTERED): [CredentialId]
