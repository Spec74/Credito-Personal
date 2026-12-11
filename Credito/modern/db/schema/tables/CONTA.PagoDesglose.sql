-- Tabla: [CONTA].[PagoDesglose]

CREATE TABLE [CONTA].[PagoDesglose] (
    [PagoDesgloseId] bigint IDENTITY NOT NULL,
    [MovimientoCajaId] int NOT NULL,
    [CreditoId] int NOT NULL,
    [OficinaId] int NOT NULL,
    [Periodo] char(6) NOT NULL,
    [FechaEfectiva] date NOT NULL,
    [FechaRegistro] datetime2(0) NOT NULL,
    [TipoPagoId] int NULL,
    [Capital] decimal(18,2) NOT NULL DEFAULT ((0)),
    [InteresDevengado] decimal(18,2) NOT NULL DEFAULT ((0)),
    [InteresNoDevengado] decimal(18,2) NOT NULL DEFAULT ((0)),
    [Mora] decimal(18,2) NOT NULL DEFAULT ((0)),
    [GastoAdm] decimal(18,2) NOT NULL DEFAULT ((0)),
    [Igv] decimal(18,2) NOT NULL DEFAULT ((0)),
    [SaldoAFavor] decimal(18,2) NOT NULL DEFAULT ((0)),
    [Otros] decimal(18,2) NOT NULL DEFAULT ((0)),
    [TotalRecibido] decimal(18,2) NOT NULL,
    [EsReversion] bit NOT NULL DEFAULT ((0)),
    [PagoDesgloseOrigenId] bigint NULL,
    [AfectaPeriodoCerrado] bit NOT NULL DEFAULT ((0)),
    [AsientoId] bigint NULL,
    [UsuarioRegId] int NULL,
    [FechaReg] datetime2(0) NOT NULL DEFAULT (sysutcdatetime())
);

-- Indices
--   INDEX IX_CONTA_PagoDesglose_PeriodoOficina (NONCLUSTERED): [Periodo], [OficinaId], [CreditoId]
--   PRIMARY KEY PK_CONTA_PagoDesglose (CLUSTERED): [PagoDesgloseId]
--   UNIQUE UQ_CONTA_PagoDesglose_MovRev (NONCLUSTERED): [MovimientoCajaId], [EsReversion]

-- Claves foraneas
--   FK_CONTA_PagoDesglose_Asiento : ([AsientoId]) -> [CONTA].[Asiento] ([AsientoId])
--   FK_CONTA_PagoDesglose_Credito : ([CreditoId]) -> [CREDITO].[Credito] ([CreditoId])
--   FK_CONTA_PagoDesglose_Oficina : ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
