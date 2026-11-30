using System.Data;
using Credito.Modern.Application.CreditoPlanes;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.CreditoPlanes;

public sealed class CuentaPorCobrarPagoWriteService(IOptions<SqlDatabaseOptions> options)
    : ICuentaPorCobrarPagoWriteService
{
    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<PagoCajaResultResponse> PagarAsync(
        int ordenVentaId,
        int cuentaxCobrarId,
        int cajaDiarioId,
        int usuarioId,
        int tipoPagoId = 1,
        string? fechaPagoTransferencia = null,
        CancellationToken cancellationToken = default)
    {
        if (cajaDiarioId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(cajaDiarioId), "cajaDiarioId debe ser >= 1.");
        }

        if (usuarioId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(usuarioId), "usuarioId debe ser >= 1.");
        }

        if (cuentaxCobrarId < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(cuentaxCobrarId), "cuentaxCobrarId debe ser >= 0.");
        }

        if (cuentaxCobrarId == 0 && ordenVentaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(ordenVentaId), "ordenVentaId debe ser >= 1 cuando cuentaxCobrarId es 0.");
        }

        if (tipoPagoId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(tipoPagoId), "tipoPagoId debe ser >= 1.");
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
            var command = new CommandDefinition(
                "CREDITO.usp_PagarCuentaxCobrar",
                new
                {
                    OrdenVentaId = ordenVentaId,
                    CuentaxCobrarId = cuentaxCobrarId,
                    CajaDiarioId = cajaDiarioId,
                    UsuarioId = usuarioId,
                },
                transaction: transaction,
                commandType: CommandType.StoredProcedure,
                cancellationToken: cancellationToken);
            var resultId = await connection.QueryFirstOrDefaultAsync<int?>(command).ConfigureAwait(false);

            // SP legado no tipa medio (DEFAULT 1). Tipamos + extensión digital en C# (paridad cobro cuotas).
            if (resultId is > 0 && tipoPagoId != 1)
            {
                await connection.ExecuteAsync(
                    new CommandDefinition(
                        """
                        UPDATE CREDITO.MovimientoCaja
                        SET TipoPagoId = @TipoPagoId
                        WHERE MovimientoCajaId = @MovimientoCajaId;
                        """,
                        new { MovimientoCajaId = resultId.Value, TipoPagoId = tipoPagoId },
                        transaction: transaction,
                        cancellationToken: cancellationToken)).ConfigureAwait(false);
            }

            if (TipoPagoRules.IsDigital(tipoPagoId) && resultId is > 0)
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
                            MovimientoCajaId = resultId.Value,
                            FechaTransferencia = stamp,
                        },
                        transaction: transaction,
                        cancellationToken: cancellationToken)).ConfigureAwait(false);
            }

            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
            return new PagoCajaResultResponse(resultId);
        }
        catch
        {
            await transaction.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }
}
