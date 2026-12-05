-- Tabla: [MAESTRO].[UsuarioHuella]
-- Fuente: deploy/sql/2026-12-02-usuario-huella.sql (WebAuthn)

CREATE TABLE [MAESTRO].[UsuarioHuella] (
    [UsuarioHuellaId] int IDENTITY NOT NULL,
    [UsuarioId] int NOT NULL,
    [OficinaId] int NOT NULL,
    [UsuarioOficinaId] int NOT NULL,
    [CredentialId] varbinary(1024) NOT NULL,
    [PublicKey] varbinary(1024) NOT NULL,
    [SignCount] int NOT NULL,
    [UserHandle] varbinary(64) NOT NULL,
    [FechaRegistro] datetime2 NOT NULL,
    [FechaUltimoUso] datetime2 NULL,
    [Activo] bit NOT NULL
);

-- Indices
--   PRIMARY KEY PK_UsuarioHuella (CLUSTERED): [UsuarioHuellaId]
--   UNIQUE INDEX UX_UsuarioHuella_CredentialId: [CredentialId]
--   INDEX IX_UsuarioHuella_UsuarioOficina: [UsuarioId], [OficinaId], [Activo], [FechaRegistro]

-- Claves foraneas (lógicas / aplicación; script de deploy no declara FK explícitas)
--   ([UsuarioId]) -> [MAESTRO].[Usuario] ([UsuarioId])
--   ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
--   ([UsuarioOficinaId]) -> [MAESTRO].[UsuarioOficina] ([UsuarioOficinaId])
