-- Tabla: [CREDITO].[CreditoCondonacion]

CREATE TABLE [CREDITO].[CreditoCondonacion] (
    [Id] int IDENTITY NOT NULL,
    [CreditoId] int NOT NULL,
    [CajaDiarioId] int NOT NULL,
    [Fecha] datetime NOT NULL,
    [MoraCondonacion] decimal(10,2) NOT NULL,
    [TotalPago] decimal(15,2) NOT NULL DEFAULT ((0)),
    [IndAprobado] bit NOT NULL DEFAULT ((0))
);

-- Indices
--   INDEX IX_CreditoCondonacion_CreditoId (NONCLUSTERED): [CreditoId]
--   PRIMARY KEY PK__CreditoC__3214EC07A4B7A031 (CLUSTERED): [Id]

-- Claves foraneas
--   FK__CreditoCo__CajaD__2A8B4280 : ([CajaDiarioId]) -> [CREDITO].[CajaDiario] ([CajaDiarioId])
--   FK__CreditoCo__Credi__29971E47 : ([CreditoId]) -> [CREDITO].[Credito] ([CreditoId])
