-- Índices de apoyo a consultas de informes y dashboard sobre CREDITO.Credito y CAJADIARIO.
-- Origen: sys.dm_db_missing_index_* tras ejecutar la suite de integración en local
-- (avg_user_impact 37-95 %). Idempotente; tablas de ~50k filas: ventana corta.
-- Validar en Azure con Query Store antes/después; si no mejora el plan, DROP INDEX es seguro.

SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes WHERE name = N'IX_Credito_PersonaAval_Estado' AND object_id = OBJECT_ID(N'CREDITO.Credito')
)
    CREATE NONCLUSTERED INDEX IX_Credito_PersonaAval_Estado ON CREDITO.Credito (PersonaAvalId, Estado);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes WHERE name = N'IX_Credito_Estado_FechaDesembolso' AND object_id = OBJECT_ID(N'CREDITO.Credito')
)
    CREATE NONCLUSTERED INDEX IX_Credito_Estado_FechaDesembolso ON CREDITO.Credito (Estado, FechaDesembolso) INCLUDE (OficinaId);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes WHERE name = N'IX_Credito_Estado_FechaPagado' AND object_id = OBJECT_ID(N'CREDITO.Credito')
)
    CREATE NONCLUSTERED INDEX IX_Credito_Estado_FechaPagado ON CREDITO.Credito (Estado, FechaPagado);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes WHERE name = N'IX_Credito_FechaAprobacion_Estado' AND object_id = OBJECT_ID(N'CREDITO.Credito')
)
    CREATE NONCLUSTERED INDEX IX_Credito_FechaAprobacion_Estado ON CREDITO.Credito (FechaAprobacion, Estado);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes WHERE name = N'IX_CajaDiario_FechaIniOperacion' AND object_id = OBJECT_ID(N'CREDITO.CajaDiario')
)
    CREATE NONCLUSTERED INDEX IX_CajaDiario_FechaIniOperacion ON CREDITO.CajaDiario (FechaIniOperacion);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes WHERE name = N'IX_MovimientoCaja_Estado_FechaReg' AND object_id = OBJECT_ID(N'CREDITO.MovimientoCaja')
)
    CREATE NONCLUSTERED INDEX IX_MovimientoCaja_Estado_FechaReg ON CREDITO.MovimientoCaja (Estado, FechaReg)
        INCLUDE (CajaDiarioId, PersonaId, UsuarioRegId, Operacion, ImportePago);
GO
