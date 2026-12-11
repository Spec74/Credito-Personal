-- Tabla: [CREDITO].[MetaGerencialAnalista]

CREATE TABLE [CREDITO].[MetaGerencialAnalista] (
    [MetaGerencialAnalistaId] bigint IDENTITY NOT NULL,
    [Periodo] date NOT NULL,
    [UsuarioId] int NOT NULL,
    [Asesor] varchar(150) NULL,
    [Supervisor] varchar(150) NULL,
    [Mercado] varchar(150) NULL,
    [Orden] smallint NULL,
    [TipoCartera] varchar(20) NOT NULL DEFAULT ('PRODUCTIVA'),
    [FuenteInicial] varchar(250) NULL,
    [MetaCapitalCierre] decimal(18,2) NULL,
    [MetaClientesActivosCierre] int NULL,
    [MetaVencidosMaximoCierre] decimal(18,2) NULL,
    [MetaRecuperacionVencidosMes] decimal(18,2) NULL,
    [Activo] bit NOT NULL DEFAULT ((1)),
    [UsuarioRegistroId] int NULL,
    [FechaRegistro] datetime2(0) NOT NULL DEFAULT ([CREDITO].[ufn_FechaGerencial]()),
    [UsuarioModificacionId] int NULL,
    [FechaModificacion] datetime2(0) NULL
);

-- Indices
--   PRIMARY KEY PK_MetaGerencialAnalista (CLUSTERED): [MetaGerencialAnalistaId]
--   UNIQUE UQ_MetaGerencial_PeriodoUsuario (NONCLUSTERED): [Periodo], [UsuarioId]
