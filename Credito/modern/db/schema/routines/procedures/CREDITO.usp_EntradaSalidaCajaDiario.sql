
CREATE   PROC [CREDITO].[usp_EntradaSalidaCajaDiario]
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
