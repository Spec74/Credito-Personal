-- Tabla: [CREDITO].[ProyeccionDiariaDetalle]

CREATE TABLE [CREDITO].[ProyeccionDiariaDetalle] (
    [ProyeccionDiariaDetalleId] int IDENTITY NOT NULL,
    [ProyeccionDiariaId] int NOT NULL,
    [UsuarioId] int NOT NULL,
    [MetaMonto] decimal(16,2) NOT NULL DEFAULT ((0)),
    [MetaOperaciones] int NOT NULL DEFAULT ((0)),
    [VencidosMonto] decimal(16,2) NULL,
    [VencidosClientes] int NULL,
    [RetomantesCantidad] int NULL,
    [RetomantesMonto] decimal(16,2) NULL,
    [NuevosCantidad] int NULL,
    [NuevosMonto] decimal(16,2) NULL,
    [Observacion] nvarchar(300) NULL
);

-- Indices
--   INDEX IX_ProyeccionDiariaDetalle_Usuario (NONCLUSTERED): [UsuarioId], [ProyeccionDiariaId]
--   PRIMARY KEY PK_ProyeccionDiariaDetalle (CLUSTERED): [ProyeccionDiariaDetalleId]
--   UNIQUE UQ_ProyeccionDiariaDetalle_Proy_Usuario (NONCLUSTERED): [ProyeccionDiariaId], [UsuarioId]

-- Claves foraneas
--   FK_ProyDet_Proyeccion : ([ProyeccionDiariaId]) -> [CREDITO].[ProyeccionDiaria] ([ProyeccionDiariaId])
--   FK_ProyDet_Usuario : ([UsuarioId]) -> [MAESTRO].[Usuario] ([UsuarioId])
