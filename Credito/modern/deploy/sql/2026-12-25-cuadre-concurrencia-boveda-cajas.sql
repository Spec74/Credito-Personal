-- Cuadre de dinero bajo concurrencia (2026-12-25). Idempotente (CREATE OR ALTER). No cambia reglas de negocio.
-- Defectos reproducidos con dos sesiones simultáneas sobre la BD local (deploy/scripts/test-cuadre-concurrencia.py):
--   * usp_CerrarCajasDiarios: 6 de 25 rondas trasladaron el mismo cierre dos veces a la bóveda (ingreso duplicado).
--   * usp_TransferirBoveda:   7 de 20 rondas aceptaron dos fondeos de 800 sobre un saldo de 1000 (origen en -600).
--   * usp_EntradaSalidaCajaDiario / usp_RegistrarTransferenciaBancos: misma validación-luego-débito sin candado.
-- Corrección: candado por bóveda/caja/oficina + validación de saldo ya bajo candado + transacción propia si el llamador no abre una.
-- Códigos de retorno de usp_EntradaSalidaCajaDiario: 0 ok · -1 caja inexistente · -2 saldo insuficiente (la API los mapea a 422).
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE [CREDITO].[usp_TransferirBoveda](
    @BovedaInicioId INT,
    @BovedaDestinoId INT,
    @Glosa VARCHAR(MAX),
    @Monto DECIMAL(16, 2),
    @UsuarioRegId INT,
    @flagAceptar INT,
    @BovedaMovTempId INT = 0,
    @TipoPagoId SMALLINT = 1,
    @TipoPagoOrigenId SMALLINT = 0,
    @TipoPagoDestinoId SMALLINT = 0)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- Concurrencia: débito y crédito son una unidad. Si no hay transacción del llamador se abre una propia.
    DECLARE @Own BIT = IIF(@@TRANCOUNT = 0, 1, 0);
    IF @Own = 1 BEGIN TRANSACTION;

    BEGIN TRY

    DECLARE @Estado BIT = 1;
    DECLARE @FechaReg DATETIME = dbo.ufnFecha();
    DECLARE @OrigenEsCentral BIT;
    DECLARE @DestinoEsCentral BIT;
    DECLARE @EsBilleteraCentral BIT;
    DECLARE @DualMedio BIT = CASE
        WHEN ISNULL(@TipoPagoOrigenId, 0) > 0 AND ISNULL(@TipoPagoDestinoId, 0) > 0
        THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END;

    IF @DualMedio = CAST(0 AS bit) AND ISNULL(@TipoPagoId, 0) < 1
    BEGIN
        RAISERROR(N'TipoPagoId es obligatorio; no se asume efectivo.', 16, 1);
        RETURN;
    END

    IF @DualMedio = CAST(1 AS bit)
    BEGIN
        SET @TipoPagoId = @TipoPagoOrigenId;
    END
    ELSE
    BEGIN
        SET @TipoPagoOrigenId = @TipoPagoId;
        SET @TipoPagoDestinoId = @TipoPagoId;
    END

    IF @flagAceptar = 0
    BEGIN
        IF @BovedaInicioId IS NULL OR @BovedaDestinoId IS NULL
            OR @BovedaInicioId < 1 OR @BovedaDestinoId < 1
        BEGIN
            RAISERROR(N'Origen y destino de bóveda son obligatorios.', 16, 1);
            RETURN;
        END

        IF @BovedaInicioId = @BovedaDestinoId
        BEGIN
            RAISERROR(N'La bóveda de origen y destino no pueden ser la misma.', 16, 1);
            RETURN;
        END

        IF @Monto IS NULL OR @Monto <= 0
        BEGIN
            RAISERROR(N'El monto debe ser mayor a cero.', 16, 1);
            RETURN;
        END

        IF NOT EXISTS (
            SELECT 1
            FROM MAESTRO.ValorTabla AS vt
            WHERE vt.TablaId = 13
              AND vt.ItemId = @TipoPagoOrigenId
              AND vt.ItemId > 0
              AND vt.ItemId NOT BETWEEN 6 AND 8
              AND ISNULL(vt.DesCorta, N'') <> N'OBSOLETO'
        )
        BEGIN
            RAISERROR(N'El medio de origen no es una marca activa.', 16, 1);
            RETURN;
        END

        IF NOT EXISTS (
            SELECT 1
            FROM MAESTRO.ValorTabla AS vt
            WHERE vt.TablaId = 13
              AND vt.ItemId = @TipoPagoDestinoId
              AND vt.ItemId > 0
              AND vt.ItemId NOT BETWEEN 6 AND 8
              AND ISNULL(vt.DesCorta, N'') <> N'OBSOLETO'
        )
        BEGIN
            RAISERROR(N'El medio de destino no es una marca activa.', 16, 1);
            RETURN;
        END

        SELECT @OrigenEsCentral = CAST(ISNULL(o.IndPrincipal, 0) AS bit)
        FROM CREDITO.Boveda AS b
        INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = b.OficinaId
        WHERE b.BovedaId = @BovedaInicioId;

        SELECT @DestinoEsCentral = CAST(ISNULL(o.IndPrincipal, 0) AS bit)
        FROM CREDITO.Boveda AS b
        INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = b.OficinaId
        WHERE b.BovedaId = @BovedaDestinoId;

        IF @OrigenEsCentral IS NULL OR @DestinoEsCentral IS NULL
        BEGIN
            RAISERROR(N'No se pudo resolver la oficina de origen o destino.', 16, 1);
            RETURN;
        END

        IF @DualMedio = CAST(0 AS bit)
        BEGIN
            SET @EsBilleteraCentral = CASE
                WHEN EXISTS (
                    SELECT 1 FROM MAESTRO.ValorTabla
                    WHERE TablaId = 13 AND ItemId = @TipoPagoId AND DesCorta = N'CENTRAL')
                THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END;

            IF @EsBilleteraCentral = CAST(1 AS bit)
            BEGIN
                IF @OrigenEsCentral = CAST(1 AS bit) AND @DestinoEsCentral = CAST(0 AS bit)
                BEGIN
                    SET @TipoPagoDestinoId = CASE
                        WHEN @TipoPagoId IN (10, 11) THEN CAST(2 AS smallint)
                        WHEN @TipoPagoId IN (12, 13) THEN CAST(3 AS smallint)
                        ELSE @TipoPagoId
                    END;
                END
                ELSE IF @OrigenEsCentral = CAST(0 AS bit) AND @DestinoEsCentral = CAST(1 AS bit)
                BEGIN
                    SET @TipoPagoOrigenId = CASE
                        WHEN @TipoPagoId IN (10, 11) THEN CAST(2 AS smallint)
                        WHEN @TipoPagoId IN (12, 13) THEN CAST(3 AS smallint)
                        ELSE @TipoPagoId
                    END;
                END
                ELSE
                BEGIN
                    RAISERROR(
                        N'Yape/Interbank Gerente y René solo aplican en fondeo Central→sucursal o remesa sucursal→Central.',
                        16, 1);
                    RETURN;
                END
            END
            ELSE IF @TipoPagoId IN (2, 3)
                 AND @OrigenEsCentral = CAST(1 AS bit)
            BEGIN
                RAISERROR(
                    N'En Central use Yape/Interbank Gerente o René (el genérico es el total de red).',
                    16, 1);
                RETURN;
            END
        END
        ELSE
        BEGIN
            -- Dual: cada extremo respeta las reglas de su sede (billeteras 10-13 solo en Central; genéricos 2/3 no en Central).
            -- Se permite combinar cualquier medio activo de origen con cualquier medio activo de destino (ej. Efectivo -> Yape).
            IF @TipoPagoOrigenId IN (10, 11, 12, 13) AND @OrigenEsCentral = CAST(0 AS bit)
            BEGIN
                RAISERROR(N'Yape/Interbank Gerente y René solo debitan desde Central.', 16, 1);
                RETURN;
            END
            IF @TipoPagoDestinoId IN (10, 11, 12, 13) AND @DestinoEsCentral = CAST(0 AS bit)
            BEGIN
                RAISERROR(N'Yape/Interbank Gerente y René solo acreditan en Central.', 16, 1);
                RETURN;
            END
            IF @TipoPagoOrigenId IN (2, 3) AND @OrigenEsCentral = CAST(1 AS bit)
            BEGIN
                RAISERROR(
                    N'En Central use Yape/Interbank Gerente o René (el genérico es el total de red).',
                    16, 1);
                RETURN;
            END
            IF @TipoPagoDestinoId IN (2, 3) AND @DestinoEsCentral = CAST(1 AS bit)
            BEGIN
                RAISERROR(
                    N'En Central acredite Yape/Interbank Gerente o René (no el genérico).',
                    16, 1);
                RETURN;
            END
        END

        -- Serializa los débitos de la(s) bóveda(s) involucrada(s): sin esto, dos fondeos simultáneos
        -- pasan ambos la validación de saldo y sobregiran el origen. Orden por BovedaId (evita deadlock A<->B).
        SELECT BovedaId
        FROM CREDITO.Boveda WITH (UPDLOCK, HOLDLOCK)
        WHERE BovedaId IN (@BovedaInicioId, @BovedaDestinoId)
        ORDER BY BovedaId;

        IF NOT EXISTS (SELECT 1 FROM CREDITO.Boveda WHERE BovedaId = @BovedaInicioId AND IndCierre = 0)
        BEGIN
            RAISERROR(N'La bóveda de origen no está abierta.', 16, 1);
            RETURN;
        END

        IF NOT EXISTS (SELECT 1 FROM CREDITO.Boveda WHERE BovedaId = @BovedaDestinoId AND IndCierre = 0)
        BEGIN
            RAISERROR(N'La bóveda de destino no está abierta.', 16, 1);
            RETURN;
        END

        DECLARE @HayCuentas BIT = CASE
            WHEN EXISTS (SELECT 1 FROM CREDITO.BovedaCuenta WHERE BovedaId = @BovedaInicioId)
            THEN 1 ELSE 0 END;
        DECLARE @SiBoveda DECIMAL(16, 2) = (
            SELECT SaldoInicial FROM CREDITO.Boveda WHERE BovedaId = @BovedaInicioId);
        DECLARE @SiMedio DECIMAL(16, 2) = ISNULL((
            SELECT SaldoInicial
            FROM CREDITO.BovedaCuenta
            WHERE BovedaId = @BovedaInicioId AND TipoPagoId = @TipoPagoOrigenId), 0);
        IF @HayCuentas = 0 AND @TipoPagoOrigenId = 1
            SET @SiMedio = ISNULL(@SiBoveda, 0);
        DECLARE @NetoMedio DECIMAL(16, 2) = ISNULL((
            SELECT SUM(IIF(IndEntrada = 1, Importe, -Importe))
            FROM CREDITO.BovedaMov
            WHERE BovedaId = @BovedaInicioId AND Estado = 1 AND TipoPagoId = @TipoPagoOrigenId), 0);

        IF (@SiMedio + @NetoMedio) < @Monto
        BEGIN
            RAISERROR(N'Saldo insuficiente en el medio de origen.', 16, 1);
            RETURN;
        END

        IF NOT EXISTS (
            SELECT 1 FROM CREDITO.BovedaCuenta
            WHERE BovedaId = @BovedaDestinoId AND TipoPagoId = @TipoPagoDestinoId
        )
        BEGIN
            INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
            VALUES (@BovedaDestinoId, @TipoPagoDestinoId, CAST(0 AS decimal(16, 2)));
        END

        INSERT INTO CREDITO.BovedaMov (
            BovedaId, CodOperacion, Glosa, Importe, IndEntrada, Estado, UsuarioRegId, FechaReg, TipoPagoId)
        VALUES (
            @BovedaInicioId, 'TRS', @Glosa, @Monto, 0, @Estado, @UsuarioRegId, @FechaReg, @TipoPagoOrigenId);
        EXEC CREDITO.usp_ActualizarSaldosBoveda @BovedaId = @BovedaInicioId;

        INSERT INTO CREDITO.BovedaMov (
            BovedaId, CodOperacion, Glosa, Importe, IndEntrada, Estado, UsuarioRegId, FechaReg, TipoPagoId)
        VALUES (
            @BovedaDestinoId, 'TRE', @Glosa, @Monto, 1, @Estado, @UsuarioRegId, @FechaReg, @TipoPagoDestinoId);
        EXEC CREDITO.usp_ActualizarSaldosBoveda @BovedaId = @BovedaDestinoId;
    END

    IF @flagAceptar = 2
    BEGIN
        SELECT BovedaId
        FROM CREDITO.Boveda WITH (UPDLOCK, HOLDLOCK)
        WHERE BovedaId = (
            SELECT BovedaInicioId FROM CREDITO.BovedaMovTemp WHERE BovedaMovTempId = @BovedaMovTempId);

        DELETE CREDITO.BovedaMov
        WHERE MovimientoBovedaId = (
            SELECT MovimientoBovedaIniId FROM CREDITO.BovedaMovTemp WHERE BovedaMovTempId = @BovedaMovTempId);

        SET @BovedaInicioId = (
            SELECT BovedaInicioId FROM CREDITO.BovedaMovTemp WHERE BovedaMovTempId = @BovedaMovTempId);
        EXEC CREDITO.usp_ActualizarSaldosBoveda @BovedaId = @BovedaInicioId;

        DELETE CREDITO.BovedaMovTemp WHERE BovedaMovTempId = @BovedaMovTempId;
    END

    IF @Own = 1 COMMIT TRANSACTION;

    END TRY
    BEGIN CATCH
        IF @Own = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROC [CREDITO].[usp_CerrarCajasDiarios]
    @UsuarioCierreId INT,
    @OficinaId INT = 1,
    @Sobrante DECIMAL(15, 2) = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @Sobrante < 0
    BEGIN
        RAISERROR(N'El sobrante no puede ser negativo.', 16, 1);
        RETURN;
    END

    SET @Sobrante = ROUND(@Sobrante, 2);

    DECLARE @Fecha DATETIME = dbo.ufnFecha();
    DECLARE @FechaTexto VARCHAR(20) = 'CIERRE ' + CONVERT(varchar, @Fecha, 103) + ' ';

    DECLARE @Own BIT = IIF(@@TRANCOUNT = 0, 1, 0);
    IF @Own = 1 BEGIN TRANSACTION;

    BEGIN TRY
        -- Concurrencia: un solo cierre por oficina a la vez. El segundo (doble clic, otro usuario) espera,
        -- ve TransBoveda = 1 y no traslada nada: antes ambos leían 0 y duplicaban el ingreso a bóveda.
        DECLARE @Recurso NVARCHAR(100) = N'CREDITO.CerrarCajasDiarios.' + CAST(@OficinaId AS NVARCHAR(12));
        DECLARE @Rc INT;
        EXEC @Rc = sp_getapplock
            @Resource = @Recurso, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 20000;
        IF @Rc < 0
        BEGIN
            RAISERROR(N'Hay otro cierre de cajas en curso en la oficina. Intente de nuevo en unos segundos.', 16, 1);
        END

        DECLARE @Principales INT = (
            SELECT COUNT(1)
            FROM CREDITO.Boveda
            WHERE OficinaId = @OficinaId
              AND IndCierre = 0
              AND IndTemporal = 0
        );
        IF @Principales > 1
        BEGIN
            RAISERROR(N'Hay más de una bóveda principal abierta en la oficina.', 16, 1);
        END

        DECLARE @BovedaId INT = (
            SELECT BovedaId
            FROM CREDITO.Boveda
            WHERE OficinaId = @OficinaId
              AND IndCierre = 0
              AND IndTemporal = 0
        );

        IF EXISTS (
            SELECT 1
            FROM CREDITO.Boveda
            WHERE OficinaId = @OficinaId
              AND IndCierre = 0
              AND IndTemporal = 1
        )
            SET @BovedaId = (
                SELECT BovedaId
                FROM CREDITO.Boveda
                WHERE OficinaId = @OficinaId
                  AND IndCierre = 0
                  AND IndTemporal = 1
            );

        IF @BovedaId IS NULL
        BEGIN
            RAISERROR(
                N'No se pueden cerrar las cajas: no existe una bóveda activa abierta en la oficina.',
                16,
                1
            );
        END;

        -- Cajas cerradas pendientes de trasladar. Se fijan una sola vez y el UPDATE final usa exactamente este conjunto.
        DECLARE @Pendientes TABLE (CajaDiarioId INT PRIMARY KEY, Caja VARCHAR(200));
        INSERT INTO @Pendientes (CajaDiarioId, Caja)
        SELECT CD.CajaDiarioId, C.Denominacion
        FROM CREDITO.CajaDiario CD WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN CREDITO.Caja C ON C.CajaId = CD.CajaId
        WHERE CD.IndCierre = 1
          AND CD.TransBoveda = 0
          AND C.OficinaId = @OficinaId;

        -- Nada pendiente: operación ya aplicada (reintento/doble clic). No registra ni el sobrante otra vez.
        IF NOT EXISTS (SELECT 1 FROM @Pendientes)
        BEGIN
            IF @Own = 1 COMMIT TRANSACTION;
            RETURN;
        END

        ;WITH MOVS_BASE AS (
            SELECT
                P.Caja,
                CD.CajaDiarioId,
                1 AS TipoPagoId,
                CD.SaldoInicial AS Importe
            FROM @Pendientes P
            INNER JOIN CREDITO.CajaDiario CD ON CD.CajaDiarioId = P.CajaDiarioId

            UNION ALL

            SELECT
                P.Caja,
                CD.CajaDiarioId,
                MC.TipoPagoId,
                SUM(IIF(MC.IndEntrada = 1, MC.ImportePago, -MC.ImportePago)) AS Importe
            FROM @Pendientes P
            INNER JOIN CREDITO.CajaDiario CD ON CD.CajaDiarioId = P.CajaDiarioId
            INNER JOIN CREDITO.MovimientoCaja MC ON MC.CajaDiarioId = CD.CajaDiarioId
            WHERE MC.Estado = 1
            GROUP BY P.Caja, CD.CajaDiarioId, MC.TipoPagoId
        ),
        CUENTAS AS (
            SELECT
                Caja,
                CajaDiarioId,
                TipoPagoId,
                SUM(Importe) AS Importe
            FROM MOVS_BASE
            GROUP BY Caja, CajaDiarioId, TipoPagoId
        )
        INSERT INTO CREDITO.BovedaMov (
            BovedaId,
            CodOperacion,
            Glosa,
            CajaDiarioId,
            TipoPagoId,
            Importe,
            IndEntrada,
            Estado,
            UsuarioRegId,
            FechaReg
        )
        SELECT
            @BovedaId,
            'TRE',
            @FechaTexto + CU.Caja,
            CU.CajaDiarioId,
            CU.TipoPagoId,
            ROUND(CU.Importe, 2),
            1,
            1,
            @UsuarioCierreId,
            @Fecha
        FROM CUENTAS CU
        WHERE ROUND(CU.Importe, 2) <> 0
        ORDER BY CU.CajaDiarioId, CU.TipoPagoId;

        IF @Sobrante > 0
            INSERT INTO CREDITO.BovedaMov (
                BovedaId,
                CodOperacion,
                Glosa,
                CajaDiarioId,
                TipoPagoId,
                Importe,
                IndEntrada,
                Estado,
                UsuarioRegId,
                FechaReg
            )
            VALUES (
                @BovedaId,
                'TRE',
                @FechaTexto + 'SOBRANTE',
                0,
                1,
                @Sobrante,
                1,
                1,
                @UsuarioCierreId,
                @Fecha
            );

        UPDATE CD
        SET CD.TransBoveda = 1
        FROM CREDITO.CajaDiario CD
        INNER JOIN @Pendientes P ON P.CajaDiarioId = CD.CajaDiarioId;

        EXEC CREDITO.usp_ActualizarSaldosBoveda @BovedaId = @BovedaId;

        IF @Own = 1 COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @Own = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROC [CREDITO].[usp_EntradaSalidaCajaDiario]
@CajaDiarioId INT ,
@PersonaId INT ,
@TipoOperacionId INT,
@Importe DECIMAL(16,2) = 0,
@Decripcion VARCHAR(MAX),
@UsuarioId INT,
@TipoPagoId INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @Own BIT = IIF(@@TRANCOUNT = 0, 1, 0);
    IF @Own = 1 BEGIN TRANSACTION;

    BEGIN TRY
        -- Concurrencia: serializa los movimientos de la misma caja. Sin esto, dos operaciones simultáneas
        -- recalculaban el saldo con datos viejos (la última en escribir pisaba a la otra) y una salida
        -- podía dejar la caja en negativo aunque cada una, por separado, tenía saldo.
        DECLARE @SaldoInicial DECIMAL(16,2);
        SELECT @SaldoInicial = SaldoInicial
        FROM CREDITO.CajaDiario WITH (UPDLOCK, HOLDLOCK)
        WHERE CajaDiarioId = @CajaDiarioId;

        IF @SaldoInicial IS NULL
        BEGIN
            IF @Own = 1 ROLLBACK TRANSACTION;
            RETURN -1;
        END

        DECLARE @IndEntrada BIT,@TipoOperacion CHAR(3)

        SELECT @IndEntrada=IndEntrada , @TipoOperacion=Codigo
        FROM MAESTRO.TipoOperacion
        WHERE TipoOperacionId=@TipoOperacionId

        DECLARE @entradas DECIMAL(16,2)=0, @salidas DECIMAL(16,2)=0

        SELECT @entradas=SUM(ImportePago)
        FROM CREDITO.MovimientoCaja
        WHERE CajaDiarioId=@CajaDiarioId AND Estado=1 AND IndEntrada=1

        SELECT @salidas=SUM(ImportePago)
        FROM CREDITO.MovimientoCaja
        WHERE CajaDiarioId=@CajaDiarioId AND Estado=1 AND IndEntrada=0

        -- Una salida no puede superar el saldo real (calculado de los movimientos, ya bajo candado).
        IF @IndEntrada = 0
           AND @Importe > @SaldoInicial + ISNULL(@entradas,0) - ISNULL(@salidas,0)
        BEGIN
            IF @Own = 1 ROLLBACK TRANSACTION;
            RETURN -2;
        END

        INSERT INTO CREDITO.MovimientoCaja
                ( CajaDiarioId,PersonaId ,Operacion ,ImportePago ,
                  Descripcion ,IndEntrada ,Estado ,UsuarioRegId ,FechaReg,TipoPagoId
                )
        VALUES  ( @CajaDiarioId,@PersonaId, @TipoOperacion , @Importe ,
                  @Decripcion , @IndEntrada, 1, @UsuarioId , dbo.ufnFecha(),@TipoPagoId)

        /*actualizar caja diario*/
        SET @entradas = ISNULL(@entradas,0) + IIF(@IndEntrada = 1, @Importe, 0);
        SET @salidas  = ISNULL(@salidas,0)  + IIF(@IndEntrada = 1, 0, @Importe);

        UPDATE CREDITO.CajaDiario
        SET Entradas=@entradas , Salidas = @salidas ,
            SaldoFinal = SaldoInicial + @entradas - @salidas
        WHERE CajaDiarioId=@CajaDiarioId

        IF @Own = 1 COMMIT TRANSACTION;
        RETURN 0;
    END TRY
    BEGIN CATCH
        IF @Own = 1 AND XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE [CREDITO].[usp_RegistrarTransferenciaBancos]
    @BovedaId INT,
    @TipoPagoOrigenId SMALLINT,
    @TipoPagoDestinoId SMALLINT,
    @Importe DECIMAL(16,2),
    @Glosa VARCHAR(MAX),
    @UsuarioRegId INT
AS
BEGIN
    -- SET NOCOUNT ON impide que se devuelvan mensajes de número de filas afectadas
    SET NOCOUNT ON;

    -- 1. VALIDACIONES PREVIAS
    IF @TipoPagoOrigenId = @TipoPagoDestinoId
    BEGIN
        RAISERROR('El banco de origen y el de destino no pueden ser iguales.', 16, 1);
        RETURN;
    END

    IF @Importe <= 0
    BEGIN
        RAISERROR('El importe de la transferencia debe ser mayor a cero.', 16, 1);
        RETURN;
    END

    -- 2. CONTROL DE TRANSACCIÓN Y ERRORES
    BEGIN TRY
        BEGIN TRANSACTION;

        -- Concurrencia: serializa los movimientos de la bóveda y valida el saldo del medio de origen bajo candado
        -- (antes la validación era previa y sin candado: dos transferencias simultáneas podían sobregirar el medio).
        DECLARE @SiBoveda DECIMAL(16,2);
        SELECT @SiBoveda = SaldoInicial FROM CREDITO.Boveda WITH (UPDLOCK, HOLDLOCK) WHERE BovedaId = @BovedaId;
        IF @SiBoveda IS NULL
            RAISERROR(N'No existe la bóveda indicada.', 16, 1);

        DECLARE @SiMedio DECIMAL(16,2) = ISNULL((
            SELECT SaldoInicial FROM CREDITO.BovedaCuenta
            WHERE BovedaId = @BovedaId AND TipoPagoId = @TipoPagoOrigenId), 0);
        IF NOT EXISTS (SELECT 1 FROM CREDITO.BovedaCuenta WHERE BovedaId = @BovedaId) AND @TipoPagoOrigenId = 1
            SET @SiMedio = ISNULL(@SiBoveda, 0);
        DECLARE @NetoMedio DECIMAL(16,2) = ISNULL((
            SELECT SUM(IIF(IndEntrada = 1, Importe, -Importe))
            FROM CREDITO.BovedaMov
            WHERE BovedaId = @BovedaId AND Estado = 1 AND TipoPagoId = @TipoPagoOrigenId), 0);
        IF (@SiMedio + @NetoMedio) < @Importe
            RAISERROR(N'Saldo insuficiente en el medio de origen.', 16, 1);

        DECLARE @FechaActual DATETIME = GETDATE();
        DECLARE @CodOperacion CHAR(3) = 'TRF'; -- Código para Transferencias

        -- 3. INSERTAR MOVIMIENTO DE SALIDA (Banco Origen)
        INSERT INTO CREDITO.BovedaMov (
            BovedaId, 
            CodOperacion, 
            Glosa, 
            Importe, 
            IndEntrada, 
            Estado, 
            CajaDiarioId, 
            UsuarioRegId, 
            FechaReg, 
            TipoPagoId
        )
        VALUES (
            @BovedaId,
            @CodOperacion,
            UPPER('Trf. Salida: ' + ISNULL(@Glosa, '')),
            @Importe,
            0, -- 0 = False (Salida de dinero)
            1, -- 1 = True (Activo)
            NULL, -- No afecta a una caja diaria de un asesor
            @UsuarioRegId,
            @FechaActual,
            @TipoPagoOrigenId
        );

        -- 4. INSERTAR MOVIMIENTO DE ENTRADA (Banco Destino)
        INSERT INTO CREDITO.BovedaMov (
            BovedaId, 
            CodOperacion, 
            Glosa, 
            Importe, 
            IndEntrada, 
            Estado, 
            CajaDiarioId, 
            UsuarioRegId, 
            FechaReg, 
            TipoPagoId
        )
        VALUES (
            @BovedaId,
            @CodOperacion,
            UPPER('Trf. Ingreso: ' + ISNULL(@Glosa, '')),
            @Importe,
            1, -- 1 = True (Entrada de dinero)
            1, -- 1 = True (Activo)
            NULL, 
            @UsuarioRegId,
            @FechaActual,
            @TipoPagoDestinoId
        );

        -- Si todo salió bien, confirmamos los cambios en la BD
        COMMIT TRANSACTION;
        
        -- Retornamos un estado de éxito
        SELECT 1 AS Resultado, 'Transferencia realizada con éxito.' AS Mensaje;

    END TRY
    BEGIN CATCH
        -- Si algo falló en cualquiera de los dos inserts, revertimos todo
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        -- Retornamos el error detallado
        DECLARE @ErrorMsg VARCHAR(MAX) = ERROR_MESSAGE();
        SELECT 0 AS Resultado, 'Error: ' + @ErrorMsg AS Mensaje;
    END CATCH
END;
GO
