using Credito.Modern.Infrastructure.Concurrency;

namespace Credito.Modern.Tests;

public sealed class BoundedParallelTests
{
    [Fact]
    public async Task Respeta_el_maximo_simultaneo_y_conserva_el_orden()
    {
        var activos = 0;
        var maxVisto = 0;

        var res = await BoundedParallel.SelectAsync(
            Enumerable.Range(1, 20),
            maxDegree: 3,
            async (n, _) =>
            {
                var ahora = Interlocked.Increment(ref activos);
                int previo;
                while (ahora > (previo = Volatile.Read(ref maxVisto)))
                {
                    Interlocked.CompareExchange(ref maxVisto, ahora, previo);
                }

                await Task.Delay(10);
                Interlocked.Decrement(ref activos);
                return n * 2;
            });

        Assert.True(maxVisto <= 3, $"máximo simultáneo observado: {maxVisto}");
        Assert.Equal(Enumerable.Range(1, 20).Select(n => n * 2), res);
    }

    [Fact]
    public async Task Cancelacion_se_propaga()
    {
        using var cts = new CancellationTokenSource();
        cts.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() =>
            BoundedParallel.SelectAsync([1, 2], 1, (n, _) => Task.FromResult(n), cts.Token));
    }

    [Fact]
    public async Task Grado_invalido_es_rechazado()
    {
        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(() =>
            BoundedParallel.SelectAsync([1], 0, (n, _) => Task.FromResult(n)));
    }
}
