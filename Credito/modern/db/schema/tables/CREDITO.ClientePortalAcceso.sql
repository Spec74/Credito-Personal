-- Tabla: [CREDITO].[ClientePortalAcceso]

CREATE TABLE [CREDITO].[ClientePortalAcceso] (
    [PersonaId] int NOT NULL,
    [Dni] varchar(20) NOT NULL,
    [ClaveHash] nvarchar(256) NULL,
    [DebeCambiarClave] bit NOT NULL DEFAULT ((1)),
    [Activo] bit NOT NULL DEFAULT ((1)),
    [IntentosFallidos] int NOT NULL DEFAULT ((0)),
    [BloqueadoHasta] datetime NULL,
    [UltimoAcceso] datetime NULL,
    [FechaCambioClave] datetime NULL,
    [UsuarioRegId] int NOT NULL,
    [FechaReg] datetime NOT NULL DEFAULT ([dbo].[ufnFecha]()),
    [UsuarioModId] int NULL,
    [FechaMod] datetime NULL,
    [CodigoActivacionHash] nvarchar(256) NULL,
    [CodigoActivacionExpira] datetime NULL,
    [CodigoActivacionIntentos] int NOT NULL DEFAULT ((0)),
    [ActivadoEn] datetime NULL
);

-- Indices
--   INDEX IX_ClientePortalAcceso_Dni_Activo (NONCLUSTERED): [Dni], [Activo] INCLUDE ([PersonaId], [DebeCambiarClave], [IntentosFallidos], [BloqueadoHasta])
--   PRIMARY KEY PK_ClientePortalAcceso (CLUSTERED): [PersonaId]
--   UNIQUE UQ_ClientePortalAcceso_Dni (NONCLUSTERED): [Dni]

-- Claves foraneas
--   FK_ClientePortalAcceso_Persona : ([PersonaId]) -> [MAESTRO].[Persona] ([PersonaId])
--   FK_ClientePortalAcceso_UsuarioMod : ([UsuarioModId]) -> [MAESTRO].[Usuario] ([UsuarioId])
--   FK_ClientePortalAcceso_UsuarioReg : ([UsuarioRegId]) -> [MAESTRO].[Usuario] ([UsuarioId])
