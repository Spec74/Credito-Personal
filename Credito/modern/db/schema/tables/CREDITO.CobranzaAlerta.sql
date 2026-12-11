-- Tabla: [CREDITO].[CobranzaAlerta]

CREATE TABLE [CREDITO].[CobranzaAlerta] (
    [CobranzaAlertaId] int IDENTITY NOT NULL,
    [CreditoId] int NOT NULL,
    [OficinaId] int NOT NULL,
    [GestorId] int NULL,
    [Tipo] nvarchar(32) NOT NULL,
    [Prioridad] nvarchar(16) NOT NULL,
    [Estado] nvarchar(16) NOT NULL DEFAULT (N'ABIERTA'),
    [FechaCorte] date NOT NULL,
    [RachaIncumplimiento] int NOT NULL DEFAULT ((0)),
    [RachaSinPago] int NOT NULL DEFAULT ((0)),
    [AtrasoAcumulado] decimal(16,2) NOT NULL DEFAULT ((0)),
    [ResponsableUsuarioId] int NULL,
    [FechaCompromiso] date NULL,
    [Comentario] nvarchar(500) NULL,
    [FechaAlta] datetime2(0) NOT NULL DEFAULT (sysutcdatetime()),
    [UsuarioAltaId] int NOT NULL,
    [FechaResolucion] datetime2(0) NULL,
    [UsuarioResolucionId] int NULL,
    [MotivoResolucion] nvarchar(32) NULL,
    [FechaMod] datetime2(0) NULL,
    [UsuarioModId] int NULL
);

-- Indices
--   INDEX IX_CobranzaAlerta_Gestor_Estado (NONCLUSTERED): [GestorId], [Estado]
--   INDEX IX_CobranzaAlerta_Oficina_Estado_Corte (NONCLUSTERED): [OficinaId], [Estado], [FechaCorte] INCLUDE ([CreditoId], [Tipo], [Prioridad], [GestorId], [RachaIncumplimiento])
--   PRIMARY KEY PK_CobranzaAlerta (CLUSTERED): [CobranzaAlertaId]
--   UNIQUE UX_CobranzaAlerta_Activa (NONCLUSTERED): [CreditoId], [Tipo]
