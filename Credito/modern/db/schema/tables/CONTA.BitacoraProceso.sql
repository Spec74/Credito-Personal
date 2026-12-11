-- Tabla: [CONTA].[BitacoraProceso]

CREATE TABLE [CONTA].[BitacoraProceso] (
    [BitacoraProcesoId] bigint IDENTITY NOT NULL,
    [Proceso] varchar(60) NOT NULL,
    [FechaObjetivo] date NOT NULL,
    [OficinaId] int NULL,
    [InicioUtc] datetime2(0) NOT NULL,
    [FinUtc] datetime2(0) NULL,
    [RegistrosProcesados] int NOT NULL DEFAULT ((0)),
    [Incidencias] int NOT NULL DEFAULT ((0)),
    [Estado] varchar(20) NOT NULL,
    [Detalle] nvarchar(max) NULL,
    [UsuarioId] int NULL
);

-- Indices
--   INDEX IX_CONTA_Bitacora_Fecha (NONCLUSTERED): [FechaObjetivo] DESC, [Proceso]
--   PRIMARY KEY PK_CONTA_BitacoraProceso (CLUSTERED): [BitacoraProcesoId]
