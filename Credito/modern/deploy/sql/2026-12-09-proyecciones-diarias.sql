/*
  Módulo: Proyecciones Diarias (meta diaria por analista vs créditos aprobados).
  - Tablas: CREDITO.ProyeccionDiaria, CREDITO.ProyeccionDiariaDetalle, CREDITO.ProyeccionDiariaHistorial
  - Menú: PROYECCIONES (Url = ProyeccionesDiarias -> SPA /cobranzas/proyecciones)
  - Roles: ADMINISTRADOR / ADMIN + ENCARGADO
  Idempotente y 100% compatible con Azure SQL Database (Basic v12) y SQL Server local.
*/

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF OBJECT_ID(N'CREDITO.ProyeccionDiaria', N'U') IS NULL
BEGIN
    CREATE TABLE CREDITO.ProyeccionDiaria (
        ProyeccionDiariaId INT IDENTITY(1,1) NOT NULL,
        OficinaId INT NOT NULL,
        Fecha DATE NOT NULL,
        Estado VARCHAR(15) NOT NULL CONSTRAINT DF_ProyeccionDiaria_Estado DEFAULT ('ABIERTA'),
        ObservacionBrechas NVARCHAR(1000) NULL,
        UsuarioRegId INT NOT NULL,
        FechaReg DATETIME NOT NULL CONSTRAINT DF_ProyeccionDiaria_FechaReg DEFAULT (dbo.ufnFecha()),
        UsuarioModId INT NULL,
        FechaMod DATETIME NULL,
        UsuarioCierreId INT NULL,
        FechaCierre DATETIME NULL,
        CONSTRAINT PK_ProyeccionDiaria PRIMARY KEY CLUSTERED (ProyeccionDiariaId),
        CONSTRAINT UQ_ProyeccionDiaria_Oficina_Fecha UNIQUE (OficinaId, Fecha),
        CONSTRAINT CK_ProyeccionDiaria_Estado CHECK (Estado IN ('ABIERTA', 'CERRADA')),
        CONSTRAINT FK_ProyeccionDiaria_Oficina FOREIGN KEY (OficinaId) REFERENCES MAESTRO.Oficina(OficinaId),
        CONSTRAINT FK_ProyeccionDiaria_UsuarioReg FOREIGN KEY (UsuarioRegId) REFERENCES MAESTRO.Usuario(UsuarioId),
        CONSTRAINT FK_ProyeccionDiaria_UsuarioMod FOREIGN KEY (UsuarioModId) REFERENCES MAESTRO.Usuario(UsuarioId),
        CONSTRAINT FK_ProyeccionDiaria_UsuarioCierre FOREIGN KEY (UsuarioCierreId) REFERENCES MAESTRO.Usuario(UsuarioId)
    );

    CREATE INDEX IX_ProyeccionDiaria_Fecha
        ON CREDITO.ProyeccionDiaria (Fecha, OficinaId);
END;

IF OBJECT_ID(N'CREDITO.ProyeccionDiariaDetalle', N'U') IS NULL
BEGIN
    CREATE TABLE CREDITO.ProyeccionDiariaDetalle (
        ProyeccionDiariaDetalleId INT IDENTITY(1,1) NOT NULL,
        ProyeccionDiariaId INT NOT NULL,
        UsuarioId INT NOT NULL,
        MetaMonto DECIMAL(16,2) NOT NULL CONSTRAINT DF_ProyDet_MetaMonto DEFAULT (0),
        MetaOperaciones INT NOT NULL CONSTRAINT DF_ProyDet_MetaOp DEFAULT (0),
        VencidosMonto DECIMAL(16,2) NULL,
        VencidosClientes INT NULL,
        RetomantesCantidad INT NULL,
        RetomantesMonto DECIMAL(16,2) NULL,
        NuevosCantidad INT NULL,
        NuevosMonto DECIMAL(16,2) NULL,
        Observacion NVARCHAR(300) NULL,
        CONSTRAINT PK_ProyeccionDiariaDetalle PRIMARY KEY CLUSTERED (ProyeccionDiariaDetalleId),
        CONSTRAINT UQ_ProyeccionDiariaDetalle_Proy_Usuario UNIQUE (ProyeccionDiariaId, UsuarioId),
        CONSTRAINT CK_ProyDet_NoNegativo CHECK (
            MetaMonto >= 0 AND MetaOperaciones >= 0
            AND (VencidosMonto IS NULL OR VencidosMonto >= 0)
            AND (VencidosClientes IS NULL OR VencidosClientes >= 0)
            AND (RetomantesCantidad IS NULL OR RetomantesCantidad >= 0)
            AND (RetomantesMonto IS NULL OR RetomantesMonto >= 0)
            AND (NuevosCantidad IS NULL OR NuevosCantidad >= 0)
            AND (NuevosMonto IS NULL OR NuevosMonto >= 0)
        ),
        CONSTRAINT FK_ProyDet_Proyeccion FOREIGN KEY (ProyeccionDiariaId)
            REFERENCES CREDITO.ProyeccionDiaria(ProyeccionDiariaId) ON DELETE CASCADE,
        CONSTRAINT FK_ProyDet_Usuario FOREIGN KEY (UsuarioId)
            REFERENCES MAESTRO.Usuario(UsuarioId)
    );

    CREATE INDEX IX_ProyeccionDiariaDetalle_Usuario
        ON CREDITO.ProyeccionDiariaDetalle (UsuarioId, ProyeccionDiariaId);
END;

IF OBJECT_ID(N'CREDITO.ProyeccionDiariaHistorial', N'U') IS NULL
BEGIN
    CREATE TABLE CREDITO.ProyeccionDiariaHistorial (
        ProyeccionDiariaHistorialId BIGINT IDENTITY(1,1) NOT NULL,
        ProyeccionDiariaId INT NOT NULL,
        Accion VARCHAR(25) NOT NULL,
        Resumen NVARCHAR(500) NOT NULL,
        UsuarioId INT NOT NULL,
        FechaReg DATETIME NOT NULL CONSTRAINT DF_ProyHist_FechaReg DEFAULT (dbo.ufnFecha()),
        CONSTRAINT PK_ProyeccionDiariaHistorial PRIMARY KEY CLUSTERED (ProyeccionDiariaHistorialId),
        CONSTRAINT FK_ProyHist_Proyeccion FOREIGN KEY (ProyeccionDiariaId)
            REFERENCES CREDITO.ProyeccionDiaria(ProyeccionDiariaId) ON DELETE CASCADE,
        CONSTRAINT FK_ProyHist_Usuario FOREIGN KEY (UsuarioId)
            REFERENCES MAESTRO.Usuario(UsuarioId)
    );

    CREATE INDEX IX_ProyeccionDiariaHistorial_Proy
        ON CREDITO.ProyeccionDiariaHistorial (ProyeccionDiariaId, FechaReg DESC);
END;

-- Menú PROYECCIONES bajo REPORTES (mismo grupo que CONTROL COBRANZA)
DECLARE @RefReportes decimal(3, 1);

SELECT TOP (1)
    @RefReportes = Orden
FROM MAESTRO.Menu
WHERE IndPadre = 1
  AND (
      Denominacion IN (N'REPORTES', N'Reportes', N'INFORMES', N'Informes', N'COBRANZAS', N'Cobranzas')
      OR UPPER(LTRIM(RTRIM(ISNULL(Modulo, N'')))) IN (N'REPORTES', N'REPORTE', N'INFORMES', N'COBRANZAS')
  )
ORDER BY Orden;

IF @RefReportes IS NOT NULL
BEGIN
    DECLARE @MenuId int;

    SELECT @MenuId = MenuId
    FROM MAESTRO.Menu
    WHERE Url IN (N'ProyeccionesDiarias', N'Proyecciones', N'/cobranzas/proyecciones')
       OR Denominacion IN (N'PROYECCIONES', N'PROYECCIONES DIARIAS', N'Proyecciones');

    IF @MenuId IS NULL
    BEGIN
        INSERT INTO MAESTRO.Menu (Denominacion, Modulo, Url, Icono, IndPadre, Orden, Referencia)
        VALUES (N'PROYECCIONES', N'REPORTES', N'ProyeccionesDiarias', NULL, 0, 30.7, @RefReportes);
        SET @MenuId = SCOPE_IDENTITY();
    END
    ELSE
    BEGIN
        UPDATE MAESTRO.Menu
        SET Denominacion = N'PROYECCIONES',
            Modulo = N'REPORTES',
            Url = N'ProyeccionesDiarias',
            IndPadre = 0,
            Referencia = @RefReportes,
            Orden = ISNULL(Orden, 30.7)
        WHERE MenuId = @MenuId;
    END;

    ;WITH RolesOk AS (
        SELECT RolId
        FROM MAESTRO.Rol
        WHERE Estado = 1
          AND UPPER(REPLACE(LTRIM(RTRIM(Denominacion)), N' ', N'')) IN (
              N'ADMINISTRADOR', N'ADMIN', N'ENCARGADO'
          )
    )
    INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
    SELECT r.RolId, @MenuId
    FROM RolesOk AS r
    WHERE NOT EXISTS (
        SELECT 1 FROM MAESTRO.RolMenu AS rm WHERE rm.RolId = r.RolId AND rm.MenuId = @MenuId
    );
END;

SELECT
    OBJECT_ID(N'CREDITO.ProyeccionDiaria', N'U') AS ProyeccionDiaria,
    OBJECT_ID(N'CREDITO.ProyeccionDiariaDetalle', N'U') AS ProyeccionDiariaDetalle,
    OBJECT_ID(N'CREDITO.ProyeccionDiariaHistorial', N'U') AS ProyeccionDiariaHistorial;
GO
