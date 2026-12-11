-- Tabla: [CREDITO].[CierreGerencial]

CREATE TABLE [CREDITO].[CierreGerencial] (
    [CierreGerencialId] bigint IDENTITY NOT NULL,
    [Periodo] date NOT NULL,
    [FechaCorte] date NOT NULL,
    [Estado] char(3) NOT NULL,
    [Version] int NOT NULL DEFAULT ((1)),
    [UsuarioCierreId] int NOT NULL,
    [FechaCierre] datetime2(0) NOT NULL DEFAULT ([CREDITO].[ufn_FechaGerencial]()),
    [Observacion] varchar(500) NULL
);

-- Indices
--   PRIMARY KEY PK_CierreGerencial (CLUSTERED): [CierreGerencialId]
--   UNIQUE UQ_CierreGerencial_PeriodoVersion (NONCLUSTERED): [Periodo], [Version]
--   UNIQUE UX_CierreGerencial_PeriodoCerrado (NONCLUSTERED): [Periodo]
