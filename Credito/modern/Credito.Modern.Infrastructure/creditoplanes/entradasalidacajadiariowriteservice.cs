using System.Data;
using Credito.Modern.Application.CreditoPlanes;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.CreditoPlanes;

public sealed class EntradaSalidaCajaDiarioWriteService(IOptions<SqlDatabaseOptions> options)
    : IEntradaSalidaCajaDiarioWriteService
{
    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<EntradaSalidaCajaDiarioResponse> EjecutarAsync(
        int cajaDiarioId,
        int personaId,
        int tipoOperacionId,
        decimal importe,
        string descripcion,
        int usuarioId,
        int tipoPagoId,
        string? fechaPagoTransferencia = null,
        CancellationToken cancellationToken = default)
    {
        if (cajaDiarioId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(cajaDiarioId), "cajaDiarioId debe ser >= 1.");
        }

        if (personaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(personaId), "personaId debe ser >= 1.");
        }

        if (tipoOperacionId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(tipoOperacionId), "tipoOperacionId debe ser >= 1.");
        }

        if (importe <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(importe), "importe debe ser > 0.");
        }

        if (tipoPagoId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(tipoPagoId), "tipoPagoId debe ser >= 1.");
        }

        if (usuarioId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(usuarioId), "usuarioId debe ser >= 1.");
        }

        var fechaErr = TipoPagoRules.RequireDigitalFecha(tipoPagoId, fechaPagoTransferencia);
        if (fechaErr is not null)
        {
            throw new ArgumentOutOfRangeException(nameof(fechaPagoTransferencia), fechaErr);
        }

        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var transaction = (SqlTransaction)await connection
            .BeginTransactionAsync(cancellationToken)
            .ConfigureAwait(false);

        try
        {
            // Una salida no puede superar lo que hay del MEDIO elegido (efectivo vs digital), bajo el candado de la caja.
            var esEntrada = await connection.ExecuteScalarAsync<bool?>(
                new CommandDefinition(
                    "SELECT IndEntrada FROM MAESTRO.TipoOperacion WHERE TipoOperacionId = @TipoOperacionId;",
                    new { TipoOperacionId = tipoOperacionId },
                    transaction: transaction,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
            if (esEntrada == false)
            {
                var disponible = await CajaSaldoMedio.ObtenerAsync(
                        connection, cajaDiarioId, (short)tipoPagoId, transaction, cancellationToken)
                    .ConfigureAwait(false);
                if (disponible is not null && importe > disponible.Value)
                {
                    await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
                    return new EntradaSalidaCajaDiarioResponse(-2);
                }
            }

            var dynamicParams = new DynamicParameters(new
            {
                CajaDiarioId = cajaDiarioId,
                PersonaId = personaId,
                TipoOperacionId = tipoOperacionId,
                Importe = importe,
                Decripcion = descripcion,
                UsuarioId = usuarioId,
                TipoPagoId = tipoPagoId,
            });
            dynamicParams.Add("ReturnValue", dbType: DbType.Int32, direction: ParameterDirection.ReturnValue);
            var command = new CommandDefinition(
                "CREDITO.usp_EntradaSalidaCajaDiario",
                dynamicParams,
                transaction: transaction,
                commandType: CommandType.StoredProcedure,
                cancellationToken: cancellationToken);
            await connection.ExecuteAsync(command).ConfigureAwait(false);
            var resultCode = dynamicParams.Get<int>("ReturnValue");

            // SP no devuelve MovimientoCajaId: localizamos el último de esta caja/usuario en la misma tran.
            if (resultCode >= 0 && TipoPagoRules.IsDigital(tipoPagoId))
            {
                var movId = await connection.ExecuteScalarAsync<int?>(
                    new CommandDefinition(
                        """
                        SELECT TOP (1) MovimientoCajaId
                        FROM CREDITO.MovimientoCaja WITH (UPDLOCK, HOLDLOCK)
                        WHERE CajaDiarioId = @CajaDiarioId
                          AND UsuarioRegId = @UsuarioId
                          AND Estado = CAST(1 AS bit)
                          AND TipoPagoId = @TipoPagoId
                          AND ImportePago = @Importe
                        ORDER BY MovimientoCajaId DESC;
                        """,
                        new
                        {
                            CajaDiarioId = cajaDiarioId,
                            UsuarioId = usuarioId,
                            TipoPagoId = tipoPagoId,
                            Importe = importe,
                        },
                        transaction: transaction,
                        cancellationToken: cancellationToken)).ConfigureAwait(false);

                if (movId is > 0)
                {
                    var stamp = (fechaPagoTransferencia ?? string.Empty).Trim();
                    await connection.ExecuteAsync(
                        new CommandDefinition(
                            """
                            IF NOT EXISTS (
                                SELECT 1 FROM CREDITO.MovimientoCajaExtension
                                WHERE MovimientoCajaId = @MovimientoCajaId
                            )
                            INSERT INTO CREDITO.MovimientoCajaExtension
                                (MovimientoCajaId, FechaTransferencia, IndTransferenciaVerificada)
                            VALUES (@MovimientoCajaId, @FechaTransferencia, 0);
                            """,
                            new
                            {
                                MovimientoCajaId = movId.Value,
                                FechaTransferencia = stamp,
                            },
                            transaction: transaction,
                            cancellationToken: cancellationToken)).ConfigureAwait(false);
                }
            }

            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
            return new EntradaSalidaCajaDiarioResponse(resultCode);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }
}
