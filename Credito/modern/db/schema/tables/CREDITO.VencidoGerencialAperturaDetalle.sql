-- Tabla: [CREDITO].[VencidoGerencialAperturaDetalle]

CREATE TABLE [CREDITO].[VencidoGerencialAperturaDetalle] (
    [VencidoGerencialAperturaDetalleId] bigint IDENTITY NOT NULL,
    [Periodo] date NOT NULL,
    [UsuarioId] int NOT NULL,
    [CreditoId] int NOT NULL,
    [PlanPagoId] int NOT NULL,
    [FechaVencimiento] date NOT NULL,
    [SaldoVencidoApertura] decimal(18,2) NOT NULL,
    [CierreOrigenId] bigint NOT NULL,
    [FechaRegistro] datetime2(0) NOT NULL
);

-- Indices
--   INDEX IX_VencidoGerencialApertura_Usuario (NONCLUSTERED): [Periodo], [UsuarioId] INCLUDE ([CreditoId], [PlanPagoId], [SaldoVencidoApertura])
--   PRIMARY KEY PK_VencidoGerencialAperturaDetalle (CLUSTERED): [VencidoGerencialAperturaDetalleId]
--   UNIQUE UQ_VencidoGerencialApertura_PeriodoPlan (NONCLUSTERED): [Periodo], [PlanPagoId]

-- Claves foraneas
--   FK_VencidoGerencialApertura_Cierre : ([CierreOrigenId]) -> [CREDITO].[CierreGerencial] ([CierreGerencialId])
