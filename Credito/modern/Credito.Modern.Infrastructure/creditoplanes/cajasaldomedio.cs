using Dapper;
using Microsoft.Data.SqlClient;

namespace Credito.Modern.Infrastructure.CreditoPlanes;

/// <summary>
/// Única definición del disponible de un medio de pago en una caja diaria:
/// movimientos activos del medio (entradas − salidas) más el <c>SaldoInicial</c> solo si el medio es efectivo
/// (la dotación inicial de una caja siempre es efectivo).
/// Toda salida de caja (egreso, desembolso, traslado) debe validarse contra este valor y no contra el
/// <c>SaldoFinal</c> total: si no, cobros digitales del día permiten pagar en efectivo dinero que no hay en el cajón.
/// </summary>
internal static class CajaSaldoMedio
{
    public const short Efectivo = 1;

    /// <summary>
    /// Con transacción toma el candado de la caja (UPDLOCK, HOLDLOCK) hasta el fin de la transacción, de modo que la
    /// validación y la salida posterior no se crucen con otra salida simultánea. Sin transacción es una lectura
    /// informativa (pre-chequeo de pantalla) y no bloquea. Devuelve <c>null</c> si la caja no existe.
    /// </summary>
    public static Task<decimal?> ObtenerAsync(
        SqlConnection connection,
        int cajaDiarioId,
        short tipoPagoId,
        SqlTransaction? transaction,
        CancellationToken cancellationToken)
    {
        var candado = transaction is null ? string.Empty : " WITH (UPDLOCK, HOLDLOCK)";
        var sql = $"""
            SELECT
                IIF(@TipoPagoId = 1, cd.SaldoInicial, CAST(0 AS decimal(16, 2)))
                + ISNULL(SUM(CASE
                    WHEN mc.IndEntrada = CAST(1 AS bit) THEN mc.ImportePago
                    ELSE -mc.ImportePago END), 0)
            FROM CREDITO.CajaDiario AS cd{candado}
            LEFT JOIN CREDITO.MovimientoCaja AS mc{candado}
                ON mc.CajaDiarioId = cd.CajaDiarioId
               AND mc.Estado = CAST(1 AS bit)
               AND mc.TipoPagoId = @TipoPagoId
            WHERE cd.CajaDiarioId = @CajaDiarioId
            GROUP BY cd.CajaDiarioId, cd.SaldoInicial;
            """;
        return connection.ExecuteScalarAsync<decimal?>(
            new CommandDefinition(
                sql,
                new { CajaDiarioId = cajaDiarioId, TipoPagoId = tipoPagoId },
                transaction: transaction,
                cancellationToken: cancellationToken));
    }
}
