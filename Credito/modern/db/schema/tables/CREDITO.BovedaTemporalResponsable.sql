-- Tabla: [CREDITO].[BovedaTemporalResponsable]

CREATE TABLE [CREDITO].[BovedaTemporalResponsable] (
    [BovedaId] int NOT NULL,
    [OficinaId] int NOT NULL,
    [UsuarioId] int NOT NULL,
    [OtorgoEncargado] bit NOT NULL DEFAULT ((0)),
    [FechaReg] datetime NOT NULL DEFAULT ([dbo].[ufnFecha]())
);

-- Indices
--   PRIMARY KEY PK_BovedaTemporalResponsable (CLUSTERED): [BovedaId]

-- Claves foraneas
--   FK_BovedaTemporalResponsable_Boveda : ([BovedaId]) -> [CREDITO].[Boveda] ([BovedaId])
--   FK_BovedaTemporalResponsable_Oficina : ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
--   FK_BovedaTemporalResponsable_Usuario : ([UsuarioId]) -> [MAESTRO].[Usuario] ([UsuarioId])
