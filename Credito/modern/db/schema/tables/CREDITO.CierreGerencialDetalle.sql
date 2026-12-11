-- Tabla: [CREDITO].[CierreGerencialDetalle]

CREATE TABLE [CREDITO].[CierreGerencialDetalle] (
    [CierreGerencialDetalleId] bigint IDENTITY NOT NULL,
    [CierreGerencialId] bigint NOT NULL,
    [UsuarioId] int NOT NULL,
    [NombreUsuario] varchar(100) NULL,
    [NombreCompleto] varchar(250) NULL,
    [Asesor] varchar(150) NULL,
    [Supervisor] varchar(150) NULL,
    [Mercado] varchar(150) NULL,
    [Orden] smallint NULL,
    [TipoCartera] varchar(20) NOT NULL DEFAULT ('PRODUCTIVA'),
    [FuenteInicial] varchar(250) NULL,
    [CapitalCierre] decimal(18,2) NOT NULL DEFAULT ((0)),
    [TotalClientesActivos] int NOT NULL DEFAULT ((0)),
    [MoraGeneral] decimal(18,2) NOT NULL DEFAULT ((0)),
    [VencidosCuotasCierre] decimal(18,2) NULL,
    [ClientesVencidosCierre] int NULL,
    [DefinicionVencidos] varchar(50) NULL,
    [ClientesNuevosMes] int NULL,
    [MontoClientesNuevosMes] decimal(18,2) NULL,
    [MontoCobradoMes] decimal(18,2) NULL,
    [DesembolsosMes] decimal(18,2) NULL,
    [NroOperacionesMes] int NULL
);

-- Indices
--   PRIMARY KEY PK_CierreGerencialDetalle (CLUSTERED): [CierreGerencialDetalleId]
--   UNIQUE UQ_CierreDetalle_CierreUsuario (NONCLUSTERED): [CierreGerencialId], [UsuarioId]

-- Claves foraneas
--   FK_CierreDetalle_Cierre : ([CierreGerencialId]) -> [CREDITO].[CierreGerencial] ([CierreGerencialId])
