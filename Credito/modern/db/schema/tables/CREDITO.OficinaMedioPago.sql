-- Tabla: [CREDITO].[OficinaMedioPago]

CREATE TABLE [CREDITO].[OficinaMedioPago] (
    [OficinaMedioPagoId] int IDENTITY NOT NULL,
    [OficinaId] int NOT NULL,
    [ParentOficinaMedioPagoId] int NULL,
    [TipoPagoId] smallint NOT NULL,
    [Nombre] nvarchar(80) NOT NULL,
    [MarcaCodigo] nvarchar(32) NOT NULL DEFAULT (N'otro'),
    [Orden] int NOT NULL DEFAULT ((100)),
    [Activo] bit NOT NULL DEFAULT ((1)),
    [EsDigital] bit NOT NULL DEFAULT ((0)),
    [UsaCelular] bit NOT NULL DEFAULT ((0)),
    [Telefono] nvarchar(20) NULL,
    [UsaCuenta] bit NOT NULL DEFAULT ((0)),
    [NumeroCuenta] nvarchar(40) NULL,
    [Cci] nvarchar(30) NULL,
    [UsaQr] bit NOT NULL DEFAULT ((0)),
    [QrEmvPayload] nvarchar(max) NULL,
    [QrNota] nvarchar(200) NULL,
    [FamiliaCodigo] nvarchar(32) NULL,
    [SoloCentral] bit NOT NULL DEFAULT ((0)),
    [CreatedAtUtc] datetime2(0) NOT NULL DEFAULT (sysutcdatetime()),
    [UpdatedAtUtc] datetime2(0) NOT NULL DEFAULT (sysutcdatetime())
);

-- Indices
--   INDEX IX_OficinaMedioPago_Oficina_Activo (NONCLUSTERED): [OficinaId], [Activo], [Orden]
--   PRIMARY KEY PK_OficinaMedioPago (CLUSTERED): [OficinaMedioPagoId]
--   UNIQUE UQ_OficinaMedioPago_Oficina_Tipo (NONCLUSTERED): [OficinaId], [TipoPagoId]

-- Claves foraneas
--   FK_OficinaMedioPago_Oficina : ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
--   FK_OficinaMedioPago_Parent : ([ParentOficinaMedioPagoId]) -> [CREDITO].[OficinaMedioPago] ([OficinaMedioPagoId])
