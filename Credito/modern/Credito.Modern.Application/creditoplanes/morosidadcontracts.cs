namespace Credito.Modern.Application.CreditoPlanes;

/// <summary>
/// ACL Morosos empresa: rol ADMINISTRADOR + override opcional por UsuarioId (transición legacy).
/// </summary>
public sealed class MorosidadOptions
{
    public const string SectionName = "Morosidad";

    /// <summary>Extra / transición: usuarios concretos con consulta aunque no sean admin.</summary>
    public int[] UsuarioConsultaIds { get; set; } = [];

    /// <summary>
    /// Si true (default), ADMIN/ADMINISTRADOR consultan por rol.
    /// </summary>
    public bool PermitirAdministradores { get; set; } = true;
}

public sealed class MorosidadEmpresaItemDto
{
    public int PersonaId { get; set; }
    /// <summary>Cuando CreditosMora = 1, id del crédito en mora para abrir consulta directo.</summary>
    public int? CreditoId { get; set; }
    public string NombreCompleto { get; set; } = string.Empty;
    public string NumeroDocumento { get; set; } = string.Empty;
    public string Celular { get; set; } = string.Empty;
    public int? OficinaId { get; set; }
    public string Oficina { get; set; } = string.Empty;
    public int? GestorId { get; set; }
    public string GestorUsuario { get; set; } = string.Empty;
    public string GestorNombre { get; set; } = string.Empty;
    public int CreditosMora { get; set; }
    public decimal SaldoMora { get; set; }
    public DateTime? PrimeraCuotaVencida { get; set; }
    public DateTime? FechaUltimoPago { get; set; }
    public int DiasAtraso { get; set; }
    public string CodigoClasificacion { get; set; } = string.Empty;
    public string Clasificacion { get; set; } = string.Empty;
    public DateTime FechaCorte { get; set; }
}

public sealed record MorosidadResumenDto(
    int Clientes,
    int Creditos,
    decimal Saldo,
    int NuncaPagaron,
    int DejaronPagar,
    int PaganConAtraso);

public sealed record MorosidadEmpresaResponse(
    bool Success,
    string FechaCorte,
    MorosidadResumenDto Resumen,
    IReadOnlyList<MorosidadEmpresaItemDto> Filas,
    bool EsCentral = false,
    int OficinaId = 0,
    string? Oficina = null);

public sealed record MorosidadPermisosResponse(bool PuedeConsultar);

public interface IMorosidadAccessService
{
    bool PuedeConsultar(int usuarioId, IEnumerable<string> roles);
}

public interface IMorosidadReadService
{
    Task<IReadOnlyList<MorosidadEmpresaItemDto>> ObtenerMorososEmpresaAsync(
        string tipo = "TODOS",
        int? oficinaId = null,
        int? gestorId = null,
        DateTime? fechaCorte = null,
        CancellationToken cancellationToken = default);
}
