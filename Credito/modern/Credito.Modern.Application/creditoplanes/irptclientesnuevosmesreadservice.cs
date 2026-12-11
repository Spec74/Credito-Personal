namespace Credito.Modern.Application.CreditoPlanes;

public sealed class AgenteOficinaActivoDto
{
    public int UsuarioId { get; set; }
    public string NombreCompleto { get; set; } = string.Empty;
}

public interface IRptClientesNuevosMesReadService
{
    Task<IReadOnlyList<RptCreditoObservadoRowDto>> ListarAsync(
        DateTime fechaIni,
        DateTime fechaFin,
        int oficinaId,
        int? usuarioId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AgenteOficinaActivoDto>> ListarAgentesActivosOficinaAsync(
        int oficinaId,
        CancellationToken cancellationToken = default);
}
