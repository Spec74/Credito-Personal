-- Tabla: [MAESTRO].[ComunicadoLectura]

CREATE TABLE [MAESTRO].[ComunicadoLectura] (
    [ComunicadoId] int NOT NULL,
    [UsuarioId] int NOT NULL,
    [FechaLectura] datetime NOT NULL
);

-- Indices
--   PRIMARY KEY PK_ComunicadoLectura (CLUSTERED): [ComunicadoId], [UsuarioId]
