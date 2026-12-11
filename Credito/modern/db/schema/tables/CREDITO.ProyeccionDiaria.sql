-- Tabla: [CREDITO].[ProyeccionDiaria]

CREATE TABLE [CREDITO].[ProyeccionDiaria] (
    [ProyeccionDiariaId] int IDENTITY NOT NULL,
    [OficinaId] int NOT NULL,
    [Fecha] date NOT NULL,
    [Estado] varchar(15) NOT NULL DEFAULT ('ABIERTA'),
    [ObservacionBrechas] nvarchar(1000) NULL,
    [UsuarioRegId] int NOT NULL,
    [FechaReg] datetime NOT NULL DEFAULT ([dbo].[ufnFecha]()),
    [UsuarioModId] int NULL,
    [FechaMod] datetime NULL,
    [UsuarioCierreId] int NULL,
    [FechaCierre] datetime NULL
);

-- Indices
--   INDEX IX_ProyeccionDiaria_Fecha (NONCLUSTERED): [Fecha], [OficinaId]
--   PRIMARY KEY PK_ProyeccionDiaria (CLUSTERED): [ProyeccionDiariaId]
--   UNIQUE UQ_ProyeccionDiaria_Oficina_Fecha (NONCLUSTERED): [OficinaId], [Fecha]

-- Claves foraneas
--   FK_ProyeccionDiaria_Oficina : ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
--   FK_ProyeccionDiaria_UsuarioCierre : ([UsuarioCierreId]) -> [MAESTRO].[Usuario] ([UsuarioId])
--   FK_ProyeccionDiaria_UsuarioMod : ([UsuarioModId]) -> [MAESTRO].[Usuario] ([UsuarioId])
--   FK_ProyeccionDiaria_UsuarioReg : ([UsuarioRegId]) -> [MAESTRO].[Usuario] ([UsuarioId])
