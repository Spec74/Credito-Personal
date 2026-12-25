using System.Data;
using Credito.Modern.Application.CreditoPlanes;
using Credito.Modern.Infrastructure.Maestro;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.CreditoPlanes;

public sealed class BovedaMovWriteService(IOptions<SqlDatabaseOptions> options) : IBovedaMovWriteService
{
    private readonly string _connectionString = options.Value.ConnectionString;

    public Task<BovedaMovOperacionResponse?> IngresoEgresoAsync(
        int oficinaId,
        decimal importe,
        string descripcion,
        int tipoOperacionId,
        short tipoPagoId,
        int usuarioRegId,
        DateTime fechaOperacion,
        string? fechaPagoTransferencia = null,
        CancellationToken cancellationToken = default)
    {
        if (oficinaId < 1 || tipoOperacionId < 1 || usuarioRegId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId), "Parámetros inválidos.");
        }

        if (importe <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(importe), "importe debe ser > 0.");
        }

        if (string.IsNullOrWhiteSpace(descripcion))
        {
            throw new ArgumentOutOfRangeException(nameof(descripcion), "descripcion es obligatoria.");
        }

        var fechaErr = TipoPagoRules.RequireDigitalFecha(tipoPagoId, fechaPagoTransferencia);
        if (fechaErr is not null)
        {
            throw new ArgumentOutOfRangeException(nameof(fechaPagoTransferencia), fechaErr);
        }

        var glosa = descripcion.Trim();
        if (TipoPagoRules.IsDigital(tipoPagoId)
            && !string.IsNullOrWhiteSpace(fechaPagoTransferencia))
        {
            // BovedaMov no tiene columna FechaTransferencia: queda en glosa para auditoría/ticket.
            var stamp = fechaPagoTransferencia.Trim();
            if (!glosa.Contains("F.VOUCHER", StringComparison.OrdinalIgnoreCase))
            {
                glosa = $"{glosa} | F.VOUCHER {stamp}";
            }
        }

        return ExecuteIngresoEgresoAsync(
            oficinaId,
            importe,
            glosa,
            tipoOperacionId,
            tipoPagoId,
            usuarioRegId,
            fechaOperacion,
            cancellationToken);
    }

    public async Task<(string? Error, BovedaMovOperacionResponse? Result)> TransferirACajaAsync(
        int oficinaId,
        int cajaId,
        decimal importe,
        string descripcion,
        int usuarioRegId,
        DateTime fechaOperacion,
        short tipoPagoOrigenId = 1,
        short tipoPagoDestinoId = 1,
        CancellationToken cancellationToken = default)
    {
        if (oficinaId < 1 || cajaId < 1 || usuarioRegId < 1)
        {
            return ("Parámetros de oficina/caja inválidos.", null);
        }

        importe = decimal.Round(importe, 2, MidpointRounding.AwayFromZero);
        if (importe <= 0)
        {
            return ("El importe debe ser mayor a cero.", null);
        }

        if (string.IsNullOrWhiteSpace(descripcion))
        {
            return ("La descripción es obligatoria.", null);
        }

        if (tipoPagoOrigenId < 1 || tipoPagoDestinoId < 1)
        {
            return ("Debe indicar el medio de origen y destino.", null);
        }

        EnsureConnection();
        await using (var preConn = new SqlConnection(_connectionString))
        {
            await preConn.OpenAsync(cancellationToken).ConfigureAwait(false);
            var origenErr = await TipoPagoOficinaSql
                .RequireMedioActivoEnOficinaAsync(preConn, oficinaId, tipoPagoOrigenId, cancellationToken)
                .ConfigureAwait(false);
            if (origenErr is not null)
            {
                return (origenErr, null);
            }

            var destinoErr = await TipoPagoOficinaSql
                .RequireMedioActivoEnOficinaAsync(preConn, oficinaId, tipoPagoDestinoId, cancellationToken)
                .ConfigureAwait(false);
            if (destinoErr is not null)
            {
                return (destinoErr, null);
            }
        }

        // Sin conversión silenciosa: el medio que sale de bóveda es el que entra en caja.
        if (tipoPagoDestinoId != tipoPagoOrigenId)
        {
            tipoPagoDestinoId = tipoPagoOrigenId;
        }

        EnsureConnection();
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var bovedaId = await GetBovedaFuenteFondeoCajasAsync(connection, null, oficinaId, cancellationToken)
            .ConfigureAwait(false);
        if (bovedaId is null)
        {
            return ("La bóveda de la oficina no está abierta.", null);
        }

        var disponible = await GetSaldoMedioDisponibleAsync(
                connection,
                transaction: null,
                bovedaId.Value,
                tipoPagoOrigenId,
                cancellationToken)
            .ConfigureAwait(false);
        if (importe > disponible)
        {
            return (
                $"Saldo insuficiente en el medio de origen. Disponible S/ {disponible:N2}; solicitado S/ {importe:N2}. "
                + "Si necesita otro medio, use «Entre medios» y luego transfiera.",
                null);
        }

        var (personaError, personaId) = await UsuarioPersonaIntegrity
            .RequirePersonaIdUsuarioAsync(connection, transaction: null, usuarioRegId, cancellationToken)
            .ConfigureAwait(false);
        if (personaError is not null)
        {
            return (personaError, null);
        }

        try
        {
            var result = await ExecuteTransferirACajaAsync(
                    oficinaId,
                    cajaId,
                    importe,
                    descripcion,
                    usuarioRegId,
                    personaId,
                    fechaOperacion,
                    tipoPagoOrigenId,
                    tipoPagoDestinoId,
                    cancellationToken)
                .ConfigureAwait(false);

            if (result is null)
            {
                return (
                    "No hay caja diaria abierta para esa caja en esta oficina, o la bóveda dejó de estar disponible.",
                    null);
            }

            return (null, result);
        }
        catch (InvalidOperationException ex)
        {
            return (ex.Message, null);
        }
        catch (SqlException ex)
        {
            return (MensajeSqlAmigable(ex), null);
        }
    }

    public async Task<(string? Error, BovedaMovOperacionResponse? Result)> TransferirAAnalistaAsync(
        int oficinaId,
        int usuarioAnalistaId,
        short tipoPagoOrigenId,
        decimal importe,
        string descripcion,
        int usuarioRegId,
        DateTime fechaOperacion,
        CancellationToken cancellationToken = default)
    {
        if (oficinaId < 1 || usuarioAnalistaId < 1 || usuarioRegId < 1)
        {
            return ("Parámetros de oficina/analista inválidos.", null);
        }

        importe = decimal.Round(importe, 2, MidpointRounding.AwayFromZero);
        if (importe <= 0)
        {
            return ("El importe debe ser mayor a cero.", null);
        }

        if (tipoPagoOrigenId < 1)
        {
            return ("Debe seleccionar el medio/banco de origen.", null);
        }

        if (string.IsNullOrWhiteSpace(descripcion))
        {
            return ("La descripción es obligatoria.", null);
        }

        EnsureConnection();
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var bovedaId = await GetBovedaFuenteFondeoCajasAsync(connection, null, oficinaId, cancellationToken)
            .ConfigureAwait(false);
        if (bovedaId is null)
        {
            return ("La bóveda de la oficina no está abierta.", null);
        }

        var saldoDisponible = await GetSaldoMedioDisponibleAsync(
                connection,
                transaction: null,
                bovedaId.Value,
                tipoPagoOrigenId,
                cancellationToken)
            .ConfigureAwait(false);

        if (importe > saldoDisponible)
        {
            return (
                $"Saldo insuficiente en el medio de origen. Disponible S/ {saldoDisponible:N2}; solicitado S/ {importe:N2}.",
                null);
        }

        var caja = await connection.QueryFirstOrDefaultAsync<CajaAnalistaRow>(
            new CommandDefinition(
                """
                SELECT TOP (1) cd.CajaId, cd.CajaDiarioId
                FROM CREDITO.CajaDiario AS cd
                INNER JOIN CREDITO.Caja AS c ON c.CajaId = cd.CajaId
                WHERE cd.UsuarioAsignadoId = @UsuarioAnalistaId
                  AND cd.IndCierre = CAST(0 AS bit)
                  AND c.OficinaId = @OficinaId
                ORDER BY cd.CajaDiarioId DESC;
                """,
                new { UsuarioAnalistaId = usuarioAnalistaId, OficinaId = oficinaId },
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (caja is null)
        {
            return ("El analista/agente seleccionado no tiene una caja abierta el día de hoy.", null);
        }

        var (personaError, personaId) = await UsuarioPersonaIntegrity
            .RequirePersonaIdUsuarioAsync(connection, transaction: null, usuarioRegId, cancellationToken)
            .ConfigureAwait(false);
        if (personaError is not null)
        {
            return (personaError, null);
        }

        try
        {
            // Paridad BovedaController.TransferirAAnalista: embudo digital/banco → efectivo en caja.
            var result = await ExecuteTransferirACajaAsync(
                oficinaId,
                caja.CajaId,
                importe,
                descripcion,
                usuarioRegId,
                personaId,
                fechaOperacion,
                tipoPagoOrigenId,
                tipoPagoDestinoId: 1,
                cancellationToken).ConfigureAwait(false);

            if (result is null)
            {
                return ("No se pudo registrar la transferencia en la base de datos.", null);
            }

            return (null, result);
        }
        catch (InvalidOperationException ex)
        {
            return (ex.Message, null);
        }
        catch (SqlException ex)
        {
            return (MensajeSqlAmigable(ex), null);
        }
    }

    private async Task<BovedaMovOperacionResponse?> ExecuteIngresoEgresoAsync(
        int oficinaId,
        decimal importe,
        string descripcion,
        int tipoOperacionId,
        short tipoPagoId,
        int usuarioRegId,
        DateTime fechaOperacion,
        CancellationToken cancellationToken)
    {
        EnsureConnection();
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var medioErr = await TipoPagoOficinaSql
            .RequireMedioActivoEnOficinaAsync(connection, oficinaId, tipoPagoId, cancellationToken)
            .ConfigureAwait(false);
        if (medioErr is not null)
        {
            throw new InvalidOperationException(medioErr);
        }

        await using var transaction = (SqlTransaction)await connection
            .BeginTransactionAsync(cancellationToken)
            .ConfigureAwait(false);

        try
        {
            var tipoOp = await connection.QueryFirstOrDefaultAsync<TipoOperacionRow>(
                new CommandDefinition(
                    """
                    SELECT TipoOperacionId, Codigo, IndEntrada, IndBoveda
                    FROM MAESTRO.TipoOperacion
                    WHERE TipoOperacionId = @TipoOperacionId;
                    """,
                    new { TipoOperacionId = tipoOperacionId },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            if (tipoOp is null || !tipoOp.IndBoveda)
            {
                await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return null;
            }

            var bovedaId = await GetBovedaAbiertaIdAsync(connection, transaction, oficinaId, cancellationToken)
                .ConfigureAwait(false);
            if (bovedaId is null)
            {
                await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return null;
            }

            importe = decimal.Round(importe, 2, MidpointRounding.AwayFromZero);
            await LockBovedaAsync(connection, transaction, bovedaId.Value, cancellationToken)
                .ConfigureAwait(false);
            await EnsureBovedaCuentaAsync(
                    connection,
                    transaction,
                    bovedaId.Value,
                    tipoPagoId,
                    cancellationToken)
                .ConfigureAwait(false);

            // Egreso: no permitir saldo negativo del medio (al céntimo).
            if (!tipoOp.IndEntrada)
            {
                var disponible = await GetSaldoMedioDisponibleAsync(
                        connection,
                        transaction,
                        bovedaId.Value,
                        tipoPagoId,
                        cancellationToken)
                    .ConfigureAwait(false);
                if (importe > disponible)
                {
                    await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                    throw new InvalidOperationException(
                        $"Saldo insuficiente en el medio. Disponible S/ {disponible:N2}; solicitado S/ {importe:N2}.");
                }
            }

            var movimientoBovedaId = await connection.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.BovedaMov (
                        BovedaId,
                        CodOperacion,
                        TipoPagoId,
                        Glosa,
                        Importe,
                        IndEntrada,
                        Estado,
                        CajaDiarioId,
                        UsuarioRegId,
                        FechaReg)
                    OUTPUT INSERTED.MovimientoBovedaId
                    VALUES (
                        @BovedaId,
                        @CodOperacion,
                        @TipoPagoId,
                        @Glosa,
                        @Importe,
                        @IndEntrada,
                        CAST(1 AS bit),
                        0,
                        @UsuarioRegId,
                        @Fecha);
                    """,
                    new
                    {
                        BovedaId = bovedaId.Value,
                        CodOperacion = tipoOp.Codigo,
                        TipoPagoId = tipoPagoId,
                        Glosa = descripcion.ToUpperInvariant(),
                        Importe = importe,
                        IndEntrada = tipoOp.IndEntrada,
                        UsuarioRegId = usuarioRegId,
                        Fecha = fechaOperacion,
                    },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            await ActualizarSaldosBovedaAsync(connection, transaction, bovedaId.Value, cancellationToken)
                .ConfigureAwait(false);

            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
            return new BovedaMovOperacionResponse(movimientoBovedaId);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }

    private async Task<BovedaMovOperacionResponse?> ExecuteTransferirACajaAsync(
        int oficinaId,
        int cajaId,
        decimal importe,
        string descripcion,
        int usuarioRegId,
        int personaId,
        DateTime fechaOperacion,
        short tipoPagoOrigenId,
        short tipoPagoDestinoId,
        CancellationToken cancellationToken)
    {
        if (personaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(personaId), "personaId del operador es obligatorio.");
        }

        EnsureConnection();
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var transaction = (SqlTransaction)await connection
            .BeginTransactionAsync(cancellationToken)
            .ConfigureAwait(false);

        try
        {
            // Fondeo a caja: temporal si abierta (mismo ciclo que asignar-caja / retorno).
            var bovedaId = await GetBovedaFuenteFondeoCajasAsync(connection, transaction, oficinaId, cancellationToken)
                .ConfigureAwait(false);
            if (bovedaId is null)
            {
                await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return null;
            }

            var cajaDiario = await connection.QueryFirstOrDefaultAsync<CajaDiarioTransferenciaRow>(
                new CommandDefinition(
                    """
                    SELECT cd.CajaDiarioId, c.OficinaId
                    FROM CREDITO.CajaDiario AS cd
                    INNER JOIN CREDITO.Caja AS c ON c.CajaId = cd.CajaId
                    WHERE cd.CajaId = @CajaId
                      AND cd.IndCierre = CAST(0 AS bit);
                    """,
                    new { CajaId = cajaId },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            if (cajaDiario is null || cajaDiario.OficinaId != oficinaId)
            {
                await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return null;
            }

            // Serializa egresos de la misma bóveda y revalida disponible en la misma tran (anti TOCTOU).
            await LockBovedaAsync(connection, transaction, bovedaId.Value, cancellationToken)
                .ConfigureAwait(false);

            var disponible = await GetSaldoMedioDisponibleAsync(
                    connection,
                    transaction,
                    bovedaId.Value,
                    tipoPagoOrigenId,
                    cancellationToken)
                .ConfigureAwait(false);
            if (importe > disponible)
            {
                await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                throw new InvalidOperationException(
                    $"Saldo insuficiente en el medio de origen. Disponible S/ {disponible:N2}; solicitado S/ {importe:N2}.");
            }

            await EnsureBovedaCuentaAsync(
                    connection,
                    transaction,
                    bovedaId.Value,
                    tipoPagoOrigenId,
                    cancellationToken)
                .ConfigureAwait(false);
            if (tipoPagoDestinoId != tipoPagoOrigenId)
            {
                await EnsureBovedaCuentaAsync(
                        connection,
                        transaction,
                        bovedaId.Value,
                        tipoPagoDestinoId,
                        cancellationToken)
                    .ConfigureAwait(false);
            }

            // TRE: PersonaId = persona del operador (UsuarioRegId), paridad MVC BovedaMovBL.
            var glosaBoveda = Truncar("TRANS A CAJA: " + descripcion.Trim().ToUpperInvariant(), 500);
            var movimientoBovedaId = await connection.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.BovedaMov (
                        BovedaId,
                        CodOperacion,
                        TipoPagoId,
                        Glosa,
                        Importe,
                        IndEntrada,
                        Estado,
                        CajaDiarioId,
                        UsuarioRegId,
                        FechaReg)
                    VALUES (
                        @BovedaId,
                        N'TRS',
                        @TipoPagoOrigenId,
                        @Glosa,
                        @Importe,
                        CAST(0 AS bit),
                        CAST(1 AS bit),
                        @CajaDiarioId,
                        @UsuarioRegId,
                        @Fecha);
                    SELECT CAST(SCOPE_IDENTITY() AS int);
                    """,
                    new
                    {
                        BovedaId = bovedaId.Value,
                        TipoPagoOrigenId = tipoPagoOrigenId,
                        Glosa = glosaBoveda,
                        Importe = importe,
                        CajaDiarioId = cajaDiario.CajaDiarioId,
                        UsuarioRegId = usuarioRegId,
                        Fecha = fechaOperacion,
                    },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            var descripcionCaja = Truncar(
                $"[MovBoveda:{movimientoBovedaId}] TRANS DE BOVEDA: {descripcion.Trim().ToUpperInvariant()}",
                500);

            var movCajaParams = new DynamicParameters();
            movCajaParams.Add("CajaDiarioId", cajaDiario.CajaDiarioId);
            movCajaParams.Add("ImportePago", importe);
            UsuarioPersonaIntegrity.AddPersonaIdParam(movCajaParams, "PersonaId", personaId);
            movCajaParams.Add("Descripcion", descripcionCaja);
            movCajaParams.Add("TipoPagoDestinoId", tipoPagoDestinoId);
            movCajaParams.Add("UsuarioRegId", usuarioRegId);
            movCajaParams.Add("FechaReg", fechaOperacion);

            var movimientoCajaId = await connection.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.MovimientoCaja (
                        CajaDiarioId,
                        Operacion,
                        ImportePago,
                        PersonaId,
                        Descripcion,
                        IndEntrada,
                        Estado,
                        TipoPagoId,
                        UsuarioRegId,
                        FechaReg)
                    VALUES (
                        @CajaDiarioId,
                        'TRE',
                        @ImportePago,
                        @PersonaId,
                        @Descripcion,
                        CAST(1 AS bit),
                        CAST(1 AS bit),
                        @TipoPagoDestinoId,
                        @UsuarioRegId,
                        @FechaReg);
                    SELECT CAST(SCOPE_IDENTITY() AS int);
                    """,
                    movCajaParams,
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            await connection.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE cd
                    SET
                        Entradas = ISNULL(agg.Entradas, 0),
                        Salidas = ISNULL(agg.Salidas, 0),
                        SaldoFinal = cd.SaldoInicial + ISNULL(agg.Entradas, 0) - ISNULL(agg.Salidas, 0)
                    FROM CREDITO.CajaDiario AS cd
                    OUTER APPLY (
                        SELECT
                            SUM(CASE WHEN mc.IndEntrada = CAST(1 AS bit) THEN mc.ImportePago ELSE 0 END) AS Entradas,
                            SUM(CASE WHEN mc.IndEntrada = CAST(0 AS bit) THEN mc.ImportePago ELSE 0 END) AS Salidas
                        FROM CREDITO.MovimientoCaja AS mc
                        WHERE mc.CajaDiarioId = cd.CajaDiarioId
                          AND mc.Estado = CAST(1 AS bit)
                    ) AS agg
                    WHERE cd.CajaDiarioId = @CajaDiarioId;
                    """,
                    new { CajaDiarioId = cajaDiario.CajaDiarioId },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            await ActualizarSaldosBovedaAsync(connection, transaction, bovedaId.Value, cancellationToken)
                .ConfigureAwait(false);

            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
            return new BovedaMovOperacionResponse(movimientoBovedaId, movimientoCajaId);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }

    public async Task<(string? Error, BovedaMovOperacionResponse? Result)> TransferirACajaChicaAsync(
        int oficinaId,
        decimal importe,
        string descripcion,
        int usuarioRegId,
        DateTime fechaOperacion,
        CancellationToken cancellationToken = default)
    {
        if (oficinaId < 1 || usuarioRegId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId), "Parámetros inválidos.");
        }

        if (string.IsNullOrWhiteSpace(descripcion))
        {
            throw new ArgumentOutOfRangeException(nameof(descripcion), "descripcion es obligatoria.");
        }

        importe = decimal.Round(importe, 2, MidpointRounding.AwayFromZero);
        if (importe <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(importe), "importe debe ser > 0.");
        }

        EnsureConnection();
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var transaction = (SqlTransaction)await connection
            .BeginTransactionAsync(cancellationToken)
            .ConfigureAwait(false);

        try
        {
            var bovedaId = await GetBovedaFuenteFondeoCajasAsync(connection, transaction, oficinaId, cancellationToken)
                .ConfigureAwait(false);
            if (bovedaId is null)
            {
                await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return ("No existe bóveda abierta para la oficina.", null);
            }

            // Misma resolución por sede que cierre/transferencia chica→bóveda (join Caja.OficinaId).
            var cajaChica = await connection.QueryFirstOrDefaultAsync<CajaChicaAbiertaRow>(
                new CommandDefinition(
                    """
                    SELECT TOP 1 ccd.Id
                    FROM CREDITO.CajaChicaDiario AS ccd
                    INNER JOIN CREDITO.Caja AS c ON c.CajaId = ccd.Id
                    WHERE ccd.IndCierre = CAST(0 AS bit)
                      AND c.OficinaId = @OficinaId
                    ORDER BY ccd.Id;
                    """,
                    new { OficinaId = oficinaId },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            if (cajaChica is null)
            {
                await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return ("NO EXISTE CAJA CHICA ABIERTA", null);
            }

            await LockBovedaAsync(connection, transaction, bovedaId.Value, cancellationToken)
                .ConfigureAwait(false);

            const short tipoPagoEfectivo = 1;
            var disponible = await GetSaldoMedioDisponibleAsync(
                    connection,
                    transaction,
                    bovedaId.Value,
                    tipoPagoEfectivo,
                    cancellationToken)
                .ConfigureAwait(false);
            if (importe > disponible)
            {
                await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return (
                    $"Saldo insuficiente en el medio de origen. Disponible S/ {disponible:N2}; solicitado S/ {importe:N2}.",
                    null);
            }

            var (personaError, personaId) = await UsuarioPersonaIntegrity
                .RequirePersonaIdUsuarioAsync(connection, transaction, usuarioRegId, cancellationToken)
                .ConfigureAwait(false);
            if (personaError is not null)
            {
                await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                return (personaError, null);
            }

            var glosaBoveda = "TRANS A CAJA CHICA: " + descripcion.ToUpperInvariant();
            var movimientoBovedaId = await connection.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.BovedaMov (
                        BovedaId,
                        CodOperacion,
                        TipoPagoId,
                        Glosa,
                        Importe,
                        IndEntrada,
                        Estado,
                        CajaDiarioId,
                        UsuarioRegId,
                        FechaReg)
                    OUTPUT INSERTED.MovimientoBovedaId
                    VALUES (
                        @BovedaId,
                        N'TRS',
                        1,
                        @Glosa,
                        @Importe,
                        CAST(0 AS bit),
                        CAST(1 AS bit),
                        @CajaChicaDiarioId,
                        @UsuarioRegId,
                        @Fecha);
                    """,
                    new
                    {
                        BovedaId = bovedaId.Value,
                        Glosa = glosaBoveda,
                        Importe = importe,
                        CajaChicaDiarioId = cajaChica.Id,
                        UsuarioRegId = usuarioRegId,
                        Fecha = fechaOperacion,
                    },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            var descripcionChica = ("TRANS DE BOVEDA: " + descripcion.ToUpperInvariant());
            if (descripcionChica.Length > 254)
            {
                descripcionChica = descripcionChica[..254];
            }

            await connection.ExecuteAsync(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.MovimientoCajaChica (
                        CajaChicaDiarioId,
                        PersonaId,
                        Operacion,
                        Importe,
                        Descripcion,
                        IndEntrada,
                        Estado,
                        UsuarioRegId,
                        FechaReg,
                        IndRendido,
                        ImporteRendido)
                    VALUES (
                        @CajaChicaDiarioId,
                        @PersonaId,
                        'TRE',
                        @Importe,
                        @Descripcion,
                        CAST(1 AS bit),
                        CAST(1 AS bit),
                        @UsuarioRegId,
                        @FechaReg,
                        CAST(0 AS bit),
                        0);
                    """,
                    new
                    {
                        CajaChicaDiarioId = cajaChica.Id,
                        PersonaId = personaId,
                        Importe = importe,
                        Descripcion = descripcionChica,
                        UsuarioRegId = usuarioRegId,
                        FechaReg = fechaOperacion,
                    },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            await connection.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE ccd
                    SET
                        Entradas = ISNULL(agg.Entradas, 0),
                        Salidas = ISNULL(agg.Salidas, 0),
                        SaldoFinal = ccd.SaldoInicial + ISNULL(agg.Entradas, 0) - ISNULL(agg.Salidas, 0)
                    FROM CREDITO.CajaChicaDiario AS ccd
                    OUTER APPLY (
                        SELECT
                            SUM(CASE WHEN mcc.IndEntrada = CAST(1 AS bit) THEN mcc.Importe ELSE 0 END) AS Entradas,
                            SUM(CASE WHEN mcc.IndEntrada = CAST(0 AS bit) THEN mcc.Importe ELSE 0 END) AS Salidas
                        FROM CREDITO.MovimientoCajaChica AS mcc
                        WHERE mcc.CajaChicaDiarioId = ccd.Id
                          AND mcc.Estado = CAST(1 AS bit)
                    ) AS agg
                    WHERE ccd.Id = @Id;
                    """,
                    new { Id = cajaChica.Id },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);

            await ActualizarSaldosBovedaAsync(connection, transaction, bovedaId.Value, cancellationToken)
                .ConfigureAwait(false);

            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
            return (null, new BovedaMovOperacionResponse(movimientoBovedaId));
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }

    public async Task<TransferirBovedaBancosResponse> TransferirEntreBancosAsync(
        int oficinaId,
        short tipoPagoOrigenId,
        short tipoPagoDestinoId,
        decimal importe,
        string glosa,
        int usuarioRegId,
        CancellationToken cancellationToken = default)
    {
        if (oficinaId < 1 || usuarioRegId < 1 || tipoPagoOrigenId < 1 || tipoPagoDestinoId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId), "Parámetros inválidos.");
        }

        if (tipoPagoOrigenId == tipoPagoDestinoId)
        {
            throw new ArgumentOutOfRangeException(
                nameof(tipoPagoDestinoId),
                "El banco de origen y el de destino no pueden ser iguales.");
        }

        importe = decimal.Round(importe, 2, MidpointRounding.AwayFromZero);
        if (importe <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(importe), "El importe debe ser mayor a cero.");
        }

        if (string.IsNullOrWhiteSpace(glosa))
        {
            throw new ArgumentOutOfRangeException(nameof(glosa), "glosa es obligatoria.");
        }

        if (TipoPagoRules.IsObsoleteSedeVariant(tipoPagoOrigenId)
            || TipoPagoRules.IsObsoleteSedeVariant(tipoPagoDestinoId))
        {
            throw new ArgumentOutOfRangeException(
                nameof(tipoPagoOrigenId),
                "No use variantes de medio por sede (6–8).");
        }

        EnsureConnection();
        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        var bovedaId = await GetBovedaAbiertaIdAsync(connection, transaction: null, oficinaId, cancellationToken)
            .ConfigureAwait(false);
        if (bovedaId is null)
        {
            throw new InvalidOperationException(
                "Operación rechazada: La Bóveda de la oficina no está abierta o la sesión expiró.");
        }

        var disponible = await GetSaldoMedioDisponibleAsync(
                connection,
                transaction: null,
                bovedaId.Value,
                tipoPagoOrigenId,
                cancellationToken)
            .ConfigureAwait(false);
        if (importe > disponible)
        {
            throw new InvalidOperationException(
                $"Saldo insuficiente en el medio de origen. Disponible S/ {disponible:N2}; solicitado S/ {importe:N2}.");
        }

        await EnsureBovedaCuentaAsync(
                connection,
                transaction: null,
                bovedaId.Value,
                tipoPagoOrigenId,
                cancellationToken)
            .ConfigureAwait(false);
        await EnsureBovedaCuentaAsync(
                connection,
                transaction: null,
                bovedaId.Value,
                tipoPagoDestinoId,
                cancellationToken)
            .ConfigureAwait(false);

        SpResultadoRow? row;
        try
        {
            row = await connection.QueryFirstOrDefaultAsync<SpResultadoRow>(
                new CommandDefinition(
                    "CREDITO.usp_RegistrarTransferenciaBancos",
                    new
                    {
                        BovedaId = bovedaId.Value,
                        TipoPagoOrigenId = tipoPagoOrigenId,
                        TipoPagoDestinoId = tipoPagoDestinoId,
                        Importe = importe,
                        Glosa = glosa.Trim(),
                        UsuarioRegId = usuarioRegId,
                    },
                    commandType: CommandType.StoredProcedure,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }
        catch (SqlException ex)
        {
            throw new InvalidOperationException(ex.Message, ex);
        }

        if (row is null)
        {
            throw new InvalidOperationException("El procedimiento de transferencia no devolvió resultado.");
        }

        if (row.Resultado != 1)
        {
            throw new InvalidOperationException(
                string.IsNullOrWhiteSpace(row.Mensaje)
                    ? "No se pudo registrar la transferencia entre bancos."
                    : row.Mensaje);
        }

        await ActualizarSaldosBovedaAsync(connection, transaction: null, bovedaId.Value, cancellationToken)
            .ConfigureAwait(false);

        return new TransferirBovedaBancosResponse(
            true,
            string.IsNullOrWhiteSpace(row.Mensaje)
                ? "Transferencia realizada con éxito."
                : row.Mensaje);
    }

    /// <summary>Principal abierta (I-E, bancos, pantalla bóveda).</summary>
    private static async Task<int?> GetBovedaAbiertaIdAsync(
        SqlConnection connection,
        SqlTransaction? transaction,
        int oficinaId,
        CancellationToken cancellationToken)
    {
        return await connection.ExecuteScalarAsync<int?>(
            new CommandDefinition(
                BovedaOperativaSql.SelectIdPrincipalAbierta,
                new { OficinaId = oficinaId },
                transaction: transaction,
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    /// <summary>Fuente de fondeo a cajas: temporal si abierta, si no principal.</summary>
    private static async Task<int?> GetBovedaFuenteFondeoCajasAsync(
        SqlConnection connection,
        SqlTransaction? transaction,
        int oficinaId,
        CancellationToken cancellationToken)
    {
        var sql = transaction is null
            ? BovedaOperativaSql.SelectIdFuenteFondeoCajasRead
            : BovedaOperativaSql.SelectIdFuenteFondeoCajas;
        return await connection.ExecuteScalarAsync<int?>(
            new CommandDefinition(
                sql,
                new { OficinaId = oficinaId },
                transaction: transaction,
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    /// <summary>
    /// Disponible del medio = SI (BovedaCuenta o cabecera si no hay cuentas y es efectivo)
    /// + neto de BovedaMov. Misma regla que <c>usp_TransferirBoveda</c>.
    /// </summary>
    /// <summary>
    /// Candado de la bóveda hasta el fin de la transacción. Todo débito debe tomarlo ANTES de validar el saldo
    /// del medio: validar y luego insertar sin candado deja pasar dos egresos simultáneos y sobregira la bóveda.
    /// </summary>
    private static Task LockBovedaAsync(
        SqlConnection connection,
        SqlTransaction transaction,
        int bovedaId,
        CancellationToken cancellationToken) =>
        connection.ExecuteAsync(
            new CommandDefinition(
                """
                SELECT BovedaId
                FROM CREDITO.Boveda WITH (UPDLOCK, HOLDLOCK)
                WHERE BovedaId = @BovedaId;
                """,
                new { BovedaId = bovedaId },
                transaction: transaction,
                cancellationToken: cancellationToken));

    private static async Task<decimal> GetSaldoMedioDisponibleAsync(
        SqlConnection connection,
        SqlTransaction? transaction,
        int bovedaId,
        short tipoPagoId,
        CancellationToken cancellationToken)
    {
        return await connection.ExecuteScalarAsync<decimal>(
            new CommandDefinition(
                """
                DECLARE @HayCuentas bit = CASE
                    WHEN EXISTS (SELECT 1 FROM CREDITO.BovedaCuenta WHERE BovedaId = @BovedaId)
                    THEN 1 ELSE 0 END;
                DECLARE @SiMedio decimal(16, 2) = ISNULL((
                    SELECT SaldoInicial
                    FROM CREDITO.BovedaCuenta
                    WHERE BovedaId = @BovedaId AND TipoPagoId = @TipoPagoId), 0);
                IF @HayCuentas = 0 AND @TipoPagoId = 1
                    SET @SiMedio = ISNULL((
                        SELECT SaldoInicial FROM CREDITO.Boveda WHERE BovedaId = @BovedaId), 0);
                DECLARE @Neto decimal(16, 2) = ISNULL((
                    SELECT SUM(IIF(IndEntrada = 1, Importe, -Importe))
                    FROM CREDITO.BovedaMov
                    WHERE BovedaId = @BovedaId
                      AND Estado = 1
                      AND TipoPagoId = @TipoPagoId), 0);
                SELECT CAST(ROUND(@SiMedio + @Neto, 2) AS decimal(16, 2));
                """,
                new { BovedaId = bovedaId, TipoPagoId = tipoPagoId },
                transaction: transaction,
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    private static string Truncar(string value, int max) =>
        value.Length <= max ? value : value[..max];

    private static string MensajeSqlAmigable(SqlException ex)
    {
        var msg = (ex.Message ?? string.Empty).Trim();
        if (msg.Length == 0)
        {
            return "No se pudo completar la transferencia bóveda → caja (error de base de datos).";
        }

        // RAISERROR de negocio / FK / constraint: mostrar tal cual.
        if (msg.Contains("Saldo insuficiente", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("bóveda", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("boveda", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("caja", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("FOREIGN KEY", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("REFERENCE", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("CHECK", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("UNIQUE", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("TRUNCATE", StringComparison.OrdinalIgnoreCase)
            || msg.Contains("String or binary", StringComparison.OrdinalIgnoreCase))
        {
            return msg;
        }

        return $"No se pudo transferir de bóveda a caja. Detalle: {msg}";
    }

    /// <summary>
    /// Garantiza fila en BovedaCuenta. Si es la primera cuenta de la bóveda, migra
    /// <c>Boveda.SaldoInicial</c> a tipo 1 para no “ocultar” el SI histórico al pasar a cuentas.
    /// </summary>
    private static async Task EnsureBovedaCuentaAsync(
        SqlConnection connection,
        SqlTransaction? transaction,
        int bovedaId,
        short tipoPagoId,
        CancellationToken cancellationToken)
    {
        await connection.ExecuteAsync(
            new CommandDefinition(
                """
                IF NOT EXISTS (
                    SELECT 1 FROM CREDITO.BovedaCuenta
                    WHERE BovedaId = @BovedaId AND TipoPagoId = @TipoPagoId)
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM CREDITO.BovedaCuenta WHERE BovedaId = @BovedaId)
                    BEGIN
                        DECLARE @SiCabecera decimal(16, 2) = ISNULL((
                            SELECT SaldoInicial FROM CREDITO.Boveda WHERE BovedaId = @BovedaId), 0);
                        IF @TipoPagoId = 1
                            INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
                            VALUES (@BovedaId, 1, @SiCabecera);
                        ELSE
                        BEGIN
                            INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
                            VALUES (@BovedaId, 1, @SiCabecera);
                            INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
                            VALUES (@BovedaId, @TipoPagoId, CAST(0 AS decimal(16, 2)));
                        END
                    END
                    ELSE
                        INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
                        VALUES (@BovedaId, @TipoPagoId, CAST(0 AS decimal(16, 2)));
                END
                """,
                new { BovedaId = bovedaId, TipoPagoId = tipoPagoId },
                transaction: transaction,
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    private static async Task ActualizarSaldosBovedaAsync(
        SqlConnection connection,
        SqlTransaction? transaction,
        int bovedaId,
        CancellationToken cancellationToken)
    {
        var dynamicParams = new DynamicParameters(new { BovedaId = bovedaId });
        dynamicParams.Add("ReturnValue", dbType: DbType.Int32, direction: ParameterDirection.ReturnValue);
        await connection.ExecuteAsync(
            new CommandDefinition(
                "CREDITO.usp_ActualizarSaldosBoveda",
                dynamicParams,
                transaction: transaction,
                commandType: CommandType.StoredProcedure,
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    private void EnsureConnection()
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }
    }

    private sealed class TipoOperacionRow
    {
        public int TipoOperacionId { get; init; }
        public string Codigo { get; init; } = string.Empty;
        public bool IndEntrada { get; init; }
        public bool IndBoveda { get; init; }
    }

    private sealed class CajaDiarioTransferenciaRow
    {
        public int CajaDiarioId { get; init; }
        public int OficinaId { get; init; }
    }

    private sealed class CajaAnalistaRow
    {
        public int CajaId { get; init; }
        public int CajaDiarioId { get; init; }
    }

    private sealed class CajaChicaAbiertaRow
    {
        public int Id { get; init; }
    }

    private sealed class SpResultadoRow
    {
        public int Resultado { get; init; }
        public string Mensaje { get; init; } = string.Empty;
    }
}
