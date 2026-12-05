/*
  Control cobranza diaria · Fase 2: alertas + gestiones.
  Idempotente. Crear CREDITO.CobranzaAlerta y CobranzaAlertaGestion.

  Azure (orden):
    1) 2026-12-05-menu-control-cobranza-diaria.sql  (si aún no se aplicó en Fase 1)
    2) este archivo
  NO ejecutar db/schema/tables/CREDITO.CobranzaAlerta*.sql aparte (quedan cubiertos aquí).
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

IF OBJECT_ID(N'CREDITO.CobranzaAlerta', N'U') IS NULL
BEGIN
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
END;

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'UX_CobranzaAlerta_Activa'
      AND object_id = OBJECT_ID(N'CREDITO.CobranzaAlerta')
)
BEGIN
    CREATE UNIQUE INDEX [UX_CobranzaAlerta_Activa]
        ON [CREDITO].[CobranzaAlerta] ([CreditoId], [Tipo])
        WHERE [Estado] IN (N'ABIERTA', N'EN_GESTION');
END;

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_CobranzaAlerta_Oficina_Estado_Corte'
      AND object_id = OBJECT_ID(N'CREDITO.CobranzaAlerta')
)
BEGIN
    CREATE INDEX [IX_CobranzaAlerta_Oficina_Estado_Corte]
        ON [CREDITO].[CobranzaAlerta] ([OficinaId], [Estado], [FechaCorte])
        INCLUDE ([CreditoId], [Tipo], [Prioridad], [GestorId], [RachaIncumplimiento]);
END;

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_CobranzaAlerta_Gestor_Estado'
      AND object_id = OBJECT_ID(N'CREDITO.CobranzaAlerta')
)
BEGIN
    CREATE INDEX [IX_CobranzaAlerta_Gestor_Estado]
        ON [CREDITO].[CobranzaAlerta] ([GestorId], [Estado])
        WHERE [GestorId] IS NOT NULL;
END;

IF OBJECT_ID(N'CREDITO.CobranzaAlertaGestion', N'U') IS NULL
BEGIN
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
END;

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_CobranzaAlertaGestion_Alerta'
      AND object_id = OBJECT_ID(N'CREDITO.CobranzaAlertaGestion')
)
BEGIN
    CREATE INDEX [IX_CobranzaAlertaGestion_Alerta]
        ON [CREDITO].[CobranzaAlertaGestion] ([CobranzaAlertaId], [FechaReg] DESC);
END;

IF NOT EXISTS (
    SELECT 1
    FROM sys.foreign_keys
    WHERE name = N'FK_CobranzaAlertaGestion_Alerta'
)
  AND OBJECT_ID(N'CREDITO.CobranzaAlerta', N'U') IS NOT NULL
  AND OBJECT_ID(N'CREDITO.CobranzaAlertaGestion', N'U') IS NOT NULL
BEGIN
    ALTER TABLE [CREDITO].[CobranzaAlertaGestion] WITH CHECK
    ADD CONSTRAINT [FK_CobranzaAlertaGestion_Alerta]
        FOREIGN KEY ([CobranzaAlertaId])
        REFERENCES [CREDITO].[CobranzaAlerta] ([CobranzaAlertaId]);
END;

SELECT
    OBJECT_ID(N'CREDITO.CobranzaAlerta', N'U') AS CobranzaAlertaObjectId,
    OBJECT_ID(N'CREDITO.CobranzaAlertaGestion', N'U') AS CobranzaAlertaGestionObjectId;
