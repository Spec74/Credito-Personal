-- Tabla: [CONTA].[PlanCuenta]

CREATE TABLE [CONTA].[PlanCuenta] (
    [PlanCuentaId] int IDENTITY NOT NULL,
    [CuentaCodigo] varchar(20) NOT NULL,
    [Denominacion] nvarchar(150) NOT NULL,
    [TipoCuenta] varchar(20) NOT NULL,
    [Naturaleza] char(1) NOT NULL,
    [AceptaMovimiento] bit NOT NULL DEFAULT ((1)),
    [RolAutomatico] varchar(40) NULL,
    [AprobadoContabilidad] bit NOT NULL DEFAULT ((0)),
    [Estado] bit NOT NULL DEFAULT ((1)),
    [UsuarioRegId] int NULL,
    [FechaReg] datetime2(0) NOT NULL DEFAULT (sysutcdatetime())
);

-- Indices
--   PRIMARY KEY PK_CONTA_PlanCuenta (CLUSTERED): [PlanCuentaId]
--   UNIQUE UQ_CONTA_PlanCuenta_Codigo (NONCLUSTERED): [CuentaCodigo]
