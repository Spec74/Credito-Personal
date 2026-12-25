
CREATE   PROCEDURE [CREDITO].[usp_RegistrarTransferenciaBancos]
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
