
CREATE   PROC [CREDITO].[usp_CerrarCajasDiarios]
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
