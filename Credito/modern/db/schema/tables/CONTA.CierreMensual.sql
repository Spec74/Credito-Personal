-- Tabla: [CONTA].[CierreMensual]

CREATE TABLE [CONTA].[CierreMensual] (
    [CierreMensualId] int IDENTITY NOT NULL,
    [Periodo] char(6) NOT NULL,
    [OficinaId] int NULL,
    [Version] int NOT NULL DEFAULT ((1)),
    [Estado] varchar(20) NOT NULL DEFAULT ('BORRADOR'),
    [CapitalDesembolsado] decimal(18,2) NOT NULL DEFAULT ((0)),
    [CapitalRecuperado] decimal(18,2) NOT NULL DEFAULT ((0)),
    [InteresDevengadoMes] decimal(18,2) NOT NULL DEFAULT ((0)),
    [InteresCobradoMes] decimal(18,2) NOT NULL DEFAULT ((0)),
    [InteresPorCobrarCierre] decimal(18,2) NOT NULL DEFAULT ((0)),
    [InteresFuturoCierre] decimal(18,2) NOT NULL DEFAULT ((0)),
    [MoraCobradaMes] decimal(18,2) NOT NULL DEFAULT ((0)),
    [TotalGastosMes] decimal(18,2) NOT NULL DEFAULT ((0)),
    [IncidenciasCount] int NOT NULL DEFAULT ((0)),
    [IncidenciasJson] nvarchar(max) NULL,
    [PreparadoPorUsuarioId] int NULL,
    [FechaPreparacion] datetime2(0) NULL,
    [AutorizadoPorUsuarioId] int NULL,
    [FechaCierre] datetime2(0) NULL,
    [MotivoReapertura] nvarchar(300) NULL,
    [ReabiertoPorUsuarioId] int NULL,
    [FechaReapertura] datetime2(0) NULL
);

-- Indices
--   PRIMARY KEY PK_CONTA_CierreMensual (CLUSTERED): [CierreMensualId]
--   UNIQUE UX_CONTA_CierreMensual_PeriodoOficinaVer (NONCLUSTERED): [Periodo], [OficinaId], [Version]

-- Claves foraneas
--   FK_CONTA_CierreMensual_Oficina : ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
