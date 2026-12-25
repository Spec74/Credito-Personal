using System.Net;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Api.Hosting;

internal static class HostSecurityExtensions
{
    internal static WebApplicationBuilder AddCreditoHostSecurity(this WebApplicationBuilder builder)
    {
        builder.Services
            .AddOptions<HostingPipelineOptions>()
            .BindConfiguration(HostingPipelineOptions.SectionName);
        builder.Services.AddOptions<HostingUiOptions>().BindConfiguration(HostingUiOptions.SectionName);
        builder.Services.AddOptions<HostingUiOptions>().BindConfiguration(HostingUiOptions.SectionName);

        builder.Services
            .AddOptions<MenuNavigationOptions>()
            .BindConfiguration(MenuNavigationOptions.SectionName);

        // Enabled=true con KnownProxies vacío = confiar en el proxy de App Service (se limpian Known*).
        // Si se listan IPs, cada una debe ser parseable; no tumbar el arranque por lista vacía.
        builder.Services
            .AddOptions<ForwardedHeadersBindingOptions>()
            .BindConfiguration(ForwardedHeadersBindingOptions.SectionName)
            .Validate(
                o =>
                {
                    if (!o.Enabled || o.KnownProxies is not { Length: > 0 })
                        return true;
                    foreach (var s in o.KnownProxies)
                    {
                        if (string.IsNullOrWhiteSpace(s))
                            continue;
                        if (!IPAddress.TryParse(s.Trim(), out _))
                            return false;
                    }

                    return true;
                },
                "Hosting:ForwardedHeaders: KnownProxies solo admite IPs válidas (o lista vacía detrás de Azure App Service).")
            .ValidateOnStart();

        builder.Services.AddSingleton<IConfigureOptions<ForwardedHeadersOptions>, ConfigureForwardedHeadersOptions>();

        const long maxAdjuntoBytes = 12L * 1024 * 1024;
        builder.Services.Configure<FormOptions>(o =>
        {
            o.MultipartBodyLengthLimit = maxAdjuntoBytes;
            o.ValueLengthLimit = 12 * 1024 * 1024;
            o.MultipartHeadersLengthLimit = 16_384;
        });
        builder.WebHost.ConfigureKestrel(o => o.Limits.MaxRequestBodySize = maxAdjuntoBytes);

        builder.Services
            .AddOptions<BrowserCorsOptions>()
            .BindConfiguration(BrowserCorsOptions.SectionName);

        builder.Services
            .AddOptions<RateLimitOptions>()
            .BindConfiguration(RateLimitOptions.SectionName)
            .Validate(
                o =>
                    o.Disabled
                    || (o.LoginPermitLimit >= 1
                        && o.LoginWindowSeconds >= 1
                        && o.RefreshPermitLimit >= 1
                        && o.RefreshWindowSeconds >= 1),
                "RateLimiting: con Disabled=false, LoginPermitLimit, LoginWindowSeconds, RefreshPermitLimit y RefreshWindowSeconds deben ser >= 1.")
            .ValidateOnStart();

        var corsSnapshot = builder.Configuration.GetSection(BrowserCorsOptions.SectionName).Get<BrowserCorsOptions>() ?? new();
        var corsOrigins = (corsSnapshot.AllowedOrigins ?? [])
            .Select(static o => o?.Trim())
            .Where(static o => !string.IsNullOrEmpty(o))
            .Cast<string>()
            .Distinct(StringComparer.Ordinal)
            .ToArray();
        builder.Services.AddCors(options =>
        {
            options.AddPolicy(
                "browser",
                policy =>
                {
                    if (builder.Environment.IsDevelopment() && corsOrigins.Length == 0)
                    {
                        policy.SetIsOriginAllowed(_ => true);
                    }
                    else if (corsOrigins.Length > 0)
                    {
                        policy.WithOrigins(corsOrigins);
                    }
                    else
                    {
                        policy.SetIsOriginAllowed(_ => false);
                    }

                    policy.AllowAnyHeader().AllowAnyMethod();
                });
        });

        builder.Services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, ct) =>
            {
                context.HttpContext.Response.ContentType = "application/problem+json";
                var detail = RejectionDetail(context.HttpContext.Request.Path);
                await context.HttpContext.Response.WriteAsJsonAsync(
                    new
                    {
                        title = "Demasiadas solicitudes",
                        status = StatusCodes.Status429TooManyRequests,
                        detail,
                    },
                    cancellationToken: ct);
            };

            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
            {
                var opts = context.RequestServices.GetRequiredService<IOptions<RateLimitOptions>>().Value;
                var path = context.Request.Path;
                if (opts.Disabled
                    || opts.ApiPermitLimitPerMinute <= 0
                    || path.StartsWithSegments("/health")
                    || !path.StartsWithSegments("/api"))
                {
                    return RateLimitPartition.GetNoLimiter("global-off");
                }

                return RateLimitPartition.GetFixedWindowLimiter(
                    context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = opts.ApiPermitLimitPerMinute,
                        Window = TimeSpan.FromMinutes(1),
                        QueueLimit = 0,
                        AutoReplenishment = true,
                    });
            });

            options.AddPolicy(
                "auth-login",
                context =>
                {
                    var opts = context.RequestServices.GetRequiredService<IOptions<RateLimitOptions>>().Value;
                    if (opts.Disabled)
                    {
                        return RateLimitPartition.GetNoLimiter("disabled");
                    }

                    var window = TimeSpan.FromSeconds(opts.LoginWindowSeconds);
                    var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                    return RateLimitPartition.GetFixedWindowLimiter(
                        ip,
                        _ => new FixedWindowRateLimiterOptions
                        {
                            AutoReplenishment = true,
                            PermitLimit = opts.LoginPermitLimit,
                            Window = window,
                            QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                            QueueLimit = 0,
                        });
                });

            options.AddPolicy(
                "auth-refresh",
                context =>
                {
                    var opts = context.RequestServices.GetRequiredService<IOptions<RateLimitOptions>>().Value;
                    if (opts.Disabled)
                    {
                        return RateLimitPartition.GetNoLimiter("disabled");
                    }

                    var window = TimeSpan.FromSeconds(opts.RefreshWindowSeconds);
                    var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                    return RateLimitPartition.GetFixedWindowLimiter(
                        "refresh-" + ip,
                        _ => new FixedWindowRateLimiterOptions
                        {
                            AutoReplenishment = true,
                            PermitLimit = opts.RefreshPermitLimit,
                            Window = window,
                            QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                            QueueLimit = 0,
                        });
                });

            // Meta puede reintentar/ráfagas de status; límite generoso por IP (anónimo).
            options.AddPolicy(
                "whatsapp-webhook",
                context =>
                {
                    var opts = context.RequestServices.GetRequiredService<IOptions<RateLimitOptions>>().Value;
                    if (opts.Disabled)
                    {
                        return RateLimitPartition.GetNoLimiter("disabled");
                    }

                    var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                    return RateLimitPartition.GetFixedWindowLimiter(
                        "wa-hook-" + ip,
                        _ => new FixedWindowRateLimiterOptions
                        {
                            AutoReplenishment = true,
                            PermitLimit = 300,
                            Window = TimeSpan.FromMinutes(1),
                            QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                            QueueLimit = 0,
                        });
                });

            // Nominatim ~1 rps global: proteger el proxy por usuario (o IP si anónimo).
            options.AddPolicy(
                "geo-nominatim",
                context =>
                {
                    var opts = context.RequestServices.GetRequiredService<IOptions<RateLimitOptions>>().Value;
                    if (opts.Disabled)
                    {
                        return RateLimitPartition.GetNoLimiter("disabled");
                    }

                    var user = context.User?.Identity?.Name
                        ?? context.User?.FindFirst("sub")?.Value
                        ?? context.Connection.RemoteIpAddress?.ToString()
                        ?? "unknown";
                    return RateLimitPartition.GetFixedWindowLimiter(
                        "geo-" + user,
                        _ => new FixedWindowRateLimiterOptions
                        {
                            AutoReplenishment = true,
                            PermitLimit = 30,
                            Window = TimeSpan.FromMinutes(1),
                            QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                            QueueLimit = 0,
                        });
                });
        });

        return builder;
    }

    /// <summary>Mensaje 429 según la zona de la API que se saturó.</summary>
    private static string RejectionDetail(PathString path) => path switch
    {
        _ when path.StartsWithSegments("/api/v1/auth/refresh") =>
            "Has superado el límite de solicitudes de refresh por IP. Espera unos minutos o contacta al administrador.",
        _ when path.StartsWithSegments("/api/v1/geo") =>
            "Has superado el límite de búsquedas de mapa. Espera unos segundos e inténtalo de nuevo.",
        _ when path.StartsWithSegments("/api/v1/auth") || path.StartsWithSegments("/api/v1/portal-cliente") =>
            "Has superado el límite de intentos de login por IP. Espera unos minutos o contacta al administrador.",
        _ => "Demasiadas solicitudes desde esta red. Espera un minuto e inténtalo de nuevo.",
    };

    internal static void UseCreditoHostSecurity(this WebApplication app)
    {
        var fwd = app.Configuration.GetSection(ForwardedHeadersBindingOptions.SectionName).Get<ForwardedHeadersBindingOptions>() ?? new();
        if (fwd.Enabled)
        {
            app.UseForwardedHeaders();
        }

        var hosting = app.Configuration.GetSection(HostingPipelineOptions.SectionName).Get<HostingPipelineOptions>() ?? new();

        if (!app.Environment.IsDevelopment())
        {
            app.UseHsts();
        }

        if (!hosting.DisableHttpsRedirection)
        {
            app.UseHttpsRedirection();
        }

        app.UseCors("browser");
        app.UseRateLimiter();
    }
}
