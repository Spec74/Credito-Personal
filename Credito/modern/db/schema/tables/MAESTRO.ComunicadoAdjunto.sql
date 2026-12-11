-- Tabla: [MAESTRO].[ComunicadoAdjunto]

CREATE TABLE [MAESTRO].[ComunicadoAdjunto] (
    [AdjuntoId] int IDENTITY NOT NULL,
    [ComunicadoId] int NOT NULL,
    [NombreOriginal] varchar(200) NOT NULL,
    [ContentType] varchar(80) NOT NULL,
    [TamanoBytes] int NOT NULL,
    [Contenido] varbinary(max) NOT NULL
);

-- Indices
--   PRIMARY KEY PK_ComunicadoAdjunto (CLUSTERED): [AdjuntoId]

-- Claves foraneas
--   FK_ComunicadoAdjunto_Comunicado : ([ComunicadoId]) -> [MAESTRO].[Comunicado] ([ComunicadoId])
