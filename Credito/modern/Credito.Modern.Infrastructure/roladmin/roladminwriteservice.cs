using Credito.Modern.Application.Maestros;
using Credito.Modern.Application.RolAdmin;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.RolAdmin;

public sealed class RolAdminWriteService(IOptions<SqlDatabaseOptions> options) : IRolAdminWriteService
{
    private readonly string _cs = options.Value.ConnectionString;

    public async Task<MaestroOperacionResponse> GuardarAsync(GuardarRolRequest request, CancellationToken ct = default)
    {
        Ensure();
        var denominacion = (request.Denominacion ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrEmpty(denominacion))
            return new MaestroOperacionResponse(false, null, "La denominación es obligatoria.");

        if (EsDenominacionLegacyProhibida(denominacion) && request.Estado)
        {
            return new MaestroOperacionResponse(
                false,
                null,
                "Código legacy. Use CAJA (cajero), APROBADOR u ADMINISTRADOR. CAJA CENTRAL es la caja física del maestro, no un rol.");
        }

        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);

        if (request.RolId < 1)
        {
            var dup = await c.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    SELECT COUNT(1) FROM MAESTRO.Rol
                    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') =
                          REPLACE(@Denominacion, ' ', '');
                    """,
                    new { Denominacion = denominacion },
                    cancellationToken: ct)).ConfigureAwait(false);
            if (dup > 0)
                return new MaestroOperacionResponse(false, null, "Ya existe un rol con esa denominación.");

            var id = await c.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    INSERT INTO MAESTRO.Rol (Denominacion, Estado)
                    VALUES (@Denominacion, @Estado);
                    SELECT CAST(SCOPE_IDENTITY() AS int);
                    """,
                    new { Denominacion = denominacion, request.Estado },
                    cancellationToken: ct)).ConfigureAwait(false);

            if (request.Estado)
            {
                await SeedMenusCanonicosSiVacioAsync(c, id, denominacion, ct).ConfigureAwait(false);
            }

            return new MaestroOperacionResponse(true, id, null);
        }

        var actual = await c.QuerySingleOrDefaultAsync<(string Denominacion, bool Estado)>(
            new CommandDefinition(
                "SELECT Denominacion, Estado FROM MAESTRO.Rol WHERE RolId = @RolId;",
                new { request.RolId },
                cancellationToken: ct)).ConfigureAwait(false);
        if (actual.Denominacion is null)
            return new MaestroOperacionResponse(false, null, "Rol no encontrado.");

        var actualNorm = NormalizeDenominacion(actual.Denominacion);
        var nuevaNorm = NormalizeDenominacion(denominacion);
        if (EsCodigoPoliticaBloqueado(actualNorm) && actualNorm != nuevaNorm)
        {
            return new MaestroOperacionResponse(
                false,
                null,
                $"No se puede renombrar el código de política «{actual.Denominacion}». Cambie solo el estado o los menús; las etiquetas van en la UI.");
        }

        var dupOtros = await c.ExecuteScalarAsync<int>(
            new CommandDefinition(
                """
                SELECT COUNT(1) FROM MAESTRO.Rol
                WHERE RolId <> @RolId
                  AND REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') =
                      REPLACE(@Denominacion, ' ', '');
                """,
                new { request.RolId, Denominacion = denominacion },
                cancellationToken: ct)).ConfigureAwait(false);
        if (dupOtros > 0)
            return new MaestroOperacionResponse(false, null, "Ya existe otro rol con esa denominación.");

        var n = await c.ExecuteAsync(
            new CommandDefinition(
                """
                UPDATE MAESTRO.Rol
                SET Denominacion = @Denominacion,
                    Estado = @Estado
                WHERE RolId = @RolId;
                """,
                new { request.RolId, Denominacion = denominacion, request.Estado },
                cancellationToken: ct)).ConfigureAwait(false);
        if (n < 1)
            return new MaestroOperacionResponse(false, null, "Rol no encontrado.");

        if (request.Estado)
        {
            await SeedMenusCanonicosSiVacioAsync(c, request.RolId, denominacion, ct).ConfigureAwait(false);
        }

        return new MaestroOperacionResponse(true, request.RolId, null);
    }

    public async Task<MaestroOperacionResponse> ActivarAsync(int rolId, CancellationToken ct = default)
    {
        Ensure();
        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);

        var actual = await c.QuerySingleOrDefaultAsync<(string Denominacion, bool Estado)>(
            new CommandDefinition(
                "SELECT Denominacion, Estado FROM MAESTRO.Rol WHERE RolId = @RolId;",
                new { RolId = rolId },
                cancellationToken: ct)).ConfigureAwait(false);
        if (actual.Denominacion is null)
            return new MaestroOperacionResponse(false, null, "Rol no encontrado.");

        // Reactivar legacy → inconsistencia con catálogo canónico.
        if (!actual.Estado && EsDenominacionLegacyProhibida(actual.Denominacion))
        {
            return new MaestroOperacionResponse(
                false,
                null,
                "No reactive roles legacy (CAJA CENTRAL, CAJERO, APROBADOR 1/2, …). Use CAJA / APROBADOR / ADMINISTRADOR.");
        }

        var n = await c.ExecuteAsync(
            new CommandDefinition(
                """
                UPDATE MAESTRO.Rol
                SET Estado = CASE WHEN Estado = CAST(1 AS bit) THEN CAST(0 AS bit) ELSE CAST(1 AS bit) END
                WHERE RolId = @RolId;
                """,
                new { RolId = rolId },
                cancellationToken: ct)).ConfigureAwait(false);
        return n > 0
            ? new MaestroOperacionResponse(true, rolId, null)
            : new MaestroOperacionResponse(false, null, "Rol no encontrado.");
    }

    public async Task<MaestroOperacionResponse> AsignarMenusAsync(
        int rolId,
        IReadOnlyList<int> menuIds,
        CancellationToken ct = default)
    {
        Ensure();
        if (rolId < 1)
            return new MaestroOperacionResponse(false, null, "rolId inválido.");

        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);
        await using var tx = await c.BeginTransactionAsync(ct).ConfigureAwait(false);
        try
        {
            await c.ExecuteAsync(
                new CommandDefinition(
                    "DELETE FROM MAESTRO.RolMenu WHERE RolId = @RolId;",
                    new { RolId = rolId },
                    transaction: tx,
                    cancellationToken: ct)).ConfigureAwait(false);

            foreach (var menuId in menuIds.Distinct().Where(id => id > 0))
            {
                await c.ExecuteAsync(
                    new CommandDefinition(
                        """
                        INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
                        VALUES (@RolId, @MenuId);
                        """,
                        new { RolId = rolId, MenuId = menuId },
                        transaction: tx,
                        cancellationToken: ct)).ConfigureAwait(false);
            }

            await tx.CommitAsync(ct).ConfigureAwait(false);
            return new MaestroOperacionResponse(true, rolId, null);
        }
        catch
        {
            await tx.RollbackAsync(ct).ConfigureAwait(false);
            throw;
        }
    }

    public async Task<MaestroOperacionResponse> AplicarPlantillaMenusAsync(
        int rolId,
        string plantilla,
        CancellationToken ct = default)
    {
        Ensure();
        if (rolId < 1)
            return new MaestroOperacionResponse(false, null, "rolId inválido.");

        var codigo = (plantilla ?? string.Empty).Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(codigo))
            return new MaestroOperacionResponse(false, null, "Plantilla obligatoria.");

        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);

        var existe = await c.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(1) FROM MAESTRO.Rol WHERE RolId = @RolId;",
                new { RolId = rolId },
                cancellationToken: ct)).ConfigureAwait(false);
        if (existe < 1)
            return new MaestroOperacionResponse(false, null, "Rol no encontrado.");

        var menuIds = await ResolvePlantillaMenuIdsAsync(c, codigo, ct).ConfigureAwait(false);
        if (menuIds is null)
        {
            return new MaestroOperacionResponse(
                false,
                null,
                "Plantilla desconocida. Use: gerente-sede, admin-red, cajero, analista, aprobador.");
        }

        if (menuIds.Count == 0)
            return new MaestroOperacionResponse(false, null, "La plantilla no resolvió menús (¿falta rol fuente o RolMenu?).");

        return await AsignarMenusAsync(rolId, menuIds, ct).ConfigureAwait(false);
    }

    /// <summary>
    /// Merge idempotente de plantilla gerente-sede (p. ej. al otorgar ENCARGADO en bóveda temporal).
    /// </summary>
    public static async Task MergeGerenteSedeMenusAsync(
        SqlConnection connection,
        SqlTransaction transaction,
        int encargadoRolId,
        CancellationToken cancellationToken)
    {
        await connection.ExecuteAsync(
            new CommandDefinition(
                """
                DECLARE @AdminId INT = (
                    SELECT TOP (1) RolId
                    FROM MAESTRO.Rol
                    WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') IN (N'ADMINISTRADOR', N'ADMIN')
                    ORDER BY CASE WHEN REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'ADMINISTRADOR' THEN 0 ELSE 1 END, RolId
                );

                IF @AdminId IS NULL
                    RETURN;

                INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
                SELECT @EncargadoRolId, m.MenuId
                FROM MAESTRO.Menu AS m
                INNER JOIN MAESTRO.RolMenu AS rm
                    ON rm.MenuId = m.MenuId AND rm.RolId = @AdminId
                WHERE ISNULL(m.IndPadre, CAST(0 AS bit)) = CAST(0 AS bit)
                  AND NOT EXISTS (
                      SELECT 1 FROM MAESTRO.RolMenu AS x
                      WHERE x.RolId = @EncargadoRolId AND x.MenuId = m.MenuId
                  )
                  AND NOT (
                      UPPER(ISNULL(m.Url, N'')) LIKE N'%/ADMIN/ROLES%'
                      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%/ROL%'
                      OR UPPER(ISNULL(m.Denominacion, N'')) IN (N'ROLES', N'ROL')
                      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%ROLES%'
                      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%NUEVASUCURSAL%'
                      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%NUEVA-SUCURSAL%'
                      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%NUEVA SUCURSAL%'
                      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%NUEVA OFICINA%'
                      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%CIERREGERENCIAL%'
                      OR UPPER(ISNULL(m.Url, N'')) LIKE N'%CIERRE-GERENCIAL%'
                      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%CIERRE GERENCIAL%'
                      OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%FONDEAR%'
                  );
                """,
                new { EncargadoRolId = encargadoRolId },
                transaction: transaction,
                cancellationToken: cancellationToken)).ConfigureAwait(false);
    }

    private static async Task<List<int>?> ResolvePlantillaMenuIdsAsync(
        SqlConnection c,
        string codigo,
        CancellationToken ct)
    {
        const string excluirRed = """
            AND NOT (
                UPPER(ISNULL(m.Url, N'')) LIKE N'%/ADMIN/ROLES%'
                OR UPPER(ISNULL(m.Url, N'')) LIKE N'%/ROL%'
                OR UPPER(ISNULL(m.Denominacion, N'')) IN (N'ROLES', N'ROL')
                OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%ROLES%'
                OR UPPER(ISNULL(m.Url, N'')) LIKE N'%NUEVASUCURSAL%'
                OR UPPER(ISNULL(m.Url, N'')) LIKE N'%NUEVA-SUCURSAL%'
                OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%NUEVA SUCURSAL%'
                OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%NUEVA OFICINA%'
                OR UPPER(ISNULL(m.Url, N'')) LIKE N'%CIERREGERENCIAL%'
                OR UPPER(ISNULL(m.Url, N'')) LIKE N'%CIERRE-GERENCIAL%'
                OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%CIERRE GERENCIAL%'
                OR UPPER(ISNULL(m.Denominacion, N'')) LIKE N'%FONDEAR%'
            )
            """;

        return codigo switch
        {
            "gerente-sede" or "encargado" => (await c.QueryAsync<int>(
                new CommandDefinition(
                    $"""
                    DECLARE @AdminId INT = (
                        SELECT TOP (1) RolId
                        FROM MAESTRO.Rol
                        WHERE REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') IN (N'ADMINISTRADOR', N'ADMIN')
                        ORDER BY CASE WHEN REPLACE(UPPER(LTRIM(RTRIM(Denominacion))), ' ', '') = N'ADMINISTRADOR' THEN 0 ELSE 1 END, RolId
                    );
                    SELECT m.MenuId
                    FROM MAESTRO.Menu AS m
                    INNER JOIN MAESTRO.RolMenu AS rm ON rm.MenuId = m.MenuId AND rm.RolId = @AdminId
                    WHERE ISNULL(m.IndPadre, CAST(0 AS bit)) = CAST(0 AS bit)
                    {excluirRed};
                    """,
                    cancellationToken: ct)).ConfigureAwait(false)).Distinct().ToList(),

            "admin-red" or "administrador" => (await c.QueryAsync<int>(
                new CommandDefinition(
                    """
                    SELECT m.MenuId
                    FROM MAESTRO.Menu AS m
                    WHERE ISNULL(m.IndPadre, CAST(0 AS bit)) = CAST(0 AS bit);
                    """,
                    cancellationToken: ct)).ConfigureAwait(false)).Distinct().ToList(),

            "cajero" or "caja" => await MenuIdsDesdeRolFuenteAsync(
                c, ["CAJA", "CAJERO", "CAJA CENTRAL"], ct).ConfigureAwait(false),
            "analista" or "gestor" => await MenuIdsDesdeRolFuenteAsync(c, ["ANALISTA", "GESTOR"], ct).ConfigureAwait(false),
            "aprobador" => await MenuIdsDesdeRolFuenteAsync(c, ["APROBADOR", "APROBADOR 1", "APROBADOR 2"], ct).ConfigureAwait(false),
            _ => null,
        };
    }

    /// <summary>
    /// Si ENCARGADO/CAJA quedan sin menús, aplica plantilla sede / fusiona desde legacy cajero.
    /// </summary>
    private static async Task SeedMenusCanonicosSiVacioAsync(
        SqlConnection c,
        int rolId,
        string denominacion,
        CancellationToken ct)
    {
        var norm = NormalizeDenominacion(denominacion);
        var count = await c.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(1) FROM MAESTRO.RolMenu WHERE RolId = @RolId;",
                new { RolId = rolId },
                cancellationToken: ct)).ConfigureAwait(false);
        if (count > 0)
            return;

        if (norm == "ENCARGADO")
        {
            await using var tx = (SqlTransaction)await c.BeginTransactionAsync(ct).ConfigureAwait(false);
            try
            {
                await MergeGerenteSedeMenusAsync(c, tx, rolId, ct).ConfigureAwait(false);
                await tx.CommitAsync(ct).ConfigureAwait(false);
            }
            catch
            {
                await tx.RollbackAsync(ct).ConfigureAwait(false);
                throw;
            }

            return;
        }

        if (norm != "CAJA")
            return;

        await c.ExecuteAsync(
            new CommandDefinition(
                """
                INSERT INTO MAESTRO.RolMenu (RolId, MenuId)
                SELECT DISTINCT @CajaRolId, rm.MenuId
                FROM MAESTRO.RolMenu AS rm
                INNER JOIN MAESTRO.Rol AS r ON r.RolId = rm.RolId
                WHERE REPLACE(UPPER(LTRIM(RTRIM(r.Denominacion))), ' ', '') IN (N'CAJACENTRAL', N'CAJERO')
                  AND NOT EXISTS (
                      SELECT 1 FROM MAESTRO.RolMenu AS x
                      WHERE x.RolId = @CajaRolId AND x.MenuId = rm.MenuId
                  );
                """,
                new { CajaRolId = rolId },
                cancellationToken: ct)).ConfigureAwait(false);
    }

    private static string NormalizeDenominacion(string? d) =>
        string.IsNullOrWhiteSpace(d)
            ? string.Empty
            : d.Trim().ToUpperInvariant().Replace(" ", string.Empty, StringComparison.Ordinal);

    private static bool EsDenominacionLegacyProhibida(string denominacionUpper)
    {
        var n = NormalizeDenominacion(denominacionUpper);
        return n is "CAJACENTRAL" or "CAJERO" or "APROBADOR1" or "APROBADOR2"
            or "APROBADOR01" or "APROBADOR02" or "ADMIN" or "GESTOR";
    }

    private static bool EsCodigoPoliticaBloqueado(string norm) =>
        norm is "ADMINISTRADOR" or "ENCARGADO" or "ANALISTA" or "CAJA" or "APROBADOR"
            or "LECTURA" or "LECTURA_SALDO" or "ANULACION_MOV"
            or "SALDOSCAJA" or "REPORTE" or "REPORTEPARCIAL";

    private static async Task<List<int>> MenuIdsDesdeRolFuenteAsync(
        SqlConnection c,
        IReadOnlyList<string> denominaciones,
        CancellationToken ct)
    {
        var ids = (await c.QueryAsync<int>(
            new CommandDefinition(
                """
                SELECT DISTINCT rm.MenuId
                FROM MAESTRO.RolMenu AS rm
                INNER JOIN MAESTRO.Rol AS r ON r.RolId = rm.RolId
                INNER JOIN MAESTRO.Menu AS m ON m.MenuId = rm.MenuId
                WHERE REPLACE(UPPER(LTRIM(RTRIM(r.Denominacion))), ' ', '') IN @Norms
                  AND ISNULL(m.IndPadre, CAST(0 AS bit)) = CAST(0 AS bit);
                """,
                new
                {
                    Norms = denominaciones
                        .Select(d => d.Replace(" ", "", StringComparison.Ordinal).ToUpperInvariant())
                        .ToArray(),
                },
                cancellationToken: ct)).ConfigureAwait(false)).ToList();
        return ids;
    }

    private void Ensure()
    {
        if (string.IsNullOrWhiteSpace(_cs))
            throw new InvalidOperationException("Configure CreditoDatabase:ConnectionString.");
    }
}
