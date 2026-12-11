using Credito.Modern.Application.CreditoPlanes;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.CreditoPlanes;

public sealed class RptClientesNuevosMesReadService(IOptions<SqlDatabaseOptions> options)
    : IRptClientesNuevosMesReadService
{
    private const string Sql = """
        SELECT c.OficinaId,
               o.Denominacion AS Oficina,
               c.CreditoId,
               p.NombreCompleto AS Cliente,
               c.FechaPrimerPago,
               c.FechaVencimiento,
               c.MontoCredito,
               c.Interes,
               c.UsuarioRegId AS AgenteId,
               pa.NombreCompleto AS Agente,
               c.Observacion,
               c.MontoGastosAdm AS TramiteAdm,
               c.CentralRiesgo
        FROM CREDITO.Credito AS c
        INNER JOIN MAESTRO.Cliente AS cl ON cl.PersonaId = c.PersonaId
        INNER JOIN MAESTRO.Oficina AS o ON o.OficinaId = c.OficinaId
        INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = c.PersonaId
        INNER JOIN MAESTRO.Usuario AS u ON u.UsuarioId = c.UsuarioRegId
        INNER JOIN MAESTRO.Persona AS pa ON pa.PersonaId = u.PersonaId
        WHERE c.Estado = 'DES'
          AND cl.FechaRegistro >= @FechaIni
          AND cl.FechaRegistro < @FechaFinInclusive
          AND c.OficinaId = @OficinaId
          AND (@UsuarioId IS NULL OR c.UsuarioRegId = @UsuarioId)
        ORDER BY pa.NombreCompleto, p.NombreCompleto;
        """;

    private const string SqlAgentesActivos = """
        SELECT DISTINCT u.UsuarioId, p.NombreCompleto
        FROM MAESTRO.Usuario AS u
        INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = u.PersonaId
        INNER JOIN MAESTRO.UsuarioRol AS ur ON ur.UsuarioId = u.UsuarioId
        INNER JOIN MAESTRO.Rol AS r ON r.RolId = ur.RolId
        WHERE ur.OficinaId = @OficinaId
          AND u.Estado = 1
          AND r.Denominacion = 'ANALISTA'
          AND UPPER(p.NombreCompleto) NOT LIKE '%IRRECUPERABLE%'
          AND NOT EXISTS (
              SELECT 1
              FROM MAESTRO.UsuarioRol AS ur2
              INNER JOIN MAESTRO.Rol AS r2 ON r2.RolId = ur2.RolId
              WHERE ur2.UsuarioId = u.UsuarioId
                AND ur2.OficinaId = @OficinaId
                AND r2.Denominacion IN ('ADMINISTRADOR', 'APROBADOR')
          )
        ORDER BY p.NombreCompleto;
        """;

    private readonly string _connectionString = options.Value.ConnectionString;

    public async Task<IReadOnlyList<RptCreditoObservadoRowDto>> ListarAsync(
        DateTime fechaIni,
        DateTime fechaFin,
        int oficinaId,
        int? usuarioId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_connectionString))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }

        if (fechaFin.Date < fechaIni.Date)
        {
            throw new ArgumentOutOfRangeException(nameof(fechaFin), "fechaFin no puede ser anterior a fechaIni.");
        }

        if (oficinaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId), "oficinaId debe ser >= 1.");
        }

        if (usuarioId is { } uid && uid < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(usuarioId), "usuarioId, si se indica, debe ser >= 1.");
        }

        var fechaIniDate = fechaIni.Date;
        var fechaFinInclusive = fechaFin.Date.AddDays(1);

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        var command = new CommandDefinition(
            Sql,
            new
            {
                FechaIni = fechaIniDate,
                FechaFinInclusive = fechaFinInclusive,
                OficinaId = oficinaId,
                UsuarioId = usuarioId,
            },
            cancellationToken: cancellationToken);
        var rows = await connection.QueryAsync<RptCreditoObservadoRowDto>(command).ConfigureAwait(false);
        return rows.ToList();
    }

    public async Task<IReadOnlyList<AgenteOficinaActivoDto>> ListarAgentesActivosOficinaAsync(
        int oficinaId,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_connectionString) || oficinaId < 1)
        {
            return Array.Empty<AgenteOficinaActivoDto>();
        }

        await using var connection = new SqlConnection(_connectionString);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        var command = new CommandDefinition(
            SqlAgentesActivos,
            new { OficinaId = oficinaId },
            cancellationToken: cancellationToken);
        var rows = await connection.QueryAsync<AgenteOficinaActivoDto>(command).ConfigureAwait(false);
        return rows.ToList();
    }
}
