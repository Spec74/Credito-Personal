using Credito.Modern.Application.CajaMaestro;
using Credito.Modern.Application.Maestros;
using Credito.Modern.Infrastructure.UsuariosAdmin;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.CajaMaestro;

public sealed class CajaMaestroWriteService(IOptions<SqlDatabaseOptions> options) : ICajaMaestroWriteService
{
    private readonly string _cs = options.Value.ConnectionString;

    public async Task<MaestroOperacionResponse> GuardarAsync(
        GuardarCajaRequest request,
        int usuarioId,
        DateTime fechaServidor,
        int oficinaSesion,
        bool esCentral,
        CancellationToken ct = default)
    {
        Ensure();
        if (!esCentral && request.OficinaId != oficinaSesion)
        {
            return new MaestroOperacionResponse(false, null, "La caja debe quedar en la oficina de la sesión.");
        }

        // 0 / negativo → sin gestor (evita FK_Caja_Usuario con UsuarioId inválido).
        var cajeroId = request.CajeroId is > 0 ? request.CajeroId : null;

        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);

        if (cajeroId is > 0)
        {
            var existeCajero = await c.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    SELECT CASE WHEN EXISTS (
                        SELECT 1 FROM MAESTRO.Usuario
                        WHERE UsuarioId = @UsuarioId AND Estado = CAST(1 AS bit)
                    ) THEN 1 ELSE 0 END;
                    """,
                    new { UsuarioId = cajeroId.Value },
                    cancellationToken: ct)).ConfigureAwait(false);
            if (existeCajero != 1)
            {
                return new MaestroOperacionResponse(
                    false,
                    null,
                    "El gestor (cajero) no existe o está inactivo.");
            }
        }

        if (request.CajaId < 1)
        {
            var id = await c.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.Caja (
                        OficinaId, Denominacion, Estado, UsuarioRegId, FechaReg, IndAbierto, CajeroId)
                    VALUES (
                        @OficinaId, @Denominacion, @Estado, @UsuarioRegId, @FechaReg, CAST(0 AS bit), @CajeroId);
                    SELECT CAST(SCOPE_IDENTITY() AS int);
                    """,
                    new
                    {
                        request.OficinaId,
                        request.Denominacion,
                        request.Estado,
                        UsuarioRegId = usuarioId,
                        FechaReg = fechaServidor,
                        CajeroId = cajeroId,
                    },
                    cancellationToken: ct)).ConfigureAwait(false);
            await UsuarioOficinaVinculoSql
                .UpsertAsync(
                    c,
                    transaction: null,
                    cajeroId ?? 0,
                    request.OficinaId,
                    activo: true,
                    ct)
                .ConfigureAwait(false);
            return new MaestroOperacionResponse(true, id, null);
        }

        var n = await c.ExecuteAsync(
            new CommandDefinition(
                """
                UPDATE CREDITO.Caja
                SET OficinaId = @OficinaId,
                    Denominacion = @Denominacion,
                    CajeroId = @CajeroId,
                    Estado = @Estado,
                    FechaMod = @FechaMod,
                    UsuarioModId = @UsuarioModId
                WHERE CajaId = @CajaId
                  AND (@EsCentral = 1 OR OficinaId = @OficinaSesion);
                """,
                new
                {
                    request.CajaId,
                    request.OficinaId,
                    CajeroId = cajeroId,
                    request.Estado,
                    request.Denominacion,
                    FechaMod = fechaServidor,
                    UsuarioModId = usuarioId,
                    EsCentral = esCentral ? 1 : 0,
                    OficinaSesion = oficinaSesion,
                },
                cancellationToken: ct)).ConfigureAwait(false);

        if (n < 1)
        {
            return new MaestroOperacionResponse(false, null, "Caja no encontrada.");
        }

        await UsuarioOficinaVinculoSql
            .UpsertAsync(
                c,
                transaction: null,
                cajeroId ?? 0,
                request.OficinaId,
                activo: true,
                ct)
            .ConfigureAwait(false);
        return new MaestroOperacionResponse(true, request.CajaId, null);
    }

    public async Task<MaestroOperacionResponse> ActivarAsync(
        int cajaId,
        int usuarioId,
        DateTime fechaServidor,
        int oficinaSesion,
        bool esCentral,
        CancellationToken ct = default)
    {
        Ensure();
        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);
        var n = await c.ExecuteAsync(
            new CommandDefinition(
                """
                UPDATE CREDITO.Caja
                SET Estado = CASE WHEN Estado = CAST(1 AS bit) THEN CAST(0 AS bit) ELSE CAST(1 AS bit) END,
                    FechaMod = @FechaMod,
                    UsuarioModId = @UsuarioModId
                WHERE CajaId = @CajaId
                  AND (@EsCentral = 1 OR OficinaId = @OficinaSesion);
                """,
                new
                {
                    CajaId = cajaId,
                    FechaMod = fechaServidor,
                    UsuarioModId = usuarioId,
                    EsCentral = esCentral ? 1 : 0,
                    OficinaSesion = oficinaSesion,
                },
                cancellationToken: ct)).ConfigureAwait(false);
        return n > 0
            ? new MaestroOperacionResponse(true, cajaId, null)
            : new MaestroOperacionResponse(false, null, "Caja no encontrada.");
    }

    public async Task<MaestroOperacionResponse> EliminarAsync(
        int cajaId,
        int oficinaSesion,
        bool esCentral,
        CancellationToken ct = default)
    {
        Ensure();
        if (cajaId < 1)
        {
            return new MaestroOperacionResponse(false, null, "Caja inválida.");
        }

        await using var c = new SqlConnection(_cs);
        await c.OpenAsync(ct).ConfigureAwait(false);

        var row = await c.QuerySingleOrDefaultAsync<CajaEliminarRow>(
            new CommandDefinition(
                """
                SELECT c.CajaId, c.IndAbierto, c.OficinaId
                FROM CREDITO.Caja AS c
                WHERE c.CajaId = @CajaId
                  AND (@EsCentral = 1 OR c.OficinaId = @OficinaSesion);
                """,
                new
                {
                    CajaId = cajaId,
                    EsCentral = esCentral ? 1 : 0,
                    OficinaSesion = oficinaSesion,
                },
                cancellationToken: ct)).ConfigureAwait(false);

        if (row is null || row.CajaId < 1)
        {
            return new MaestroOperacionResponse(false, null, "Caja no encontrada.");
        }

        if (row.IndAbierto)
        {
            return new MaestroOperacionResponse(
                false,
                null,
                "No se puede eliminar: la caja está abierta (asignada). Ciérrela o desasígnela primero.");
        }

        var diarios = await c.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(1) FROM CREDITO.CajaDiario WHERE CajaId = @CajaId;",
                new { CajaId = cajaId },
                cancellationToken: ct)).ConfigureAwait(false);
        if (diarios > 0)
        {
            return new MaestroOperacionResponse(
                false,
                null,
                "No se puede eliminar: la caja tiene historial de diarios. Desactívela si ya no se usa.");
        }

        var n = await c.ExecuteAsync(
            new CommandDefinition(
                """
                DELETE FROM CREDITO.Caja
                WHERE CajaId = @CajaId
                  AND IndAbierto = CAST(0 AS bit)
                  AND NOT EXISTS (
                      SELECT 1 FROM CREDITO.CajaDiario AS d WHERE d.CajaId = @CajaId)
                  AND (@EsCentral = 1 OR OficinaId = @OficinaSesion);
                """,
                new
                {
                    CajaId = cajaId,
                    EsCentral = esCentral ? 1 : 0,
                    OficinaSesion = oficinaSesion,
                },
                cancellationToken: ct)).ConfigureAwait(false);

        return n > 0
            ? new MaestroOperacionResponse(true, cajaId, null)
            : new MaestroOperacionResponse(false, null, "No se pudo eliminar la caja.");
    }

    private void Ensure()
    {
        if (string.IsNullOrWhiteSpace(_cs))
        {
            throw new InvalidOperationException(
                "Configure CreditoDatabase:ConnectionString (appsettings, variables de entorno o dotnet user-secrets).");
        }
    }

    private sealed class CajaEliminarRow
    {
        public int CajaId { get; init; }
        public bool IndAbierto { get; init; }
        public int OficinaId { get; init; }
    }
}
