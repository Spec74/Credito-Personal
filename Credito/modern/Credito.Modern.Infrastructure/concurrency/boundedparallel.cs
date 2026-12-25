namespace Credito.Modern.Infrastructure.Concurrency;

/// <summary>
/// Paralelismo acotado para consultas a la base: ejecuta como máximo <c>maxDegree</c> tareas a la vez,
/// conserva el orden de entrada y propaga la cancelación. Evita agotar el pool de conexiones cuando
/// una solicitud dispara N consultas y muchas solicitudes llegan juntas.
/// </summary>
public static class BoundedParallel
{
    public static async Task<IReadOnlyList<TResult>> SelectAsync<TItem, TResult>(
        IEnumerable<TItem> items,
        int maxDegree,
        Func<TItem, CancellationToken, Task<TResult>> work,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(items);
        ArgumentNullException.ThrowIfNull(work);
        ArgumentOutOfRangeException.ThrowIfLessThan(maxDegree, 1);

        using var gate = new SemaphoreSlim(maxDegree);

        async Task<TResult> RunAsync(TItem item)
        {
            await gate.WaitAsync(cancellationToken).ConfigureAwait(false);
            try
            {
                return await work(item, cancellationToken).ConfigureAwait(false);
            }
            finally
            {
                gate.Release();
            }
        }

        var tasks = items.Select(RunAsync).ToList();
        return await Task.WhenAll(tasks).ConfigureAwait(false);
    }
}
