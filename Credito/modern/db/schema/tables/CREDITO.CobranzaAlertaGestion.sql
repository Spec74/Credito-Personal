-- Tabla: [CREDITO].[CobranzaAlertaGestion]

CREATE TABLE [CREDITO].[CobranzaAlertaGestion] (
    [CobranzaAlertaGestionId] int IDENTITY NOT NULL,
    [CobranzaAlertaId] int NOT NULL,
    [EstadoAnterior] nvarchar(16) NOT NULL,
    [EstadoNuevo] nvarchar(16) NOT NULL,
    [Comentario] nvarchar(500) NOT NULL,
    [FechaCompromiso] date NULL,
    [EvidenciaUrl] nvarchar(500) NULL,
    [FechaReg] datetime2(0) NOT NULL DEFAULT (sysutcdatetime()),
    [UsuarioRegId] int NOT NULL
);

-- Indices
--   INDEX IX_CobranzaAlertaGestion_Alerta (NONCLUSTERED): [CobranzaAlertaId], [FechaReg] DESC
--   PRIMARY KEY PK_CobranzaAlertaGestion (CLUSTERED): [CobranzaAlertaGestionId]

-- Claves foraneas
--   FK_CobranzaAlertaGestion_Alerta : ([CobranzaAlertaId]) -> [CREDITO].[CobranzaAlerta] ([CobranzaAlertaId])
