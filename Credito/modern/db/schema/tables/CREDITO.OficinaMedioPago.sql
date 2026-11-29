-- Tabla: [CREDITO].[OficinaMedioPago]
-- Fuente de verdad: deploy/sql/2026-11-25-oficina-medio-pago.sql
-- Snapshot para EsquemaContratoTests (CI).

CREATE TABLE [CREDITO].[OficinaMedioPago] (
    [OficinaMedioPagoId] int IDENTITY NOT NULL,
    [OficinaId] int NOT NULL,
    [ParentOficinaMedioPagoId] int NULL,
    [TipoPagoId] smallint NOT NULL,
    [Nombre] nvarchar(80) NOT NULL,
    [MarcaCodigo] nvarchar(32) NOT NULL,
    [Orden] int NOT NULL,
    [Activo] bit NOT NULL,
    [EsDigital] bit NOT NULL,
    [UsaCelular] bit NOT NULL,
    [Telefono] nvarchar(20) NULL,
    [UsaCuenta] bit NOT NULL,
    [NumeroCuenta] nvarchar(40) NULL,
    [Cci] nvarchar(30) NULL,
    [UsaQr] bit NOT NULL,
    [QrEmvPayload] nvarchar(max) NULL,
    [QrNota] nvarchar(200) NULL,
    [FamiliaCodigo] nvarchar(32) NULL,
    [SoloCentral] bit NOT NULL,
    [CreatedAtUtc] datetime2(0) NOT NULL,
    [UpdatedAtUtc] datetime2(0) NOT NULL
);
