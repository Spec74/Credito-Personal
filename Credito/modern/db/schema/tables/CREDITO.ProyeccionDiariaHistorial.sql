-- Tabla: [CREDITO].[ProyeccionDiariaHistorial]

CREATE TABLE [CREDITO].[ProyeccionDiariaHistorial] (
    [ProyeccionDiariaHistorialId] bigint IDENTITY NOT NULL,
    [ProyeccionDiariaId] int NOT NULL,
    [Accion] varchar(25) NOT NULL,
    [Resumen] nvarchar(500) NOT NULL,
    [UsuarioId] int NOT NULL,
    [FechaReg] datetime NOT NULL DEFAULT ([dbo].[ufnFecha]())
);

-- Indices
--   INDEX IX_ProyeccionDiariaHistorial_Proy (NONCLUSTERED): [ProyeccionDiariaId], [FechaReg] DESC
--   PRIMARY KEY PK_ProyeccionDiariaHistorial (CLUSTERED): [ProyeccionDiariaHistorialId]

-- Claves foraneas
--   FK_ProyHist_Proyeccion : ([ProyeccionDiariaId]) -> [CREDITO].[ProyeccionDiaria] ([ProyeccionDiariaId])
--   FK_ProyHist_Usuario : ([UsuarioId]) -> [MAESTRO].[Usuario] ([UsuarioId])
