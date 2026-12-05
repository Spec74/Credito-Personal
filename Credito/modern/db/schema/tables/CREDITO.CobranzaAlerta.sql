-- Tabla: [CREDITO].[CobranzaAlerta]
-- Control cobranza diaria · alertas de incumplimiento (Fase 2).
-- Una alerta activa por (CreditoId, Tipo). Historial de gestiones en CobranzaAlertaGestion.

CREATE TABLE [CREDITO].[CobranzaAlerta] (
    [CobranzaAlertaId] int IDENTITY(1,1) NOT NULL,
    [CreditoId] int NOT NULL,
    [OficinaId] int NOT NULL,
    [GestorId] int NULL,
    [Tipo] nvarchar(32) NOT NULL,
    [Prioridad] nvarchar(16) NOT NULL,
    [Estado] nvarchar(16) NOT NULL CONSTRAINT [DF_CobranzaAlerta_Estado] DEFAULT (N'ABIERTA'),
    [FechaCorte] date NOT NULL,
    [RachaIncumplimiento] int NOT NULL CONSTRAINT [DF_CobranzaAlerta_RachaInc] DEFAULT ((0)),
    [RachaSinPago] int NOT NULL CONSTRAINT [DF_CobranzaAlerta_RachaSin] DEFAULT ((0)),
    [AtrasoAcumulado] decimal(16,2) NOT NULL CONSTRAINT [DF_CobranzaAlerta_Atraso] DEFAULT ((0)),
    [ResponsableUsuarioId] int NULL,
    [FechaCompromiso] date NULL,
    [Comentario] nvarchar(500) NULL,
    [FechaAlta] datetime2(0) NOT NULL CONSTRAINT [DF_CobranzaAlerta_FechaAlta] DEFAULT (SYSUTCDATETIME()),
    [UsuarioAltaId] int NOT NULL,
    [FechaResolucion] datetime2(0) NULL,
    [UsuarioResolucionId] int NULL,
    [MotivoResolucion] nvarchar(32) NULL,
    [FechaMod] datetime2(0) NULL,
    [UsuarioModId] int NULL,
    CONSTRAINT [PK_CobranzaAlerta] PRIMARY KEY CLUSTERED ([CobranzaAlertaId])
);

CREATE UNIQUE INDEX [UX_CobranzaAlerta_Activa]
    ON [CREDITO].[CobranzaAlerta] ([CreditoId], [Tipo])
    WHERE [Estado] IN (N'ABIERTA', N'EN_GESTION');

CREATE INDEX [IX_CobranzaAlerta_Oficina_Estado_Corte]
    ON [CREDITO].[CobranzaAlerta] ([OficinaId], [Estado], [FechaCorte])
    INCLUDE ([CreditoId], [Tipo], [Prioridad], [GestorId], [RachaIncumplimiento]);

CREATE INDEX [IX_CobranzaAlerta_Gestor_Estado]
    ON [CREDITO].[CobranzaAlerta] ([GestorId], [Estado])
    WHERE [GestorId] IS NOT NULL;
