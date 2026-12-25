namespace Credito.Modern.Api.Hosting;

/// <summary>Límites por IP: login, refresh, portal/mapa y tope global de la API (sección <c>RateLimiting</c>).</summary>
public sealed class RateLimitOptions
{
    public const string SectionName = "RateLimiting";

    /// <summary>Si es <c>true</c>, no se aplica rate limiting (útil en tests de integración).</summary>
    public bool Disabled { get; set; }

    public int LoginPermitLimit { get; set; } = 15;

    public int LoginWindowSeconds { get; set; } = 60;

    /// <summary>Ventana para <c>POST /api/v1/auth/refresh</c> (independiente del login).</summary>
    public int RefreshPermitLimit { get; set; } = 60;

    public int RefreshWindowSeconds { get; set; } = 60;

    /// <summary>
    /// Tope global por IP y minuto para toda la API (defensa ante abuso/DoS). Generoso a propósito:
    /// una oficina completa comparte IP (NAT) y cada pantalla dispara varias consultas. 0 = sin tope global.
    /// </summary>
    public int ApiPermitLimitPerMinute { get; set; } = 1800;
}
