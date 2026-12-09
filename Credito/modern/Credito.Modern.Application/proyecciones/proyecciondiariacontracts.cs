namespace Credito.Modern.Application.Proyecciones;

public static class ProyeccionResultado
{
    public const string Cumple = "CUMPLE";
    public const string Parcial = "PARCIAL";
    public const string NoCumple = "NO_CUMPLE";
    public const string SinMeta = "SIN_META";
}

public static class ProyeccionEstado
{
    public const string Abierta = "ABIERTA";
    public const string Cerrada = "CERRADA";
}

public sealed record ProyeccionPermisosResponse(
    bool PuedeConsultar,
    bool PuedeEditar,
    bool AlcanceRed,
    bool PuedeReabrir,
    int OficinaId,
    string? Oficina);

/// <summary>Analista de sede desde catálogo activo (o presente en meta/aprobaciones).</summary>
public sealed record ProyeccionAnalistaSeedRow(
    int OficinaId,
    string Oficina,
    int UsuarioId,
    string NombreUsuario,
    string NombreCompleto);

/// <summary>Cabecera guardada de proyección diaria por oficina y fecha.</summary>
public sealed record ProyeccionCabeceraRow(
    int ProyeccionDiariaId,
    int OficinaId,
    string Oficina,
    DateTime Fecha,
    string Estado,
    string? ObservacionBrechas,
    int UsuarioRegId,
    string? UsuarioReg,
    DateTime FechaReg,
    int? UsuarioModId,
    string? UsuarioMod,
    DateTime? FechaMod,
    int? UsuarioCierreId,
    string? UsuarioCierre,
    DateTime? FechaCierre);

/// <summary>Detalle guardado de proyección diaria por analista.</summary>
public sealed record ProyeccionDetalleRow(
    int ProyeccionDiariaId,
    int OficinaId,
    int UsuarioId,
    decimal MetaMonto,
    int MetaOperaciones,
    decimal? VencidosMonto,
    int? VencidosClientes,
    int? RetomantesCantidad,
    decimal? RetomantesMonto,
    int? NuevosCantidad,
    decimal? NuevosMonto,
    string? Observacion,
    string? NombreUsuario = null,
    string? AnalistaNombre = null);

/// <summary>Crédito aprobado real del día (fuente: CREDITO.Credito Estado IN ('APR','DES','PAG')).</summary>
public sealed record CreditoAprobadoDiaRow(
    int CreditoId,
    int PersonaId,
    int OficinaId,
    string Oficina,
    int UsuarioId,
    string NombreUsuario,
    string AnalistaNombre,
    string Cliente,
    string? Documento,
    decimal MontoCredito,
    decimal MontoDesembolso,
    string Estado,
    DateTime FechaAprobacion);

public sealed record ProyeccionHistorialItemDto(
    long ProyeccionDiariaHistorialId,
    int ProyeccionDiariaId,
    int OficinaId,
    string? Oficina,
    string Accion,
    string Resumen,
    int UsuarioId,
    string Usuario,
    string FechaReg);

public sealed record ProyeccionAnalistaEvaluadoDto(
    int OficinaId,
    string Oficina,
    int UsuarioId,
    string NombreUsuario,
    string Analista,
    decimal MetaMonto,
    decimal AprobadoMonto,
    decimal? PorcentajeMonto,
    int MetaOperaciones,
    int AprobadoOperaciones,
    decimal? PorcentajeOperaciones,
    string Resultado,
    decimal? VencidosMonto,
    int? VencidosClientes,
    int? RetomantesCantidad,
    decimal? RetomantesMonto,
    int? NuevosCantidad,
    decimal? NuevosMonto,
    string? Observacion,
    IReadOnlyList<CreditoAprobadoItemDto> Creditos);

public sealed record CreditoAprobadoItemDto(
    int CreditoId,
    int PersonaId,
    string Cliente,
    string? Documento,
    decimal MontoCredito,
    decimal MontoDesembolso,
    string Estado,
    string FechaAprobacion);

public sealed record ProyeccionResumenOficinaDto(
    int OficinaId,
    string Oficina,
    int? ProyeccionDiariaId,
    string Estado,
    string? ObservacionBrechas,
    string? UsuarioReg,
    string? FechaReg,
    string? UsuarioMod,
    string? FechaMod,
    string? UsuarioCierre,
    string? FechaCierre,
    decimal MetaMonto,
    decimal AprobadoMonto,
    decimal? PorcentajeMonto,
    int MetaOperaciones,
    int AprobadoOperaciones,
    decimal? PorcentajeOperaciones,
    int Cumplen,
    int Parciales,
    int NoCumplen,
    int SinMeta);

public sealed record ProyeccionKpisDto(
    decimal MetaMonto,
    decimal AprobadoMonto,
    decimal? PorcentajeMonto,
    int MetaOperaciones,
    int AprobadoOperaciones,
    decimal? PorcentajeOperaciones,
    int TotalAnalistas,
    int Cumplen,
    int Parciales,
    int NoCumplen,
    int SinMeta);

public sealed record ProyeccionDiariaResponse(
    string Fecha,
    bool AlcanceRed,
    int OficinaSesionId,
    int? OficinaFiltroId,
    string OficinaTitulo,
    int? ProyeccionDiariaId,
    string Estado,
    bool PuedeEditarEstaVista,
    string? ObservacionBrechas,
    string? UsuarioReg,
    string? FechaReg,
    string? UsuarioMod,
    string? FechaMod,
    string? UsuarioCierre,
    string? FechaCierre,
    string GeneradoEn,
    ProyeccionKpisDto Kpis,
    IReadOnlyList<ProyeccionResumenOficinaDto> PorOficina,
    IReadOnlyList<ProyeccionAnalistaEvaluadoDto> Filas,
    IReadOnlyList<ProyeccionHistorialItemDto> Historial);

public sealed record ProyeccionGuardarItemRequest(
    int UsuarioId,
    decimal MetaMonto,
    int MetaOperaciones,
    decimal? VencidosMonto,
    int? VencidosClientes,
    int? RetomantesCantidad,
    decimal? RetomantesMonto,
    int? NuevosCantidad,
    decimal? NuevosMonto,
    string? Observacion);

public sealed record ProyeccionGuardarRequest(
    string Fecha,
    int? OficinaId,
    string? ObservacionBrechas,
    IReadOnlyList<ProyeccionGuardarItemRequest> Detalles);

public sealed record ProyeccionGuardarResponse(
    int ProyeccionDiariaId,
    int OficinaId,
    string Fecha,
    string Estado,
    int AnalistasGuardados,
    string Mensaje);

public sealed record ProyeccionEstadoRequest(
    string Fecha,
    int? OficinaId,
    string? Motivo);

public sealed record ProyeccionCopiarAnteriorRequest(
    string FechaDestino,
    int? OficinaId);

public sealed record ProyeccionCopiarAnteriorResponse(
    int ProyeccionDiariaId,
    string FechaOrigen,
    int AnalistasCopiados,
    string Mensaje);

public interface IProyeccionDiariaReadService
{
    Task<IReadOnlyList<ProyeccionAnalistaSeedRow>> ListarAnalistasActivosAsync(
        int? oficinaId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ProyeccionCabeceraRow>> ObtenerCabecerasAsync(
        DateTime fecha,
        int? oficinaId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ProyeccionDetalleRow>> ObtenerDetallesAsync(
        DateTime fecha,
        int? oficinaId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<CreditoAprobadoDiaRow>> ObtenerCreditosAprobadosDiaAsync(
        DateTime fecha,
        int? oficinaId,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ProyeccionHistorialItemDto>> ListarHistorialAsync(
        DateTime fecha,
        int? oficinaId,
        CancellationToken cancellationToken = default);
}

public interface IProyeccionDiariaWriteService
{
    Task<ProyeccionGuardarResponse> GuardarAsync(
        DateTime fecha,
        int oficinaId,
        int usuarioActorId,
        bool esAdministrador,
        string? observacionBrechas,
        IReadOnlyList<ProyeccionGuardarItemRequest> detalles,
        CancellationToken cancellationToken = default);

    Task<ProyeccionGuardarResponse> CambiarEstadoAsync(
        DateTime fecha,
        int oficinaId,
        int usuarioActorId,
        bool esAdministrador,
        string nuevoEstado,
        string? motivo,
        CancellationToken cancellationToken = default);

    Task<ProyeccionCopiarAnteriorResponse> CopiarDiaAnteriorAsync(
        DateTime fechaDestino,
        int oficinaId,
        int usuarioActorId,
        bool esAdministrador,
        CancellationToken cancellationToken = default);
}
