-- Tabla: [CONTA].[Asiento]

CREATE TABLE [CONTA].[Asiento] (
    [AsientoId] bigint IDENTITY NOT NULL,
    [OficinaId] int NOT NULL,
    [Periodo] char(6) NOT NULL,
    [FechaContable] date NOT NULL,
    [Origen] varchar(30) NOT NULL,
    [ReferenciaTabla] varchar(60) NULL,
    [ReferenciaId] bigint NULL,
    [Glosa] nvarchar(300) NOT NULL,
    [Moneda] char(3) NOT NULL DEFAULT ('PEN'),
    [TotalDebe] decimal(18,2) NOT NULL,
    [TotalHaber] decimal(18,2) NOT NULL,
    [Estado] varchar(20) NOT NULL DEFAULT ('VIGENTE'),
    [ReversionDeAsientoId] bigint NULL,
    [UsuarioRegId] int NULL,
    [FechaReg] datetime2(0) NOT NULL DEFAULT (sysutcdatetime())
);

-- Indices
--   INDEX IX_CONTA_Asiento_PeriodoOficina (NONCLUSTERED): [Periodo], [OficinaId], [FechaContable]
--   PRIMARY KEY PK_CONTA_Asiento (CLUSTERED): [AsientoId]

-- Claves foraneas
--   FK_CONTA_Asiento_Oficina : ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
--   FK_CONTA_Asiento_Reversion : ([ReversionDeAsientoId]) -> [CONTA].[Asiento] ([AsientoId])
