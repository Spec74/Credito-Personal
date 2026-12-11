-- Tabla: [CONTA].[ConfiguracionFiscal]

CREATE TABLE [CONTA].[ConfiguracionFiscal] (
    [ConfiguracionFiscalId] int IDENTITY NOT NULL,
    [Version] int NOT NULL,
    [RegimenTributario] varchar(40) NOT NULL,
    [TasaPagoCuentaRenta] decimal(8,6) NOT NULL,
    [AplicaIgvInteres] bit NOT NULL DEFAULT ((0)),
    [AplicaIgvMora] bit NOT NULL DEFAULT ((0)),
    [AplicaIgvGastoAdm] bit NOT NULL DEFAULT ((1)),
    [TasaIgv] decimal(8,6) NOT NULL DEFAULT ((0.180000)),
    [ReglaExigibilidadIgv] varchar(40) NOT NULL DEFAULT ('PERCIBIDO_O_COMPROBANTE'),
    [VigenteDesde] date NOT NULL,
    [VigenteHasta] date NULL,
    [AprobadoPor] nvarchar(120) NULL,
    [FechaAprobacion] datetime2(0) NULL,
    [Estado] bit NOT NULL DEFAULT ((1)),
    [FechaReg] datetime2(0) NOT NULL DEFAULT (sysutcdatetime())
);

-- Indices
--   PRIMARY KEY PK_CONTA_ConfigFiscal (CLUSTERED): [ConfiguracionFiscalId]
--   UNIQUE UQ_CONTA_ConfigFiscal_Version (NONCLUSTERED): [Version]
