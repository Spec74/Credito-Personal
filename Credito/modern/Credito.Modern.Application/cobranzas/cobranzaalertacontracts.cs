namespace Credito.Modern.Application.Cobranzas;

public sealed record CobranzaAlertaDto(
    int CobranzaAlertaId,
    int CreditoId,
    int PersonaId,
    string Cliente,
    string? Documento,
    int OficinaId,
    string? Oficina,
    int? GestorId,
    string? Gestor,
    string Tipo,
    string Prioridad,
    string Estado,
    string FechaCorte,
    int RachaIncumplimiento,
    int RachaSinPago,
    decimal AtrasoAcumulado,
    int? ResponsableUsuarioId,
    string? Responsable,
    string? FechaCompromiso,
    string? Comentario,
    string FechaAlta,
    int GestionesCount);

public sealed record CobranzaAlertaGestionDto(
    int CobranzaAlertaGestionId,
    int CobranzaAlertaId,
    string EstadoAnterior,
    string EstadoNuevo,
    string Comentario,
    string? FechaCompromiso,
    string? EvidenciaUrl,
    string FechaReg,
    int UsuarioRegId,
    string? UsuarioReg);

public sealed record CobranzaAlertaResumenDto(
    int Abiertas,
    int EnGestion,
    int Criticas,
    int Altas,
    int TotalActivas);

public sealed record CobranzaAlertasResponse(
    bool Ok,
    string FechaCorte,
    CobranzaAlertaResumenDto Resumen,
    IReadOnlyList<CobranzaAlertaDto> Alertas,
    string? Mensaje);

public sealed record CobranzaAlertaSyncResult(
    bool Ok,
    int Creadas,
    int Actualizadas,
    int AutoResueltas,
    int Activas,
    string FechaCorte,
    string? Mensaje);

public sealed record CobranzaAlertaDetalleResponse(
    bool Ok,
    CobranzaAlertaDto Alerta,
    IReadOnlyList<CobranzaAlertaGestionDto> Gestiones);

public sealed record CobranzaAlertaGestionRequest(
    string Estado,
    string Comentario,
    string? FechaCompromiso,
    string? EvidenciaUrl);

public sealed class CobranzaAlertaRow
{
    public int CobranzaAlertaId { get; init; }
    public int CreditoId { get; init; }
    public int PersonaId { get; init; }
    public string Cliente { get; init; } = string.Empty;
    public string? Documento { get; init; }
    public int OficinaId { get; init; }
    public string? Oficina { get; init; }
    public int? GestorId { get; init; }
    public string? Gestor { get; init; }
    public string Tipo { get; init; } = string.Empty;
    public string Prioridad { get; init; } = string.Empty;
    public string Estado { get; init; } = string.Empty;
    public DateTime FechaCorte { get; init; }
    public int RachaIncumplimiento { get; init; }
    public int RachaSinPago { get; init; }
    public decimal AtrasoAcumulado { get; init; }
    public int? ResponsableUsuarioId { get; init; }
    public string? Responsable { get; init; }
    public DateTime? FechaCompromiso { get; init; }
    public string? Comentario { get; init; }
    public DateTime FechaAlta { get; init; }
    public int GestionesCount { get; init; }
}

public sealed class CobranzaAlertaGestionRow
{
    public int CobranzaAlertaGestionId { get; init; }
    public int CobranzaAlertaId { get; init; }
    public string EstadoAnterior { get; init; } = string.Empty;
    public string EstadoNuevo { get; init; } = string.Empty;
    public string Comentario { get; init; } = string.Empty;
    public DateTime? FechaCompromiso { get; init; }
    public string? EvidenciaUrl { get; init; }
    public DateTime FechaReg { get; init; }
    public int UsuarioRegId { get; init; }
    public string? UsuarioReg { get; init; }
}

public interface ICobranzaAlertaService
{
    Task<CobranzaAlertaSyncResult> SincronizarAsync(
        DateOnly fechaCorte,
        DateOnly fechaIni,
        int? oficinaId,
        int? gestorId,
        int usuarioId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<CobranzaAlertaRow>> ListarActivasAsync(
        DateOnly? fechaCorte,
        int? oficinaId,
        int? gestorId,
        string? prioridad,
        string? estado,
        CancellationToken cancellationToken = default);

    Task<CobranzaAlertaRow?> ObtenerAsync(
        int cobranzaAlertaId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<CobranzaAlertaGestionRow>> ListarGestionesAsync(
        int cobranzaAlertaId,
        CancellationToken cancellationToken = default);

    Task<(CobranzaAlertaRow? Alerta, string? Error)> RegistrarGestionAsync(
        int cobranzaAlertaId,
        int usuarioId,
        string estadoNuevo,
        string comentario,
        DateOnly? fechaCompromiso,
        string? evidenciaUrl,
        CancellationToken cancellationToken = default);
}
