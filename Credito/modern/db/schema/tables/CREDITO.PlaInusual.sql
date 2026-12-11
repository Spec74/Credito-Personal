-- Tabla: [CREDITO].[PlaInusual]

CREATE TABLE [CREDITO].[PlaInusual] (
    [PlaInusualId] int IDENTITY NOT NULL,
    [OficinaId] int NOT NULL,
    [PersonaId] int NOT NULL,
    [CreditoId] int NULL,
    [Calificacion] varchar(12) NOT NULL,
    [Motivo] varchar(500) NOT NULL,
    [UsuarioRegId] int NOT NULL,
    [FechaReg] datetime NOT NULL
);

-- Indices
--   INDEX IX_PlaInusual_CreditoId (NONCLUSTERED): [CreditoId]
--   INDEX IX_PlaInusual_Oficina_Fecha (NONCLUSTERED): [OficinaId], [FechaReg] DESC
--   PRIMARY KEY PK_PlaInusual (CLUSTERED): [PlaInusualId]

-- Claves foraneas
--   FK_PlaInusual_Credito : ([CreditoId]) -> [CREDITO].[Credito] ([CreditoId])
