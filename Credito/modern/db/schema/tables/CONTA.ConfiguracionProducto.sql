-- Tabla: [CONTA].[ConfiguracionProducto]

CREATE TABLE [CONTA].[ConfiguracionProducto] (
    [ConfiguracionProductoId] int IDENTITY NOT NULL,
    [ProductoId] int NOT NULL,
    [Version] int NOT NULL DEFAULT ((1)),
    [MetodoDevengo] varchar(30) NOT NULL,
    [BaseDias] varchar(20) NOT NULL DEFAULT ('CALENDARIO'),
    [ReglaPrepago] varchar(30) NOT NULL DEFAULT ('RECALCULAR_FUTURO'),
    [DevengaEnMora] bit NOT NULL DEFAULT ((0)),
    [VigenteDesde] date NOT NULL,
    [VigenteHasta] date NULL,
    [AprobadoPor] nvarchar(120) NULL,
    [FechaAprobacion] datetime2(0) NULL,
    [Estado] bit NOT NULL DEFAULT ((1)),
    [FechaReg] datetime2(0) NOT NULL DEFAULT (sysutcdatetime())
);

-- Indices
--   PRIMARY KEY PK_CONTA_ConfigProducto (CLUSTERED): [ConfiguracionProductoId]
--   UNIQUE UQ_CONTA_ConfigProducto_ProdVer (NONCLUSTERED): [ProductoId], [Version]

-- Claves foraneas
--   FK_CONTA_ConfigProducto_Producto : ([ProductoId]) -> [CREDITO].[Producto] ([ProductoId])
