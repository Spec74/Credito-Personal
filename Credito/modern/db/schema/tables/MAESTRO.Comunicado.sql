-- Tabla: [MAESTRO].[Comunicado]

CREATE TABLE [MAESTRO].[Comunicado] (
    [ComunicadoId] int IDENTITY NOT NULL,
    [Titulo] varchar(160) NOT NULL,
    [Cuerpo] varchar(4000) NOT NULL,
    [Alcance] varchar(12) NOT NULL,
    [OficinaId] int NULL,
    [FechaIni] datetime NOT NULL,
    [FechaFin] datetime NULL,
    [Estado] bit NOT NULL DEFAULT ((1)),
    [UsuarioRegId] int NOT NULL,
    [FechaReg] datetime NOT NULL
);

-- Indices
--   INDEX IX_Comunicado_Vigencia (NONCLUSTERED): [Estado], [FechaIni], [FechaFin]
--   PRIMARY KEY PK_Comunicado (CLUSTERED): [ComunicadoId]
