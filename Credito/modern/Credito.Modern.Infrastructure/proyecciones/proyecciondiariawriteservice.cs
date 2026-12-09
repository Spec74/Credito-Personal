using System.Globalization;
using Credito.Modern.Application.Proyecciones;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.Proyecciones;

public sealed class ProyeccionDiariaWriteService(IOptions<SqlDatabaseOptions> options)
    : IProyeccionDiariaWriteService
{
    private readonly string _cs = options.Value.ConnectionString;

    public async Task<ProyeccionGuardarResponse> GuardarAsync(
        DateTime fecha,
        int oficinaId,
        int usuarioActorId,
        bool esAdministrador,
        string? observacionBrechas,
        IReadOnlyList<ProyeccionGuardarItemRequest> detalles,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        if (oficinaId < 1 || usuarioActorId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId), "Oficina y usuario deben ser válidos.");
        }

        var items = ValidarYNormalizar(detalles);
        var obsCab = string.IsNullOrWhiteSpace(observacionBrechas)
            ? null
            : observacionBrechas.Trim()[..Math.Min(observacionBrechas.Trim().Length, 1000)];

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);

        var oficinaActiva = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(1) FROM MAESTRO.Oficina WHERE OficinaId = @OficinaId AND Estado = CAST(1 AS bit);",
                new { OficinaId = oficinaId },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false);
        if (oficinaActiva == 0)
        {
            throw new ArgumentException($"La oficina {oficinaId} no existe o está inactiva.");
        }

        var existente = await conn.QueryFirstOrDefaultAsync<(int ProyeccionDiariaId, string Estado)>(
            new CommandDefinition(
                """
                SELECT ProyeccionDiariaId, Estado
                FROM CREDITO.ProyeccionDiaria WITH (UPDLOCK, HOLDLOCK)
                WHERE OficinaId = @OficinaId AND Fecha = @Fecha;
                """,
                new { OficinaId = oficinaId, Fecha = fecha.Date },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        int proyId;
        string estadoActual;
        string accion;

        if (existente.ProyeccionDiariaId > 0)
        {
            if (string.Equals(existente.Estado, ProyeccionEstado.Cerrada, StringComparison.OrdinalIgnoreCase)
                && !esAdministrador)
            {
                throw new InvalidOperationException(
                    "La proyección de esta fecha está cerrada/congelada. Solo un Administrador puede modificarla o reabrirla.");
            }

            proyId = existente.ProyeccionDiariaId;
            estadoActual = existente.Estado;
            accion = "MODIFICACION";

            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE CREDITO.ProyeccionDiaria
                    SET ObservacionBrechas = @Obs,
                        UsuarioModId = @UsuarioId,
                        FechaMod = dbo.ufnFecha()
                    WHERE ProyeccionDiariaId = @Id;
                    """,
                    new { Obs = obsCab, UsuarioId = usuarioActorId, Id = proyId },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }
        else
        {
            estadoActual = ProyeccionEstado.Abierta;
            accion = "REGISTRO";

            proyId = await conn.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.ProyeccionDiaria
                        (OficinaId, Fecha, Estado, ObservacionBrechas, UsuarioRegId, FechaReg)
                    OUTPUT INSERTED.ProyeccionDiariaId
                    VALUES
                        (@OficinaId, @Fecha, 'ABIERTA', @Obs, @UsuarioId, dbo.ufnFecha());
                    """,
                    new { OficinaId = oficinaId, Fecha = fecha.Date, Obs = obsCab, UsuarioId = usuarioActorId },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }

        // Verificar que los usuarios existan y pertenezcan a la oficina (o ya tengan historial/créditos en ella)
        var idsEnviados = items.Select(i => i.UsuarioId).Distinct().ToList();
        if (idsEnviados.Count > 0)
        {
            var validos = (await conn.QueryAsync<int>(
                new CommandDefinition(
                    """
                    SELECT u.UsuarioId
                    FROM MAESTRO.Usuario AS u
                    WHERE u.UsuarioId IN @Ids
                      AND (
                          EXISTS (SELECT 1 FROM MAESTRO.UsuarioOficina AS uo WHERE uo.UsuarioId = u.UsuarioId AND uo.OficinaId = @OficinaId)
                          OR EXISTS (SELECT 1 FROM CREDITO.ProyeccionDiariaDetalle AS pd WHERE pd.ProyeccionDiariaId = @ProyId AND pd.UsuarioId = u.UsuarioId)
                          OR EXISTS (SELECT 1 FROM CREDITO.Credito AS c WHERE c.UsuarioRegId = u.UsuarioId AND c.OficinaId = @OficinaId)
                      );
                    """,
                    new { Ids = idsEnviados, OficinaId = oficinaId, ProyId = proyId },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false)).ToHashSet();

            var faltantes = idsEnviados.Where(id => !validos.Contains(id)).ToList();
            if (faltantes.Count > 0)
            {
                throw new ArgumentException($"Usuario(s) no válidos o sin pertenencia a la oficina seleccionada: {string.Join(", ", faltantes)}.");
            }
        }

        foreach (var item in items)
        {
            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    MERGE CREDITO.ProyeccionDiariaDetalle AS target
                    USING (SELECT @ProyId AS ProyeccionDiariaId, @UsuarioId AS UsuarioId) AS src
                    ON target.ProyeccionDiariaId = src.ProyeccionDiariaId AND target.UsuarioId = src.UsuarioId
                    WHEN MATCHED THEN
                        UPDATE SET
                            MetaMonto = @MetaMonto,
                            MetaOperaciones = @MetaOperaciones,
                            VencidosMonto = @VencidosMonto,
                            VencidosClientes = @VencidosClientes,
                            RetomantesCantidad = @RetomantesCantidad,
                            RetomantesMonto = @RetomantesMonto,
                            NuevosCantidad = @NuevosCantidad,
                            NuevosMonto = @NuevosMonto,
                            Observacion = @Observacion
                    WHEN NOT MATCHED THEN
                        INSERT (
                            ProyeccionDiariaId, UsuarioId, MetaMonto, MetaOperaciones,
                            VencidosMonto, VencidosClientes, RetomantesCantidad, RetomantesMonto,
                            NuevosCantidad, NuevosMonto, Observacion)
                        VALUES (
                            @ProyId, @UsuarioId, @MetaMonto, @MetaOperaciones,
                            @VencidosMonto, @VencidosClientes, @RetomantesCantidad, @RetomantesMonto,
                            @NuevosCantidad, @NuevosMonto, @Observacion);
                    """,
                    new
                    {
                        ProyId = proyId,
                        item.UsuarioId,
                        item.MetaMonto,
                        item.MetaOperaciones,
                        item.VencidosMonto,
                        item.VencidosClientes,
                        item.RetomantesCantidad,
                        item.RetomantesMonto,
                        item.NuevosCantidad,
                        item.NuevosMonto,
                        item.Observacion,
                    },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }

        var conMeta = items.Count(i => i.MetaMonto > 0 || i.MetaOperaciones > 0);
        var totalMonto = items.Sum(i => i.MetaMonto);
        var totalOp = items.Sum(i => i.MetaOperaciones);
        var resumen = string.Format(
            CultureInfo.InvariantCulture,
            "{0} analista(s) con meta · Meta S/ {1:N2} · {2} op.",
            conMeta,
            totalMonto,
            totalOp);

        await InsertarHistorialAsync(conn, tx, proyId, accion, resumen, usuarioActorId, cancellationToken)
            .ConfigureAwait(false);

        await tx.CommitAsync(cancellationToken).ConfigureAwait(false);

        return new ProyeccionGuardarResponse(
            proyId,
            oficinaId,
            fecha.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            estadoActual,
            items.Count,
            accion == "REGISTRO" ? "Proyección diaria registrada." : "Proyección diaria actualizada.");
    }

    public async Task<ProyeccionGuardarResponse> CambiarEstadoAsync(
        DateTime fecha,
        int oficinaId,
        int usuarioActorId,
        bool esAdministrador,
        string nuevoEstado,
        string? motivo,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        var destino = (nuevoEstado ?? "").Trim().ToUpperInvariant();
        if (destino is not ProyeccionEstado.Abierta and not ProyeccionEstado.Cerrada)
        {
            throw new ArgumentException("Estado inválido. Use ABIERTA o CERRADA.");
        }

        if (destino == ProyeccionEstado.Abierta && !esAdministrador)
        {
            throw new UnauthorizedAccessException("Solo un Administrador puede reabrir una proyección cerrada.");
        }

        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);

        var row = await conn.QueryFirstOrDefaultAsync<(int ProyeccionDiariaId, string Estado)>(
            new CommandDefinition(
                """
                SELECT ProyeccionDiariaId, Estado
                FROM CREDITO.ProyeccionDiaria WITH (UPDLOCK, HOLDLOCK)
                WHERE OficinaId = @OficinaId AND Fecha = @Fecha;
                """,
                new { OficinaId = oficinaId, Fecha = fecha.Date },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (row.ProyeccionDiariaId < 1)
        {
            throw new KeyNotFoundException("Primero debe guardar la proyección del día antes de cerrarla.");
        }

        if (destino == ProyeccionEstado.Cerrada)
        {
            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE CREDITO.ProyeccionDiaria
                    SET Estado = 'CERRADA',
                        UsuarioCierreId = @UsuarioId,
                        FechaCierre = dbo.ufnFecha(),
                        UsuarioModId = @UsuarioId,
                        FechaMod = dbo.ufnFecha()
                    WHERE ProyeccionDiariaId = @Id;
                    """,
                    new { UsuarioId = usuarioActorId, Id = row.ProyeccionDiariaId },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }
        else
        {
            await conn.ExecuteAsync(
                new CommandDefinition(
                    """
                    UPDATE CREDITO.ProyeccionDiaria
                    SET Estado = 'ABIERTA',
                        UsuarioModId = @UsuarioId,
                        FechaMod = dbo.ufnFecha()
                    WHERE ProyeccionDiariaId = @Id;
                    """,
                    new { UsuarioId = usuarioActorId, Id = row.ProyeccionDiariaId },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }

        var detCount = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(*) FROM CREDITO.ProyeccionDiariaDetalle WHERE ProyeccionDiariaId = @Id;",
                new { Id = row.ProyeccionDiariaId },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        var accion = destino == ProyeccionEstado.Cerrada ? "CIERRE" : "REAPERTURA";
        var resumen = string.IsNullOrWhiteSpace(motivo)
            ? (destino == ProyeccionEstado.Cerrada ? "Proyección congelada para evaluación de la tarde." : "Proyección reabierta por Administrador.")
            : motivo.Trim()[..Math.Min(motivo.Trim().Length, 480)];

        await InsertarHistorialAsync(conn, tx, row.ProyeccionDiariaId, accion, resumen, usuarioActorId, cancellationToken)
            .ConfigureAwait(false);

        await tx.CommitAsync(cancellationToken).ConfigureAwait(false);

        return new ProyeccionGuardarResponse(
            row.ProyeccionDiariaId,
            oficinaId,
            fecha.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            destino,
            detCount,
            destino == ProyeccionEstado.Cerrada ? "Proyección cerrada y congelada." : "Proyección reabierta.");
    }

    public async Task<ProyeccionCopiarAnteriorResponse> CopiarDiaAnteriorAsync(
        DateTime fechaDestino,
        int oficinaId,
        int usuarioActorId,
        bool esAdministrador,
        CancellationToken cancellationToken = default)
    {
        Ensure();
        await using var conn = new SqlConnection(_cs);
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);

        var origen = await conn.QueryFirstOrDefaultAsync<(int ProyeccionDiariaId, DateTime Fecha)>(
            new CommandDefinition(
                """
                SELECT TOP (1) ProyeccionDiariaId, Fecha
                FROM CREDITO.ProyeccionDiaria
                WHERE OficinaId = @OficinaId AND Fecha < @FechaDestino
                ORDER BY Fecha DESC;
                """,
                new { OficinaId = oficinaId, FechaDestino = fechaDestino.Date },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (origen.ProyeccionDiariaId < 1)
        {
            throw new KeyNotFoundException("No existe una proyección anterior registrada para esta sede.");
        }

        var existente = await conn.QueryFirstOrDefaultAsync<(int ProyeccionDiariaId, string Estado)>(
            new CommandDefinition(
                """
                SELECT ProyeccionDiariaId, Estado
                FROM CREDITO.ProyeccionDiaria WITH (UPDLOCK, HOLDLOCK)
                WHERE OficinaId = @OficinaId AND Fecha = @FechaDestino;
                """,
                new { OficinaId = oficinaId, FechaDestino = fechaDestino.Date },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        if (existente.ProyeccionDiariaId > 0
            && string.Equals(existente.Estado, ProyeccionEstado.Cerrada, StringComparison.OrdinalIgnoreCase)
            && !esAdministrador)
        {
            throw new InvalidOperationException("La proyección destino está cerrada. Solo Administrador puede sobrescribirla.");
        }

        int destinoId;
        if (existente.ProyeccionDiariaId > 0)
        {
            destinoId = existente.ProyeccionDiariaId;
            await conn.ExecuteAsync(
                new CommandDefinition(
                    "UPDATE CREDITO.ProyeccionDiaria SET UsuarioModId = @UsuarioId, FechaMod = dbo.ufnFecha() WHERE ProyeccionDiariaId = @Id;",
                    new { UsuarioId = usuarioActorId, Id = destinoId },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }
        else
        {
            destinoId = await conn.ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    INSERT INTO CREDITO.ProyeccionDiaria (OficinaId, Fecha, Estado, UsuarioRegId, FechaReg)
                    OUTPUT INSERTED.ProyeccionDiariaId
                    VALUES (@OficinaId, @FechaDestino, 'ABIERTA', @UsuarioId, dbo.ufnFecha());
                    """,
                    new { OficinaId = oficinaId, FechaDestino = fechaDestino.Date, UsuarioId = usuarioActorId },
                    tx,
                    cancellationToken: cancellationToken)).ConfigureAwait(false);
        }

        var copiados = await conn.ExecuteAsync(
            new CommandDefinition(
                """
                MERGE CREDITO.ProyeccionDiariaDetalle AS target
                USING (
                    SELECT UsuarioId, MetaMonto, MetaOperaciones,
                           VencidosMonto, VencidosClientes, RetomantesCantidad, RetomantesMonto,
                           NuevosCantidad, NuevosMonto, Observacion
                    FROM CREDITO.ProyeccionDiariaDetalle
                    WHERE ProyeccionDiariaId = @OrigenId
                ) AS src
                ON target.ProyeccionDiariaId = @DestinoId AND target.UsuarioId = src.UsuarioId
                WHEN MATCHED THEN
                    UPDATE SET
                        MetaMonto = src.MetaMonto,
                        MetaOperaciones = src.MetaOperaciones,
                        VencidosMonto = src.VencidosMonto,
                        VencidosClientes = src.VencidosClientes,
                        RetomantesCantidad = src.RetomantesCantidad,
                        RetomantesMonto = src.RetomantesMonto,
                        NuevosCantidad = src.NuevosCantidad,
                        NuevosMonto = src.NuevosMonto,
                        Observacion = src.Observacion
                WHEN NOT MATCHED THEN
                    INSERT (
                        ProyeccionDiariaId, UsuarioId, MetaMonto, MetaOperaciones,
                        VencidosMonto, VencidosClientes, RetomantesCantidad, RetomantesMonto,
                        NuevosCantidad, NuevosMonto, Observacion)
                    VALUES (
                        @DestinoId, src.UsuarioId, src.MetaMonto, src.MetaOperaciones,
                        src.VencidosMonto, src.VencidosClientes, src.RetomantesCantidad, src.RetomantesMonto,
                        src.NuevosCantidad, src.NuevosMonto, src.Observacion);
                """,
                new { OrigenId = origen.ProyeccionDiariaId, DestinoId = destinoId },
                tx,
                cancellationToken: cancellationToken)).ConfigureAwait(false);

        var fechaOrigenIso = origen.Fecha.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        await InsertarHistorialAsync(
            conn,
            tx,
            destinoId,
            "COPIA_ANTERIOR",
            $"Copiado desde {fechaOrigenIso} ({copiados} analista(s)).",
            usuarioActorId,
            cancellationToken).ConfigureAwait(false);

        await tx.CommitAsync(cancellationToken).ConfigureAwait(false);

        return new ProyeccionCopiarAnteriorResponse(
            destinoId,
            fechaOrigenIso,
            copiados,
            $"Se copiaron {copiados} meta(s) desde el {origen.Fecha:dd/MM/yyyy}.");
    }

    private static List<ProyeccionGuardarItemRequest> ValidarYNormalizar(
        IReadOnlyList<ProyeccionGuardarItemRequest> detalles)
    {
        if (detalles is null || detalles.Count == 0)
        {
            throw new ArgumentException("Debe enviar al menos un analista en la proyección.");
        }

        var list = new List<ProyeccionGuardarItemRequest>(detalles.Count);
        var vistos = new HashSet<int>();
        foreach (var d in detalles)
        {
            if (d.UsuarioId < 1) throw new ArgumentException("UsuarioId inválido en detalle.");
            if (!vistos.Add(d.UsuarioId)) throw new ArgumentException($"Analista duplicado (UsuarioId={d.UsuarioId}).");
            if (d.MetaMonto < 0 || d.MetaOperaciones < 0)
                throw new ArgumentException("Las metas de monto y operaciones no pueden ser negativas.");
            if (d.VencidosMonto < 0 || d.VencidosClientes < 0
                || d.RetomantesCantidad < 0 || d.RetomantesMonto < 0
                || d.NuevosCantidad < 0 || d.NuevosMonto < 0)
            {
                throw new ArgumentException("Los campos opcionales no pueden ser negativos.");
            }

            var obs = string.IsNullOrWhiteSpace(d.Observacion)
                ? null
                : d.Observacion.Trim()[..Math.Min(d.Observacion.Trim().Length, 300)];

            list.Add(d with
            {
                MetaMonto = Math.Round(d.MetaMonto, 2, MidpointRounding.AwayFromZero),
                VencidosMonto = d.VencidosMonto.HasValue ? Math.Round(d.VencidosMonto.Value, 2, MidpointRounding.AwayFromZero) : null,
                RetomantesMonto = d.RetomantesMonto.HasValue ? Math.Round(d.RetomantesMonto.Value, 2, MidpointRounding.AwayFromZero) : null,
                NuevosMonto = d.NuevosMonto.HasValue ? Math.Round(d.NuevosMonto.Value, 2, MidpointRounding.AwayFromZero) : null,
                Observacion = obs,
            });
        }

        return list;
    }

    private static Task InsertarHistorialAsync(
        SqlConnection conn,
        SqlTransaction tx,
        int proyId,
        string accion,
        string resumen,
        int usuarioId,
        CancellationToken ct) =>
        conn.ExecuteAsync(
            new CommandDefinition(
                """
                INSERT INTO CREDITO.ProyeccionDiariaHistorial
                    (ProyeccionDiariaId, Accion, Resumen, UsuarioId, FechaReg)
                VALUES
                    (@ProyId, @Accion, @Resumen, @UsuarioId, dbo.ufnFecha());
                """,
                new { ProyId = proyId, Accion = accion, Resumen = resumen, UsuarioId = usuarioId },
                tx,
                cancellationToken: ct));

    private void Ensure()
    {
        if (string.IsNullOrWhiteSpace(_cs))
        {
            throw new InvalidOperationException("Configure CreditoDatabase:ConnectionString.");
        }
    }
}
