-- Tabla: [CONTA].[DevengoDiario]

CREATE TABLE [CONTA].[DevengoDiario] (
    [DevengoDiarioId] bigint IDENTITY NOT NULL,
    [CreditoId] int NOT NULL,
    [OficinaId] int NOT NULL,
    [ProductoId] int NOT NULL,
    [Fecha] date NOT NULL,
    [Periodo] char(6) NOT NULL,
    [Concepto] varchar(30) NOT NULL DEFAULT ('INTERES_ORDINARIO'),
    [Version] int NOT NULL DEFAULT ((1)),
    [SaldoBase] decimal(18,2) NOT NULL,
    [TasaAplicada] decimal(10,6) NOT NULL,
    [AcumuladoInterno] decimal(18,8) NOT NULL,
    [AcumuladoRedondeado] decimal(18,2) NOT NULL,
    [ImporteDiario] decimal(18,2) NOT NULL,
    [MetodoDevengo] varchar(30) NOT NULL,
    [AsientoId] bigint NULL,
    [Estado] varchar(20) NOT NULL DEFAULT ('DEVENGADO'),
    [FechaReg] datetime2(0) NOT NULL DEFAULT (sysutcdatetime())
);

-- Indices
--   INDEX IX_CONTA_DevengoDiario_PeriodoOficina (NONCLUSTERED): [Periodo], [OficinaId], [ProductoId]
--   PRIMARY KEY PK_CONTA_DevengoDiario (CLUSTERED): [DevengoDiarioId]
--   UNIQUE UQ_CONTA_DevengoDiario_Clave (NONCLUSTERED): [CreditoId], [Fecha], [Concepto], [Version]

-- Claves foraneas
--   FK_CONTA_DevengoDiario_Asiento : ([AsientoId]) -> [CONTA].[Asiento] ([AsientoId])
--   FK_CONTA_DevengoDiario_Credito : ([CreditoId]) -> [CREDITO].[Credito] ([CreditoId])
--   FK_CONTA_DevengoDiario_Oficina : ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
