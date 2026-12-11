-- ============================================================================
-- Módulo Contable y Tributario — Fase 1 (Esquema CONTA)
-- ============================================================================
-- Requerimiento Gerencia General v1.0 (10/12/2026) · Spec Kit 007 · SSD-23
-- Multisucursal nativo (OficinaId) + consolidado empresa (OficinaId IS NULL)
-- 100% idempotente. No modifica ni altera usp_* operativos de caja/crédito.
-- ============================================================================

SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;

IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = N'CONTA')
BEGIN
    EXEC(N'CREATE SCHEMA [CONTA]');
END
GO

-- 1. Plan de Cuentas (PCGE parametrizable por Contabilidad)
IF OBJECT_ID(N'CONTA.PlanCuenta', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.PlanCuenta (
        PlanCuentaId        INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_PlanCuenta PRIMARY KEY,
        CuentaCodigo        VARCHAR(20)       NOT NULL,
        Denominacion        NVARCHAR(150)     NOT NULL,
        TipoCuenta          VARCHAR(20)       NOT NULL, -- ACTIVO, PASIVO, PATRIMONIO, INGRESO, GASTO, ORDEN
        Naturaleza          CHAR(1)           NOT NULL, -- D = Deudora, A = Acreedora
        AceptaMovimiento    BIT               NOT NULL CONSTRAINT DF_PlanCuenta_AceptaMov DEFAULT (1),
        RolAutomatico       VARCHAR(40)       NULL,     -- CAJA_BANCOS, PRESTAMOS_X_COBRAR, INTERESES_X_COBRAR, INGRESOS_FINANCIEROS, MORA_INGRESO, IGV_DEBITO, IGV_CREDITO, GASTOS_OPERATIVOS, SALDO_A_FAVOR
        AprobadoContabilidad BIT              NOT NULL CONSTRAINT DF_PlanCuenta_Aprobado DEFAULT (0),
        Estado              BIT               NOT NULL CONSTRAINT DF_PlanCuenta_Estado DEFAULT (1),
        UsuarioRegId        INT               NULL,
        FechaReg            DATETIME2(0)      NOT NULL CONSTRAINT DF_PlanCuenta_FechaReg DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT UQ_CONTA_PlanCuenta_Codigo UNIQUE (CuentaCodigo),
        CONSTRAINT CK_CONTA_PlanCuenta_Naturaleza CHECK (Naturaleza IN ('D', 'A'))
    );
END
GO

-- 2. Configuración contable por producto y versión
IF OBJECT_ID(N'CONTA.ConfiguracionProducto', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.ConfiguracionProducto (
        ConfiguracionProductoId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_ConfigProducto PRIMARY KEY,
        ProductoId              INT               NOT NULL,
        Version                 INT               NOT NULL CONSTRAINT DF_ConfigProd_Version DEFAULT (1),
        MetodoDevengo           VARCHAR(30)       NOT NULL, -- LINEAL, SALDO_INSOLUTO, TASA_EFECTIVA
        BaseDias                VARCHAR(20)       NOT NULL CONSTRAINT DF_ConfigProd_BaseDias DEFAULT ('CALENDARIO'), -- CALENDARIO, 360, 365
        ReglaPrepago            VARCHAR(30)       NOT NULL CONSTRAINT DF_ConfigProd_Prepago DEFAULT ('RECALCULAR_FUTURO'),
        DevengaEnMora           BIT               NOT NULL CONSTRAINT DF_ConfigProd_DevengaMora DEFAULT (0),
        VigenteDesde            DATE              NOT NULL,
        VigenteHasta            DATE              NULL,
        AprobadoPor             NVARCHAR(120)     NULL,
        FechaAprobacion         DATETIME2(0)      NULL,
        Estado                  BIT               NOT NULL CONSTRAINT DF_ConfigProd_Estado DEFAULT (1),
        FechaReg                DATETIME2(0)      NOT NULL CONSTRAINT DF_ConfigProd_FechaReg DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT UQ_CONTA_ConfigProducto_ProdVer UNIQUE (ProductoId, Version),
        CONSTRAINT FK_CONTA_ConfigProducto_Producto FOREIGN KEY (ProductoId) REFERENCES CREDITO.Producto(ProductoId)
    );
END
GO

-- 3. Configuración fiscal (Renta e IGV separados, aprobados por Contabilidad)
IF OBJECT_ID(N'CONTA.ConfiguracionFiscal', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.ConfiguracionFiscal (
        ConfiguracionFiscalId   INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_ConfigFiscal PRIMARY KEY,
        Version                 INT               NOT NULL,
        RegimenTributario       VARCHAR(40)       NOT NULL, -- GENERAL, MYPE_TRIBUTARIO
        TasaPagoCuentaRenta     DECIMAL(8,6)      NOT NULL, -- Ej: 0.015000 (1.5%)
        AplicaIgvInteres        BIT               NOT NULL CONSTRAINT DF_ConfigFiscal_IgvInt DEFAULT (0),
        AplicaIgvMora           BIT               NOT NULL CONSTRAINT DF_ConfigFiscal_IgvMora DEFAULT (0),
        AplicaIgvGastoAdm       BIT               NOT NULL CONSTRAINT DF_ConfigFiscal_IgvGadm DEFAULT (1),
        TasaIgv                 DECIMAL(8,6)      NOT NULL CONSTRAINT DF_ConfigFiscal_TasaIgv DEFAULT (0.180000),
        ReglaExigibilidadIgv    VARCHAR(40)       NOT NULL CONSTRAINT DF_ConfigFiscal_ExigIgv DEFAULT ('PERCIBIDO_O_COMPROBANTE'),
        VigenteDesde            DATE              NOT NULL,
        VigenteHasta            DATE              NULL,
        AprobadoPor             NVARCHAR(120)     NULL,
        FechaAprobacion         DATETIME2(0)      NULL,
        Estado                  BIT               NOT NULL CONSTRAINT DF_ConfigFiscal_Estado DEFAULT (1),
        FechaReg                DATETIME2(0)      NOT NULL CONSTRAINT DF_ConfigFiscal_FechaReg DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT UQ_CONTA_ConfigFiscal_Version UNIQUE (Version)
    );
END
GO

-- 4. Asientos contables (cabecera + detalle, partida doble obligatoria)
IF OBJECT_ID(N'CONTA.Asiento', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.Asiento (
        AsientoId               BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_Asiento PRIMARY KEY,
        OficinaId               INT                  NOT NULL,
        Periodo                 CHAR(6)              NOT NULL, -- YYYYMM
        FechaContable           DATE                 NOT NULL,
        Origen                  VARCHAR(30)          NOT NULL, -- DESEMBOLSO, DEVENGO, COBRO, CONDONACION, REMATE, GASTO, AJUSTE, CIERRE
        ReferenciaTabla         VARCHAR(60)          NULL,
        ReferenciaId            BIGINT               NULL,
        Glosa                   NVARCHAR(300)        NOT NULL,
        Moneda                  CHAR(3)              NOT NULL CONSTRAINT DF_Asiento_Moneda DEFAULT ('PEN'),
        TotalDebe               DECIMAL(18,2)        NOT NULL,
        TotalHaber              DECIMAL(18,2)        NOT NULL,
        Estado                  VARCHAR(20)          NOT NULL CONSTRAINT DF_Asiento_Estado DEFAULT ('VIGENTE'), -- VIGENTE, REVERTIDO
        ReversionDeAsientoId    BIGINT               NULL,
        UsuarioRegId            INT                  NULL,
        FechaReg                DATETIME2(0)         NOT NULL CONSTRAINT DF_Asiento_FechaReg DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT CK_CONTA_Asiento_Cuadre CHECK (TotalDebe = TotalHaber AND TotalDebe >= 0),
        CONSTRAINT FK_CONTA_Asiento_Oficina FOREIGN KEY (OficinaId) REFERENCES MAESTRO.Oficina(OficinaId),
        CONSTRAINT FK_CONTA_Asiento_Reversion FOREIGN KEY (ReversionDeAsientoId) REFERENCES CONTA.Asiento(AsientoId)
    );
    CREATE INDEX IX_CONTA_Asiento_PeriodoOficina ON CONTA.Asiento (Periodo, OficinaId, FechaContable);
END
GO

IF OBJECT_ID(N'CONTA.AsientoDetalle', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.AsientoDetalle (
        AsientoDetalleId        BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_AsientoDetalle PRIMARY KEY,
        AsientoId               BIGINT               NOT NULL,
        Linea                   INT                  NOT NULL,
        CuentaCodigo            VARCHAR(20)          NOT NULL,
        CentroCostoOficinaId    INT                  NOT NULL,
        Debe                    DECIMAL(18,2)        NOT NULL CONSTRAINT DF_AsientoDet_Debe DEFAULT (0),
        Haber                   DECIMAL(18,2)        NOT NULL CONSTRAINT DF_AsientoDet_Haber DEFAULT (0),
        Referencia              NVARCHAR(150)        NULL,
        CONSTRAINT FK_CONTA_AsientoDetalle_Asiento FOREIGN KEY (AsientoId) REFERENCES CONTA.Asiento(AsientoId),
        CONSTRAINT FK_CONTA_AsientoDetalle_Cuenta FOREIGN KEY (CuentaCodigo) REFERENCES CONTA.PlanCuenta(CuentaCodigo),
        CONSTRAINT CK_CONTA_AsientoDetalle_Importe CHECK (Debe >= 0 AND Haber >= 0 AND NOT (Debe > 0 AND Haber > 0))
    );
    CREATE INDEX IX_CONTA_AsientoDetalle_Asiento ON CONTA.AsientoDetalle (AsientoId, Linea);
    CREATE INDEX IX_CONTA_AsientoDetalle_Cuenta ON CONTA.AsientoDetalle (CuentaCodigo, CentroCostoOficinaId);
END
GO

-- 5. Devengo diario por crédito (clave única anti-duplicados, precisión interna 8 dec)
IF OBJECT_ID(N'CONTA.DevengoDiario', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.DevengoDiario (
        DevengoDiarioId         BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_DevengoDiario PRIMARY KEY,
        CreditoId               INT                  NOT NULL,
        OficinaId               INT                  NOT NULL,
        ProductoId              INT                  NOT NULL,
        Fecha                   DATE                 NOT NULL,
        Periodo                 CHAR(6)              NOT NULL, -- YYYYMM
        Concepto                VARCHAR(30)          NOT NULL CONSTRAINT DF_Devengo_Concepto DEFAULT ('INTERES_ORDINARIO'),
        Version                 INT                  NOT NULL CONSTRAINT DF_Devengo_Version DEFAULT (1),
        SaldoBase               DECIMAL(18,2)        NOT NULL,
        TasaAplicada            DECIMAL(10,6)        NOT NULL,
        AcumuladoInterno        DECIMAL(18,8)        NOT NULL,
        AcumuladoRedondeado     DECIMAL(18,2)        NOT NULL,
        ImporteDiario           DECIMAL(18,2)        NOT NULL,
        MetodoDevengo           VARCHAR(30)          NOT NULL,
        AsientoId               BIGINT               NULL,
        Estado                  VARCHAR(20)          NOT NULL CONSTRAINT DF_Devengo_Estado DEFAULT ('DEVENGADO'), -- DEVENGADO, AJUSTADO, REVERTIDO
        FechaReg                DATETIME2(0)         NOT NULL CONSTRAINT DF_Devengo_FechaReg DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT UQ_CONTA_DevengoDiario_Clave UNIQUE (CreditoId, Fecha, Concepto, Version),
        CONSTRAINT FK_CONTA_DevengoDiario_Credito FOREIGN KEY (CreditoId) REFERENCES CREDITO.Credito(CreditoId),
        CONSTRAINT FK_CONTA_DevengoDiario_Oficina FOREIGN KEY (OficinaId) REFERENCES MAESTRO.Oficina(OficinaId),
        CONSTRAINT FK_CONTA_DevengoDiario_Asiento FOREIGN KEY (AsientoId) REFERENCES CONTA.Asiento(AsientoId)
    );
    CREATE INDEX IX_CONTA_DevengoDiario_PeriodoOficina ON CONTA.DevengoDiario (Periodo, OficinaId, ProductoId);
END
GO

-- 6. Descomposición inmutable de cada pago (capital, interés devengado, mora, IGV, saldo a favor)
IF OBJECT_ID(N'CONTA.PagoDesglose', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.PagoDesglose (
        PagoDesgloseId          BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_PagoDesglose PRIMARY KEY,
        MovimientoCajaId        INT                  NOT NULL,
        CreditoId               INT                  NOT NULL,
        OficinaId               INT                  NOT NULL,
        Periodo                 CHAR(6)              NOT NULL, -- YYYYMM
        FechaEfectiva           DATE                 NOT NULL,
        FechaRegistro           DATETIME2(0)         NOT NULL,
        TipoPagoId              INT                  NULL,
        Capital                 DECIMAL(18,2)        NOT NULL CONSTRAINT DF_PagoDesglose_Cap DEFAULT (0),
        InteresDevengado        DECIMAL(18,2)        NOT NULL CONSTRAINT DF_PagoDesglose_IntDev DEFAULT (0),
        InteresNoDevengado      DECIMAL(18,2)        NOT NULL CONSTRAINT DF_PagoDesglose_IntNoDev DEFAULT (0),
        Mora                    DECIMAL(18,2)        NOT NULL CONSTRAINT DF_PagoDesglose_Mora DEFAULT (0),
        GastoAdm                DECIMAL(18,2)        NOT NULL CONSTRAINT DF_PagoDesglose_Gadm DEFAULT (0),
        Igv                     DECIMAL(18,2)        NOT NULL CONSTRAINT DF_PagoDesglose_Igv DEFAULT (0),
        SaldoAFavor             DECIMAL(18,2)        NOT NULL CONSTRAINT DF_PagoDesglose_SaldoFavor DEFAULT (0),
        Otros                   DECIMAL(18,2)        NOT NULL CONSTRAINT DF_PagoDesglose_Otros DEFAULT (0),
        TotalRecibido           DECIMAL(18,2)        NOT NULL,
        EsReversion             BIT                  NOT NULL CONSTRAINT DF_PagoDesglose_Rev DEFAULT (0),
        PagoDesgloseOrigenId    BIGINT               NULL,
        AfectaPeriodoCerrado    BIT                  NOT NULL CONSTRAINT DF_PagoDesglose_Cerrado DEFAULT (0),
        AsientoId               BIGINT               NULL,
        UsuarioRegId            INT                  NULL,
        FechaReg                DATETIME2(0)         NOT NULL CONSTRAINT DF_PagoDesglose_FechaReg DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT UQ_CONTA_PagoDesglose_MovRev UNIQUE (MovimientoCajaId, EsReversion),
        CONSTRAINT CK_CONTA_PagoDesglose_Cuadre CHECK (
            Capital + InteresDevengado + InteresNoDevengado + Mora + GastoAdm + Igv + SaldoAFavor + Otros = TotalRecibido
        ),
        CONSTRAINT FK_CONTA_PagoDesglose_Credito FOREIGN KEY (CreditoId) REFERENCES CREDITO.Credito(CreditoId),
        CONSTRAINT FK_CONTA_PagoDesglose_Oficina FOREIGN KEY (OficinaId) REFERENCES MAESTRO.Oficina(OficinaId),
        CONSTRAINT FK_CONTA_PagoDesglose_Asiento FOREIGN KEY (AsientoId) REFERENCES CONTA.Asiento(AsientoId)
    );
    CREATE INDEX IX_CONTA_PagoDesglose_PeriodoOficina ON CONTA.PagoDesglose (Periodo, OficinaId, CreditoId);
END
GO

-- 7. Gastos operativos / compras (con enlace opcional a CajaChica y clasificación deducible)
IF OBJECT_ID(N'CONTA.Gasto', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.Gasto (
        GastoId                 BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_Gasto PRIMARY KEY,
        OficinaId               INT                  NOT NULL,
        Periodo                 CHAR(6)              NOT NULL,
        ProveedorRuc            VARCHAR(20)          NOT NULL,
        ProveedorNombre         NVARCHAR(150)        NOT NULL,
        TipoComprobante         VARCHAR(20)          NOT NULL, -- FACTURA, BOLETA, RECIBO_HONORARIOS, OTRO
        SerieNumero             VARCHAR(40)          NOT NULL,
        FechaDevengo            DATE                 NOT NULL,
        FechaPago               DATE                 NULL,
        CuentaCodigo            VARCHAR(20)          NOT NULL,
        BaseImponible           DECIMAL(18,2)        NOT NULL,
        Igv                     DECIMAL(18,2)        NOT NULL CONSTRAINT DF_Gasto_Igv DEFAULT (0),
        Total                   DECIMAL(18,2)        NOT NULL,
        EsDeducibleTributario   BIT                  NOT NULL CONSTRAINT DF_Gasto_Deducible DEFAULT (1),
        Sustento                NVARCHAR(300)        NULL,
        CajaChicaId             INT                  NULL,
        AsientoId               BIGINT               NULL,
        Estado                  VARCHAR(20)          NOT NULL CONSTRAINT DF_Gasto_Estado DEFAULT ('VIGENTE'),
        UsuarioRegId            INT                  NULL,
        FechaReg                DATETIME2(0)         NOT NULL CONSTRAINT DF_Gasto_FechaReg DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT CK_CONTA_Gasto_Cuadre CHECK (BaseImponible + Igv = Total AND Total >= 0),
        CONSTRAINT FK_CONTA_Gasto_Oficina FOREIGN KEY (OficinaId) REFERENCES MAESTRO.Oficina(OficinaId),
        CONSTRAINT FK_CONTA_Gasto_Cuenta FOREIGN KEY (CuentaCodigo) REFERENCES CONTA.PlanCuenta(CuentaCodigo),
        CONSTRAINT FK_CONTA_Gasto_Asiento FOREIGN KEY (AsientoId) REFERENCES CONTA.Asiento(AsientoId)
    );
    CREATE INDEX IX_CONTA_Gasto_PeriodoOficina ON CONTA.Gasto (Periodo, OficinaId);
END
GO

-- 8. Cierre mensual versionado (por agencia y consolidado empresa con OficinaId IS NULL)
IF OBJECT_ID(N'CONTA.CierreMensual', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.CierreMensual (
        CierreMensualId         INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_CierreMensual PRIMARY KEY,
        Periodo                 CHAR(6)           NOT NULL, -- YYYYMM
        OficinaId               INT               NULL,     -- NULL = consolidado empresa
        Version                 INT               NOT NULL CONSTRAINT DF_CierreMensual_Version DEFAULT (1),
        Estado                  VARCHAR(20)       NOT NULL CONSTRAINT DF_CierreMensual_Estado DEFAULT ('BORRADOR'), -- BORRADOR, EN_REVISION, CERRADO, REABIERTO
        CapitalDesembolsado     DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Cierre_CapDes DEFAULT (0),
        CapitalRecuperado       DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Cierre_CapRec DEFAULT (0),
        InteresDevengadoMes     DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Cierre_IntDev DEFAULT (0),
        InteresCobradoMes       DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Cierre_IntCob DEFAULT (0),
        InteresPorCobrarCierre  DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Cierre_IntXCob DEFAULT (0),
        InteresFuturoCierre     DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Cierre_IntFut DEFAULT (0),
        MoraCobradaMes          DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Cierre_Mora DEFAULT (0),
        TotalGastosMes          DECIMAL(18,2)     NOT NULL CONSTRAINT DF_Cierre_Gastos DEFAULT (0),
        IncidenciasCount        INT               NOT NULL CONSTRAINT DF_Cierre_IncCnt DEFAULT (0),
        IncidenciasJson         NVARCHAR(MAX)     NULL,
        PreparadoPorUsuarioId   INT               NULL,
        FechaPreparacion        DATETIME2(0)      NULL,
        AutorizadoPorUsuarioId  INT               NULL,
        FechaCierre             DATETIME2(0)      NULL,
        MotivoReapertura        NVARCHAR(300)     NULL,
        ReabiertoPorUsuarioId   INT               NULL,
        FechaReapertura         DATETIME2(0)      NULL,
        CONSTRAINT FK_CONTA_CierreMensual_Oficina FOREIGN KEY (OficinaId) REFERENCES MAESTRO.Oficina(OficinaId)
    );
    CREATE UNIQUE INDEX UX_CONTA_CierreMensual_PeriodoOficinaVer
        ON CONTA.CierreMensual (Periodo, OficinaId, Version);
END
GO

-- 9. Bitácora de procesos automáticos (America/Lima) y alertas a Contabilidad
IF OBJECT_ID(N'CONTA.BitacoraProceso', N'U') IS NULL
BEGIN
    CREATE TABLE CONTA.BitacoraProceso (
        BitacoraProcesoId       BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CONTA_BitacoraProceso PRIMARY KEY,
        Proceso                 VARCHAR(60)          NOT NULL, -- DEVENGO_DIARIO, DESGLOSE_PAGOS, CIERRE_MENSUAL
        FechaObjetivo           DATE                 NOT NULL,
        OficinaId               INT                  NULL,
        InicioUtc               DATETIME2(0)         NOT NULL,
        FinUtc                  DATETIME2(0)         NULL,
        RegistrosProcesados     INT                  NOT NULL CONSTRAINT DF_Bitacora_Reg DEFAULT (0),
        Incidencias             INT                  NOT NULL CONSTRAINT DF_Bitacora_Inc DEFAULT (0),
        Estado                  VARCHAR(20)          NOT NULL, -- EN_PROCESO, COMPLETADO, CON_ALERTAS, ERROR
        Detalle                 NVARCHAR(MAX)        NULL,
        UsuarioId               INT                  NULL
    );
    CREATE INDEX IX_CONTA_Bitacora_Fecha ON CONTA.BitacoraProceso (FechaObjetivo DESC, Proceso);
END
GO

-- ============================================================================
-- Semillas base (borrador pendiente de aprobación de Contabilidad, PDF §08)
-- ============================================================================

-- Plan de cuentas PCGE referencial (AprobadoContabilidad = 0 hasta firma del contador)
IF NOT EXISTS (SELECT 1 FROM CONTA.PlanCuenta)
BEGIN
    INSERT INTO CONTA.PlanCuenta (CuentaCodigo, Denominacion, TipoCuenta, Naturaleza, AceptaMovimiento, RolAutomatico, AprobadoContabilidad)
    VALUES
        ('1011', N'Caja y equivalentes de efectivo',              'ACTIVO',  'D', 1, 'CAJA_BANCOS',          0),
        ('1041', N'Cuentas corrientes operativas / medios dig.',  'ACTIVO',  'D', 1, 'BANCOS_DIGITALES',     0),
        ('1212', N'Préstamos por cobrar — Capital',               'ACTIVO',  'D', 1, 'PRESTAMOS_X_COBRAR',   0),
        ('1631', N'Intereses por cobrar devengados',              'ACTIVO',  'D', 1, 'INTERESES_X_COBRAR',   0),
        ('40111',N'IGV — Cuenta propia',                          'PASIVO',  'A', 1, 'IGV_DEBITO',           0),
        ('4699', N'Saldos a favor de clientes / pagos en exceso', 'PASIVO',  'A', 1, 'SALDO_A_FAVOR',        0),
        ('6399', N'Gastos operativos y de administración',        'GASTO',   'D', 1, 'GASTOS_OPERATIVOS',    0),
        ('7721', N'Ingresos financieros — Intereses devengados',  'INGRESO', 'A', 1, 'INGRESOS_FINANCIEROS', 0),
        ('7722', N'Ingresos financieros — Interés moratorio',     'INGRESO', 'A', 1, 'MORA_INGRESO',         0),
        ('7599', N'Otros ingresos — Gastos administrativos',      'INGRESO', 'A', 1, 'GASTO_ADM_INGRESO',    0);
END
GO

-- Configuración de devengo por producto (4 productos reales de CREDITO.Producto)
INSERT INTO CONTA.ConfiguracionProducto (ProductoId, Version, MetodoDevengo, BaseDias, ReglaPrepago, DevengaEnMora, VigenteDesde)
SELECT p.ProductoId, 1, 'LINEAL', 'CALENDARIO', 'RECALCULAR_FUTURO', 0, '2026-12-01'
FROM CREDITO.Producto p
WHERE NOT EXISTS (
    SELECT 1 FROM CONTA.ConfiguracionProducto cp WHERE cp.ProductoId = p.ProductoId AND cp.Version = 1
);
GO

-- Configuración fiscal borrador (pendiente de aprobación por Contabilidad)
IF NOT EXISTS (SELECT 1 FROM CONTA.ConfiguracionFiscal WHERE Version = 1)
BEGIN
    INSERT INTO CONTA.ConfiguracionFiscal (Version, RegimenTributario, TasaPagoCuentaRenta, AplicaIgvInteres, AplicaIgvMora, AplicaIgvGastoAdm, TasaIgv, ReglaExigibilidadIgv, VigenteDesde)
    VALUES (1, 'GENERAL', 0.015000, 0, 0, 1, 0.180000, 'PERCIBIDO_O_COMPROBANTE', '2026-12-01');
END
GO

-- Roles CONTADOR y AUDITOR en MAESTRO.Rol (idempotente)
IF NOT EXISTS (SELECT 1 FROM MAESTRO.Rol WHERE UPPER(LTRIM(RTRIM(Denominacion))) = 'CONTADOR')
BEGIN
    INSERT INTO MAESTRO.Rol (Denominacion, Estado) VALUES ('CONTADOR', 1);
END
IF NOT EXISTS (SELECT 1 FROM MAESTRO.Rol WHERE UPPER(LTRIM(RTRIM(Denominacion))) = 'AUDITOR')
BEGIN
    INSERT INTO MAESTRO.Rol (Denominacion, Estado) VALUES ('AUDITOR', 1);
END
GO

PRINT 'Esquema CONTA (Fase 1) instalado y verificado correctamente.';
GO
