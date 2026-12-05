-- Tabla: [CREDITO].[CobranzaAlertaGestion]
-- Historial de gestiones sobre CobranzaAlerta (Fase 2).

CREATE TABLE [CREDITO].[CobranzaAlertaGestion] (
    [CobranzaAlertaGestionId] int IDENTITY(1,1) NOT NULL,
    [CobranzaAlertaId] int NOT NULL,
    [EstadoAnterior] nvarchar(16) NOT NULL,
    [EstadoNuevo] nvarchar(16) NOT NULL,
    [Comentario] nvarchar(500) NOT NULL,
    [FechaCompromiso] date NULL,
    [EvidenciaUrl] nvarchar(500) NULL,
    [FechaReg] datetime2(0) NOT NULL CONSTRAINT [DF_CobranzaAlertaGestion_FechaReg] DEFAULT (SYSUTCDATETIME()),
    [UsuarioRegId] int NOT NULL,
    CONSTRAINT [PK_CobranzaAlertaGestion] PRIMARY KEY CLUSTERED ([CobranzaAlertaGestionId])
);

CREATE INDEX [IX_CobranzaAlertaGestion_Alerta]
    ON [CREDITO].[CobranzaAlertaGestion] ([CobranzaAlertaId], [FechaReg] DESC);

ALTER TABLE [CREDITO].[CobranzaAlertaGestion] WITH CHECK
ADD CONSTRAINT [FK_CobranzaAlertaGestion_Alerta]
    FOREIGN KEY ([CobranzaAlertaId])
    REFERENCES [CREDITO].[CobranzaAlerta] ([CobranzaAlertaId]);
