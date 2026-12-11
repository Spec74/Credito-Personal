-- Tabla: [CONTA].[AsientoDetalle]

CREATE TABLE [CONTA].[AsientoDetalle] (
    [AsientoDetalleId] bigint IDENTITY NOT NULL,
    [AsientoId] bigint NOT NULL,
    [Linea] int NOT NULL,
    [CuentaCodigo] varchar(20) NOT NULL,
    [CentroCostoOficinaId] int NOT NULL,
    [Debe] decimal(18,2) NOT NULL DEFAULT ((0)),
    [Haber] decimal(18,2) NOT NULL DEFAULT ((0)),
    [Referencia] nvarchar(150) NULL
);

-- Indices
--   INDEX IX_CONTA_AsientoDetalle_Asiento (NONCLUSTERED): [AsientoId], [Linea]
--   INDEX IX_CONTA_AsientoDetalle_Cuenta (NONCLUSTERED): [CuentaCodigo], [CentroCostoOficinaId]
--   PRIMARY KEY PK_CONTA_AsientoDetalle (CLUSTERED): [AsientoDetalleId]

-- Claves foraneas
--   FK_CONTA_AsientoDetalle_Asiento : ([AsientoId]) -> [CONTA].[Asiento] ([AsientoId])
--   FK_CONTA_AsientoDetalle_Cuenta : ([CuentaCodigo]) -> [CONTA].[PlanCuenta] ([CuentaCodigo])
