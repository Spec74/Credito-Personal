using Credito.Modern.Application.Contabilidad;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Credito.Modern.Infrastructure.Contabilidad;

/// <summary>
/// Proceso programado diario en zona horaria America/Lima (UTC-5).
/// Ejecuta de manera idempotente el devengo diario y desglose de pagos a las 23:30
/// (incluyendo el último día calendario de cada mes, aunque sea feriado).
/// </summary>
public sealed class DevengoDiarioBackgroundService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    ILogger<DevengoDiarioBackgroundService> logger) : BackgroundService
{
    private DateOnly _ultimaEjecucionLima = DateOnly.MinValue;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var enabled = configuration.GetValue("Contabilidad:AutoDevengoEnabled", true);
        if (!enabled)
        {
            logger.LogInformation("DevengoDiarioBackgroundService deshabilitado por configuración.");
            return;
        }

        // Esperar un margen inicial para no competir con el arranque de la API
        await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken).ConfigureAwait(false);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var limaNow = DateTime.UtcNow.AddHours(-5);
                var hoyLima = DateOnly.FromDateTime(limaNow);

                // Ejecutar a partir de las 23:30 hora Lima una vez al día (incluso feriados / fin de mes)
                if (limaNow.Hour == 23 && limaNow.Minute >= 30 && _ultimaEjecucionLima != hoyLima)
                {
                    var periodo = $"{limaNow.Year:0000}{limaNow.Month:00}";
                    using var scope = scopeFactory.CreateScope();
                    var service = scope.ServiceProvider.GetRequiredService<IContabilidadService>();
                    var res = await service.EjecutarProcesoPeriodoAsync(periodo, null, 0, stoppingToken).ConfigureAwait(false);
                    _ultimaEjecucionLima = hoyLima;
                    logger.LogInformation("Devengo diario automático ({Periodo}): {Mensaje}", periodo, res.Mensaje);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Error en ejecución automática de DevengoDiarioBackgroundService (se reintentará).");
            }

            await Task.Delay(TimeSpan.FromMinutes(10), stoppingToken).ConfigureAwait(false);
        }
    }
}
