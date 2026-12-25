/*
  2026-12-25 — Cobro libre: rechaza importes que superan el saldo pendiente del crédito y cobros a una caja ya cerrada.
  Idempotente (CREATE OR ALTER). Mismo cuerpo que el SP vigente más la validación marcada abajo.
  Verificación: python deploy/scripts/test-cuadre-concurrencia.py todos  (no cubre este SP; ver
  docs/AUDITORIA-CUADRE-DINERO.md §5 para la prueba manual de sobrepago).
*/
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROC [CREDITO].[usp_PagarCuotaPagoLibre]
@CajaDiarioId INT ,
@CreditoId INT,
@ImporteRecibido DECIMAL(16,2) = 0,
@UsuarioId INT,
@TipoPagoId INT=1,
@FechaPagoTransferencia VARCHAR(16)=''
AS

	DECLARE @TotalPago DECIMAL(16,2)=0, @IndImporteLibre BIT = 0
	DECLARE @FechaActual DATETIME=dbo.ufnFecha()
	DECLARE @PersonaId INT, @MovimientoCajaId INT
	DECLARE @OficinaCredito INT, @OficinaCaja INT

	-- Multisucursal: el cobro solo puede ir a la caja de la misma oficina del crédito.
	SELECT @OficinaCredito = OficinaId, @PersonaId = PersonaId
	FROM CREDITO.Credito WHERE CreditoId = @CreditoId
	SELECT @OficinaCaja = cj.OficinaId
	FROM CREDITO.CajaDiario cd
	INNER JOIN CREDITO.Caja cj ON cj.CajaId = cd.CajaId
	WHERE cd.CajaDiarioId = @CajaDiarioId

	IF @OficinaCredito IS NULL
	BEGIN
		RAISERROR(N'Crédito no existe.', 16, 1)
		RETURN
	END
	IF @OficinaCaja IS NULL
	BEGIN
		RAISERROR(N'Caja diario no existe.', 16, 1)
		RETURN
	END
	IF @OficinaCredito <> @OficinaCaja
	BEGIN
		RAISERROR(N'El crédito no pertenece a la oficina de la caja (multisucursal).', 16, 1)
		RETURN
	END

	-- Un cobro no puede entrar a una caja ya cerrada: el cierre ya trasladó su saldo a la bóveda y ese dinero
	-- quedaría en la caja sin llegar nunca a la bóveda. El candado también serializa este cobro contra el cierre.
	IF EXISTS (SELECT 1 FROM CREDITO.CajaDiario WITH (UPDLOCK, HOLDLOCK) WHERE CajaDiarioId = @CajaDiarioId AND IndCierre = CAST(1 AS bit))
		RETURN

	DECLARE @tCuotasPendientes TABLE(Id INT IDENTITY(1,1),PlanPagoId INT,Glosa VARCHAR(MAX),FechaVencimiento DATE,Amortizacion DECIMAL(16,2),
									Interes DECIMAL(16,2), GastosAdm DECIMAL(16,2), Cuota DECIMAL(16,2), DiasAtrazo INT,
									ImporteMora DECIMAL(16,2),Descuento DECIMAL(16,2), Cargo DECIMAL(16,2),
									PagoLibre DECIMAL(16,2),PagoCuota DECIMAL(16,2))
	INSERT INTO @tCuotasPendientes
	EXEC CREDITO.usp_CuotasPendientes @CreditoId,@FechaActual

	-- Un cobro no puede superar lo que el crédito aún debe (cuota + mora - descuento + cargo - pago libre previo).
	-- Sin esto la caja recibía el exceso pero ninguna cuota lo absorbía: caja y cartera quedaban descuadradas
	-- (15 créditos / S/ 418,34 en datos de 2026). Sin fila de retorno => la API responde 422 y no se registra nada.
	IF @ImporteRecibido > (SELECT ISNULL(SUM(PagoCuota), 0) FROM @tCuotasPendientes)
		RETURN
	--SELECT * FROM @tCuotasPendientes

	
	DECLARE @MedioPago VARCHAR(80) = (
		SELECT TOP (1) vt.Denominacion
		FROM MAESTRO.ValorTabla AS vt
		WHERE vt.TablaId = 13 AND vt.ItemId = @TipoPagoId
	)

	-- PAGO IMPORTE LIBRE (glosa incluye medio: EFECTIVO / YAPE / PLIN…)
	INSERT INTO CREDITO.MovimientoCaja
			( CajaDiarioId,PersonaId ,Operacion ,ImportePago ,
			  Descripcion ,IndEntrada ,Estado,OrdenVentaId,CreditoId ,UsuarioRegId ,FechaReg,TipoPagoId)
	VALUES  ( @CajaDiarioId,@PersonaId, 'CUO' , @ImporteRecibido , 
			  'CREDITO ' + CAST(@CreditoId AS VARCHAR(20)) + ' PAGO LIBRE ' + CAST(@ImporteRecibido AS VARCHAR(20))
			  + ISNULL(' (' + @MedioPago + ')', '') , 
			  1, 1,NULL,@CreditoId, @UsuarioId , @FechaActual,@TipoPagoId)
	SET @MovimientoCajaId = @@IDENTITY
	
	
	IF @TipoPagoId>1 -- Digital/transferencia: Yape, Interbank, BCP, Banco de la Nación, …
		INSERT INTO	CREDITO.MovimientoCajaExtension
		(	MovimientoCajaId, FechaTransferencia, IndTransferenciaVerificada )
		VALUES	(   @MovimientoCajaId, @FechaPagoTransferencia, 0 )
	
	UPDATE PP
	SET PP.DiasAtrazo= CP.DiasAtrazo ,
		PP.ImporteMora=CP.ImporteMora,
		PP.PagoCuota = CP.PagoCuota + cp.PagoLibre,		
		PP.MovimientoCajaId=@MovimientoCajaId,
		PP.FechaPagoCuota=@FechaActual,
		PP.UsuarioModId=@UsuarioId,
		PP.FechaMod=@FechaActual
	FROM @tCuotasPendientes CP 
	INNER JOIN CREDITO.PlanPago PP ON CP.PlanPagoId = PP.PlanPagoId
	WHERE PP.CreditoId=@CreditoId
	
	
	EXEC CREDITO.usp_RegenerarPlanPago @CreditoId = @CreditoId 
			
	EXEC CREDITO.usp_RecalcularCajaDiario @CajaDiarioId = @CajaDiarioId 
	
	SELECT @MovimientoCajaId
GO
