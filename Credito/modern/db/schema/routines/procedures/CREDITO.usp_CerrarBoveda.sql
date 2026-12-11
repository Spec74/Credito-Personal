
    /* â”€â”€ 4) USP: cierre principal (arrastra marcas activas, incl. Plin) â”€â”€â”€â”€â”€â”€â”€â”€ */
    CREATE   PROC [CREDITO].[usp_CerrarBoveda]
        @OficinaId INT,
        @UsuarioRegId INT
    AS
    BEGIN
        SET NOCOUNT ON;

        DECLARE @Principales INT = (
            SELECT COUNT(1)
            FROM CREDITO.Boveda
            WHERE OficinaId = @OficinaId AND IndTemporal = 0 AND IndCierre = 0
        );

        IF @Principales = 0
        BEGIN
            RAISERROR(N'No hay bÃ³veda principal abierta en la oficina.', 16, 1);
            RETURN;
        END

        IF @Principales > 1
        BEGIN
            RAISERROR(N'Hay mÃ¡s de una bÃ³veda principal abierta en la oficina. Corrija antes de cerrar.', 16, 1);
            RETURN;
        END

        IF EXISTS (
            SELECT 1
            FROM CREDITO.CajaDiario AS cd
            INNER JOIN CREDITO.Caja AS c ON c.CajaId = cd.CajaId
            WHERE cd.IndCierre = 0 AND c.OficinaId = @OficinaId
        )
        BEGIN
            RAISERROR(N'EXISTEN CAJAS ABIERTAS.', 16, 1);
            RETURN;
        END

        IF EXISTS (
            SELECT 1
            FROM CREDITO.CajaDiario AS cd
            INNER JOIN CREDITO.Caja AS c ON c.CajaId = cd.CajaId
            WHERE cd.IndCierre = 1 AND cd.TransBoveda = 0 AND c.OficinaId = @OficinaId
        )
        BEGIN
            RAISERROR(N'EXISTEN CAJAS CERRADAS NO ENVIADAS A BOVEDA. REVISE FORMULARIO SALDOS CAJA.', 16, 1);
            RETURN;
        END

        DECLARE @BovedaId INT = (
            SELECT BovedaId
            FROM CREDITO.Boveda
            WHERE OficinaId = @OficinaId AND IndTemporal = 0 AND IndCierre = 0
        );
        DECLARE @BovedaNuevoId INT;

        EXEC CREDITO.usp_ActualizarSaldosBoveda @BovedaId = @BovedaId;

        DECLARE @SaldoFinal DECIMAL(15, 2) = (
            SELECT SaldoFinal FROM CREDITO.Boveda WHERE BovedaId = @BovedaId
        );

        UPDATE CREDITO.Boveda
        SET IndCierre = 1, FechaFinOperacion = dbo.ufnFecha()
        WHERE BovedaId = @BovedaId;

        INSERT INTO CREDITO.Boveda (
            OficinaId, SaldoInicial, Entradas, Salidas, SaldoFinal,
            FechaIniOperacion, FechaFinOperacion, IndCierre, IndTemporal
        )
        VALUES (
            @OficinaId, @SaldoFinal, 0, 0, @SaldoFinal,
            dbo.ufnFecha(), NULL, 0, 0
        );

        SET @BovedaNuevoId = SCOPE_IDENTITY();

        ;WITH CUENTAS AS (
            SELECT
                MC.BovedaId,
                MC.TipoPagoId,
                SUM(IIF(MC.IndEntrada = 1, MC.Importe, -MC.Importe)) AS Importe
            FROM CREDITO.BovedaMov AS MC
            WHERE MC.BovedaId = @BovedaId
            AND MC.Estado = 1
            GROUP BY MC.BovedaId, MC.TipoPagoId
        )
        INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
        SELECT
            @BovedaNuevoId,
            vt.ItemId,
            ISNULL(BC.SaldoInicial, 0) + ISNULL(c.Importe, 0)
        FROM MAESTRO.ValorTabla AS vt
        LEFT JOIN CUENTAS AS c ON vt.ItemId = c.TipoPagoId
        LEFT JOIN CREDITO.BovedaCuenta AS BC
            ON BC.BovedaId = @BovedaId AND BC.TipoPagoId = vt.ItemId
        WHERE vt.TablaId = 13
        AND vt.ItemId > 0
        AND vt.ItemId NOT BETWEEN 6 AND 8
        AND ISNULL(vt.DesCorta, N'') <> N'OBSOLETO';

        DELETE FROM CREDITO.BovedaCuenta
        WHERE BovedaId = @BovedaNuevoId AND SaldoInicial = 0;
    END
