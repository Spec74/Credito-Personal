using Credito.Modern.Application.Proyecciones;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Proyecciones;

public sealed class ProyeccionDiariaReadService(IOptions<SqlDatabaseOptions> options)
    : IProyeccionDiariaReadService
{
    private readonly string _cs = options.Value.ConnectionString;

    public async Task<IReadOnlyList<ProyeccionAnalistaSeedRow>> ListarAnalistasActivosAsync(
        int? oficinaId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        const string sql = """
            SELECT
                o.OficinaId,
                o.Denominacion AS Oficina,
                u.UsuarioId,
                u.NombreUsuario,
                ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), N''), u.NombreUsuario) AS NombreCompleto
            FROM MAESTRO.UsuarioOficina AS uo
            INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = uo.OficinaId
            INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = uo.UsuarioId
            INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = u.PersonaId
            WHERE o.Estado = CAST(1 AS bit)
              AND uo.Estado = CAST(1 AS bit)
              AND u.Estado = CAST(1 AS bit)
              AND (@OficinaId IS NULL OR o.OficinaId = @OficinaId)
              AND (
                  EXISTS (
                      SELECT 1
                      FROM MAESTRO.UsuarioRol AS ur
                      INNER JOIN MAESTRO.Rol AS r ON r.RolId = ur.RolId
                      WHERE ur.UsuarioId = u.UsuarioId
                        AND ur.OficinaId = o.OficinaId
                        AND r.Estado = CAST(1 AS bit)
                        AND UPPER(REPLACE(LTRIM(RTRIM(r.Denominacion)), N' ', N'')) IN (N'ANALISTA', N'GESTOR')
                  )
                  OR EXISTS (
                      SELECT 1
                      FROM CREDITO.Credito AS c
                      WHERE c.UsuarioRegId = u.UsuarioId
                        AND c.OficinaId = o.OficinaId
                        AND (
                            c.Estado = 'DES'
                            OR (c.Estado IN ('APR', 'DES', 'PAG')
                                AND c.FechaAprobacion >= DATEADD(DAY, -90, dbo.ufnFecha()))
                        )
                  )
              )
            ORDER BY o.OficinaId, NombreCompleto, u.NombreUsuario;
            """;

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        var rows = await conn.QueryAsync<ProyeccionAnalistaSeedRow>(
            new CommandDefinition(sql, new { OficinaId = oficinaId }, cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<IReadOnlyList<ProyeccionCabeceraRow>> ObtenerCabecerasAsync(
        DateTime fecha,
        int? oficinaId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        const string sql = """
            SELECT
                pd.ProyeccionDiariaId,
                pd.OficinaId,
                o.Denominacion AS Oficina,
                pd.Fecha,
                pd.Estado,
                pd.ObservacionBrechas,
                pd.UsuarioRegId,
                uReg.NombreUsuario AS UsuarioReg,
                pd.FechaReg,
                pd.UsuarioModId,
                uMod.NombreUsuario AS UsuarioMod,
                pd.FechaMod,
                pd.UsuarioCierreId,
                uCie.NombreUsuario AS UsuarioCierre,
                pd.FechaCierre
            FROM CREDITO.ProyeccionDiaria AS pd
            INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = pd.OficinaId
            LEFT JOIN MAESTRO.Usuario AS uReg ON uReg.UsuarioId = pd.UsuarioRegId
            LEFT JOIN MAESTRO.Usuario AS uMod ON uMod.UsuarioId = pd.UsuarioModId
            LEFT JOIN MAESTRO.Usuario AS uCie ON uCie.UsuarioId = pd.UsuarioCierreId
            WHERE pd.Fecha = @Fecha
              AND (@OficinaId IS NULL OR pd.OficinaId = @OficinaId)
            ORDER BY pd.OficinaId;
            """;

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        var rows = await conn.QueryAsync<ProyeccionCabeceraRow>(
            new CommandDefinition(
                sql,
                new { Fecha = fecha.Date, OficinaId = oficinaId },
                cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<IReadOnlyList<ProyeccionDetalleRow>> ObtenerDetallesAsync(
        DateTime fecha,
        int? oficinaId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        const string sql = """
            SELECT
                d.ProyeccionDiariaId,
                pd.OficinaId,
                d.UsuarioId,
                d.MetaMonto,
                d.MetaOperaciones,
                d.VencidosMonto,
                d.VencidosClientes,
                d.RetomantesCantidad,
                d.RetomantesMonto,
                d.NuevosCantidad,
                d.NuevosMonto,
                d.Observacion,
                u.NombreUsuario,
                ISNULL(NULLIF(LTRIM(RTRIM(p.NombreCompleto)), N''), u.NombreUsuario) AS AnalistaNombre
            FROM CREDITO.ProyeccionDiariaDetalle AS d
            INNER JOIN CREDITO.ProyeccionDiaria AS pd ON pd.ProyeccionDiariaId = d.ProyeccionDiariaId
            LEFT JOIN MAESTRO.Usuario AS u ON u.UsuarioId = d.UsuarioId
            LEFT JOIN MAESTRO.Persona AS p ON p.PersonaId = u.PersonaId
            WHERE pd.Fecha = @Fecha
              AND (@OficinaId IS NULL OR pd.OficinaId = @OficinaId)
            ORDER BY pd.OficinaId, d.UsuarioId;
            """;

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        var rows = await conn.QueryAsync<ProyeccionDetalleRow>(
            new CommandDefinition(
                sql,
                new { Fecha = fecha.Date, OficinaId = oficinaId },
                cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<IReadOnlyList<CreditoAprobadoDiaRow>> ObtenerCreditosAprobadosDiaAsync(
        DateTime fecha,
        int? oficinaId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        // Misma fuente canónica que CREDITO.usp_RptCreditoAprobacion (Estado IN ('APR','DES','PAG') + FechaAprobacion)
        const string sql = """
            SELECT
                c.CreditoId,
                c.PersonaId,
                c.OficinaId,
                o.Denominacion AS Oficina,
                c.UsuarioRegId AS UsuarioId,
                u.NombreUsuario,
                ISNULL(NULLIF(LTRIM(RTRIM(g.NombreCompleto)), N''), u.NombreUsuario) AS AnalistaNombre,
                p.NombreCompleto AS Cliente,
                p.NumeroDocumento AS Documento,
                CAST(ISNULL(c.MontoCredito, 0) AS decimal(16, 2)) AS MontoCredito,
                CAST(ISNULL(c.MontoDesembolso, 0) AS decimal(16, 2)) AS MontoDesembolso,
                c.Estado,
                c.FechaAprobacion
            FROM CREDITO.Credito AS c
            INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = c.PersonaId
            INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
            INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = c.UsuarioRegId
            INNER JOIN MAESTRO.Persona AS g ON g.PersonaId = u.PersonaId
            WHERE c.Estado IN ('APR', 'DES', 'PAG')
              AND CAST(c.FechaAprobacion AS date) = @Fecha
              AND (@OficinaId IS NULL OR c.OficinaId = @OficinaId)
            ORDER BY c.OficinaId, c.UsuarioRegId, c.FechaAprobacion;
            """;

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        var rows = await conn.QueryAsync<CreditoAprobadoDiaRow>(
            new CommandDefinition(
                sql,
                new { Fecha = fecha.Date, OficinaId = oficinaId },
                cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<IReadOnlyList<ProyeccionHistorialItemDto>> ListarHistorialAsync(
        DateTime fecha,
        int? oficinaId,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        const string sql = """
            SELECT
                h.ProyeccionDiariaHistorialId,
                h.ProyeccionDiariaId,
                pd.OficinaId,
                o.Denominacion AS Oficina,
                h.Accion,
                h.Resumen,
                h.UsuarioId,
                ISNULL(u.NombreUsuario, CONCAT(N'Usuario ', h.UsuarioId)) AS Usuario,
                CONVERT(varchar(16), h.FechaReg, 120) AS FechaReg
            FROM CREDITO.ProyeccionDiariaHistorial AS h
            INNER JOIN CREDITO.ProyeccionDiaria AS pd ON pd.ProyeccionDiariaId = h.ProyeccionDiariaId
            INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = pd.OficinaId
            LEFT JOIN MAESTRO.Usuario AS u ON u.UsuarioId = h.UsuarioId
            WHERE pd.Fecha = @Fecha
              AND (@OficinaId IS NULL OR pd.OficinaId = @OficinaId)
            ORDER BY h.FechaReg DESC, h.ProyeccionDiariaHistorialId DESC;
            """;

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        var rows = await conn.QueryAsync<ProyeccionHistorialItemDto>(
            new CommandDefinition(
                sql,
                new { Fecha = fecha.Date, OficinaId = oficinaId },
                cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        return rows.ToList();
    }

    private void Ensure()
    {
        if (string.IsNullOrWhiteSpace(_cs))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString.");
        }
    }
}
