-- Tabla: [CONTA].[Gasto]

CREATE TABLE [CONTA].[Gasto] (
    [GastoId] bigint IDENTITY NOT NULL,
    [OficinaId] int NOT NULL,
    [Periodo] char(6) NOT NULL,
    [ProveedorRuc] varchar(20) NOT NULL,
    [ProveedorNombre] nvarchar(150) NOT NULL,
    [TipoComprobante] varchar(20) NOT NULL,
    [SerieNumero] varchar(40) NOT NULL,
    [FechaDevengo] date NOT NULL,
    [FechaPago] date NULL,
    [CuentaCodigo] varchar(20) NOT NULL,
    [BaseImponible] decimal(18,2) NOT NULL,
    [Igv] decimal(18,2) NOT NULL DEFAULT ((0)),
    [Total] decimal(18,2) NOT NULL,
    [EsDeducibleTributario] bit NOT NULL DEFAULT ((1)),
    [Sustento] nvarchar(300) NULL,
    [CajaChicaId] int NULL,
    [AsientoId] bigint NULL,
    [Estado] varchar(20) NOT NULL DEFAULT ('VIGENTE'),
    [UsuarioRegId] int NULL,
    [FechaReg] datetime2(0) NOT NULL DEFAULT (sysutcdatetime())
);

-- Indices
--   INDEX IX_CONTA_Gasto_PeriodoOficina (NONCLUSTERED): [Periodo], [OficinaId]
--   PRIMARY KEY PK_CONTA_Gasto (CLUSTERED): [GastoId]

-- Claves foraneas
--   FK_CONTA_Gasto_Asiento : ([AsientoId]) -> [CONTA].[Asiento] ([AsientoId])
--   FK_CONTA_Gasto_Cuenta : ([CuentaCodigo]) -> [CONTA].[PlanCuenta] ([CuentaCodigo])
--   FK_CONTA_Gasto_Oficina : ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
