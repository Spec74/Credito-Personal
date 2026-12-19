namespace Credito.Modern.Application.PortalClientes;

public static class PortalClienteSituacion
{
    public const string AlDia = "AL_DIA";
    public const string PorVencer = "POR_VENCER";
    public const string Vencido = "VENCIDO";
    public const string Cancelado = "CANCELADO";
    public const string PorDesembolsar = "POR_DESEMBOLSAR";
}

public sealed record PortalClienteLoginRequest(string Dni, string Clave);

/// <summary>Primer ingreso: DNI + código de activación (entregado por la agencia) + PIN que elige el cliente.</summary>
public sealed record PortalClienteActivarRequest(string Dni, string Codigo, string Pin);

public sealed record PortalClientePerfilDto(
    int PersonaId,
    string Dni,
    string NombreCompleto,
    string? Celular,
    bool DebeCambiarClave);

public sealed record PortalClienteLoginResponse(
    string AccessToken,
    DateTimeOffset ExpiresAtUtc,
    PortalClientePerfilDto Cliente);

public sealed record PortalClienteCambiarClaveRequest(
    string ClaveActual,
    string NuevaClave);

public sealed record PortalClienteCambiarClaveResponse(
    string Mensaje,
    bool DebeCambiarClave);

public sealed record PortalProximaCuotaDto(
    int Numero,
    string FechaVencimiento,
    decimal MontoCuota,
    decimal SaldoPorPagar,
    int DiasRestantes,
    int DiasAtraso);

public sealed record PortalCreditoResumenDto(
    int CreditoId,
    string Producto,
    string Modalidad,
    string Oficina,
    string? Analista,
    string EstadoCredito,
    string Situacion,
    decimal MontoCredito,
    int NumeroCuotas,
    int CuotasPagadas,
    int CuotasPendientes,
    int CuotasVencidas,
    decimal TotalPagado,
    decimal SaldoPendiente,
    decimal MoraPendiente,
    string? FechaDesembolso,
    string? FechaPrimerPago,
    string? FechaVencimiento,
    PortalProximaCuotaDto? ProximaCuota);

public sealed record PortalMisCreditosResponse(
    PortalClientePerfilDto Cliente,
    int CreditosActivos,
    int CreditosCancelados,
    decimal SaldoTotalPendiente,
    string GeneradoEn,
    IReadOnlyList<PortalCreditoResumenDto> Creditos);

public sealed record PortalCuotaDto(
    int Numero,
    string FechaVencimiento,
    decimal MontoCuota,
    decimal ImportePagado,
    decimal ImporteMora,
    decimal SaldoPorPagar,
    int DiasAtraso,
    string Estado,
    string? FechaPago);

public sealed record PortalPagoItemDto(
    int? MovimientoCajaId,
    string Fecha,
    string Operacion,
    string Glosa,
    decimal ImportePago,
    decimal? Saldo);

public sealed record PortalCreditoDetalleDto(
    PortalCreditoResumenDto Resumen,
    string? OficinaDireccion,
    string? OficinaTelefono,
    IReadOnlyList<PortalCuotaDto> Cuotas,
    IReadOnlyList<PortalPagoItemDto> Pagos);

// --- Administración interna (back-office) ---

public sealed record PortalAccesoEstadoDto(
    int PersonaId,
    string Dni,
    string NombreCompleto,
    string? Celular,
    bool TieneAcceso,
    bool Activo,
    bool DebeCambiarClave,
    bool Bloqueado,
    string? BloqueadoHasta,
    string? UltimoAcceso,
    string? FechaCambioClave,
    bool PendienteActivacion,
    string? CodigoExpiraEn,
    bool CodigoVencido);

public sealed record PortalAccesoProvisionResponse(
    int PersonaId,
    string Dni,
    string NombreCompleto,
    string? Celular,
    string CodigoActivacion,
    string ExpiraEn,
    string Mensaje);

public sealed record PortalAccesoEstadoUpdateRequest(bool Activo);

// --- Filas internas de consulta ---

public sealed record PortalCreditoBaseRow(
    int CreditoId,
    int PersonaId,
    int OficinaId,
    string Oficina,
    string? OficinaDireccion,
    string? OficinaTelefono,
    string Producto,
    string Modalidad,
    string? Analista,
    string Estado,
    decimal MontoCredito,
    int NumeroCuotas,
    DateTime? FechaDesembolso,
    DateTime? FechaPrimerPago,
    DateTime? FechaVencimiento);

public sealed record PortalClienteAuthResult(
    bool Exito,
    string? Error,
    int StatusCode,
    PortalClientePerfilDto? Cliente);

public interface IPortalClienteAuthService
{
    Task<PortalClienteAuthResult> AutenticarAsync(
        string dni,
        string clave,
        CancellationToken cancellationToken = default);

    /// <summary>Primer ingreso: consume el código de activación (un solo uso) y fija el PIN del cliente.</summary>
    Task<PortalClienteAuthResult> ActivarAsync(
        string dni,
        string codigo,
        string pin,
        CancellationToken cancellationToken = default);

    Task<PortalClientePerfilDto?> ObtenerPerfilAsync(
        int personaId,
        CancellationToken cancellationToken = default);

    Task CambiarClaveAsync(
        int personaId,
        string claveActual,
        string nuevaClave,
        CancellationToken cancellationToken = default);

    Task<PortalAccesoEstadoDto?> ObtenerEstadoAccesoAdminAsync(
        int personaId,
        CancellationToken cancellationToken = default);

    Task<PortalAccesoProvisionResponse> HabilitarOResetearAccesoAsync(
        int personaId,
        int usuarioActorId,
        CancellationToken cancellationToken = default);

    Task<PortalAccesoEstadoDto> CambiarActivoAsync(
        int personaId,
        bool activo,
        int usuarioActorId,
        CancellationToken cancellationToken = default);
}

public interface IPortalClienteReadService
{
    Task<PortalMisCreditosResponse?> ListarMisCreditosAsync(
        int personaId,
        CancellationToken cancellationToken = default);

    Task<PortalCreditoDetalleDto?> ObtenerDetalleCreditoAsync(
        int personaId,
        int creditoId,
        CancellationToken cancellationToken = default);

    Task<bool> PerteneceCreditoAClienteAsync(
        int personaId,
        int creditoId,
        CancellationToken cancellationToken = default);
}
