-- Tabla: [CREDITO].[ClientePortalAccesoLog]

CREATE TABLE [CREDITO].[ClientePortalAccesoLog] (
    [LogId] bigint IDENTITY NOT NULL,
    [PersonaId] int NOT NULL,
    [Evento] varchar(30) NOT NULL,
    [UsuarioId] int NULL,
    [Fecha] datetime NOT NULL DEFAULT ([dbo].[ufnFecha]()),
    [Detalle] nvarchar(200) NULL
);

-- Indices
--   INDEX IX_ClientePortalAccesoLog_Persona_Fecha (NONCLUSTERED): [PersonaId], [Fecha] DESC INCLUDE ([Evento], [UsuarioId])
--   PRIMARY KEY PK_ClientePortalAccesoLog (CLUSTERED): [LogId]

-- Claves foraneas
--   FK_ClientePortalAccesoLog_Persona : ([PersonaId]) -> [MAESTRO].[Persona] ([PersonaId])
