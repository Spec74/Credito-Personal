using System.Data;
using Credito.Modern.Application.MediosPago;
using Credito.Modern.Infrastructure.CreditoPlanes;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.MediosPago;

public sealed class OficinaMedioPagoService(IOptions<SqlDatabaseOptions> options) : IOficinaMedioPagoService
{
    private readonly string _cs =
        options.Value.ConnectionString
        ?? throw new InvalidOperationException("CreditoDatabase:ConnectionString no configurada.");

    private sealed class Row
    {
        public int OficinaMedioPagoId { get; init; }
        public int OficinaId { get; init; }
        public int? ParentOficinaMedioPagoId { get; init; }
        public short TipoPagoId { get; init; }
        public string Nombre { get; init; } = "";
        public string MarcaCodigo { get; init; } = "otro";
        public int Orden { get; init; }
        public bool Activo { get; init; }
        public bool EsDigital { get; init; }
        public bool UsaCelular { get; init; }
        public string? Telefono { get; init; }
        public bool UsaCuenta { get; init; }
        public string? NumeroCuenta { get; init; }
        public string? Cci { get; init; }
        public bool UsaQr { get; init; }
        public string? QrEmvPayload { get; init; }
        public string? QrNota { get; init; }
        public string? FamiliaCodigo { get; init; }
        public bool SoloCentral { get; init; }
    }

    public async Task<IReadOnlyList<OficinaMedioPagoDto>> ListByOficinaAsync(
        int oficinaId,
        bool incluirInactivos,
        bool soloRaices,
        CancellationToken cancellationToken)
    {
        if (oficinaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId));
        }

        await using var connection = new SqlConnection(_cs);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);

        // Multisucursal: cada oficina nueva recibe su catálogo base al primer acceso.
        await OficinaMedioPagoSeedSql
            .EnsureSemillaOficinaAsync(connection, transaction: null, oficinaId, cancellationToken)
            .ConfigureAwait(false);

        var rows = (
            await connection
                .QueryAsync<Row>(
                    new CommandDefinition(
                        """
                        SELECT
                            OficinaMedioPagoId, OficinaId, ParentOficinaMedioPagoId, TipoPagoId,
                            Nombre, MarcaCodigo, Orden, Activo, EsDigital,
                            UsaCelular, Telefono, UsaCuenta, NumeroCuenta, Cci,
                            UsaQr, QrEmvPayload, QrNota, FamiliaCodigo, SoloCentral
                        FROM CREDITO.OficinaMedioPago
                        WHERE OficinaId = @OficinaId
                          AND (@IncluirInactivos = 1 OR Activo = 1)
                        ORDER BY Orden, Nombre, OficinaMedioPagoId;
                        """,
                        new { OficinaId = oficinaId, IncluirInactivos = incluirInactivos },
                        cancellationToken: cancellationToken))
                .ConfigureAwait(false)
        ).ToList();

        var dtos = rows.Select(ToDto).ToList();
        var byParent = dtos
            .Where(d => d.ParentOficinaMedioPagoId is > 0)
            .GroupBy(d => d.ParentOficinaMedioPagoId!.Value)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<OficinaMedioPagoDto>)g.ToList());

        var roots = dtos
            .Where(d => d.ParentOficinaMedioPagoId is null or 0)
            .Select(d =>
                d with
                {
                    Variantes = byParent.TryGetValue(d.OficinaMedioPagoId, out var kids)
                        ? kids
                        : Array.Empty<OficinaMedioPagoDto>(),
                })
            .ToList();

        if (soloRaices)
        {
            return roots;
        }

        return dtos
            .Select(d =>
                d with
                {
                    Variantes = byParent.TryGetValue(d.OficinaMedioPagoId, out var kids)
                        ? kids
                        : Array.Empty<OficinaMedioPagoDto>(),
                })
            .ToList();
    }

    public async Task<OficinaMedioPagoOperacionResponse> GuardarAsync(
        GuardarOficinaMedioPagoRequest request,
        CancellationToken cancellationToken)
    {
        Validate(request);

        await using var connection = new SqlConnection(_cs);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);

        try
        {
            await OficinaMedioPagoSeedSql
                .EnsureSemillaOficinaAsync(
                    connection,
                    tx,
                    request.OficinaId,
                    cancellationToken)
                .ConfigureAwait(false);

            if (request.ParentOficinaMedioPagoId is > 0)
            {
                var parentOficina = await connection
                    .ExecuteScalarAsync<int?>(
                        new CommandDefinition(
                            """
                            SELECT OficinaId
                            FROM CREDITO.OficinaMedioPago
                            WHERE OficinaMedioPagoId = @ParentId;
                            """,
                            new { ParentId = request.ParentOficinaMedioPagoId.Value },
                            transaction: tx,
                            cancellationToken: cancellationToken))
                    .ConfigureAwait(false);

                if (parentOficina is null)
                {
                    throw new InvalidOperationException("La variante padre no existe.");
                }

                if (parentOficina.Value != request.OficinaId)
                {
                    throw new InvalidOperationException(
                        "La variante debe pertenecer a la misma sucursal que el medio padre.");
                }
            }

            short tipoPagoId = request.TipoPagoId ?? 0;
            if (request.OficinaMedioPagoId is null or < 1)
            {
                if (tipoPagoId < 1)
                {
                    if (!request.CrearTipoPagoCatalogo)
                    {
                        throw new InvalidOperationException(
                            "Indique TipoPagoId o active CrearTipoPagoCatalogo para medios nuevos.");
                    }

                    tipoPagoId = await AllocTipoPagoIdAsync(
                            connection,
                            (SqlTransaction)tx,
                            request.Nombre,
                            request.OficinaId,
                            request.SoloCentral,
                            cancellationToken)
                        .ConfigureAwait(false);
                }
                else
                {
                    var occupied = await connection
                        .ExecuteScalarAsync<int>(
                            new CommandDefinition(
                                """
                                SELECT COUNT(1)
                                FROM CREDITO.OficinaMedioPago
                                WHERE OficinaId = @OficinaId AND TipoPagoId = @TipoPagoId;
                                """,
                                new { request.OficinaId, TipoPagoId = tipoPagoId },
                                transaction: tx,
                                cancellationToken: cancellationToken))
                        .ConfigureAwait(false);

                    if (occupied > 0)
                    {
                        throw new InvalidOperationException(
                            $"La sucursal ya tiene un medio con TipoPagoId {tipoPagoId}.");
                    }

                    await RequireTipoPagoCatalogoPermitidoAsync(
                            connection,
                            (SqlTransaction)tx,
                            request.OficinaId,
                            tipoPagoId,
                            cancellationToken)
                        .ConfigureAwait(false);
                }

                if (request.SoloCentral)
                {
                    var esCentral = await EsOficinaCentralAsync(
                            connection,
                            (SqlTransaction)tx,
                            request.OficinaId,
                            cancellationToken)
                        .ConfigureAwait(false);
                    if (!esCentral)
                    {
                        throw new InvalidOperationException(
                            "Solo Central puede marcar un medio como SoloCentral.");
                    }
                }

                var newId = await connection
                    .ExecuteScalarAsync<int>(
                        new CommandDefinition(
                            """
                            INSERT INTO CREDITO.OficinaMedioPago (
                                OficinaId, ParentOficinaMedioPagoId, TipoPagoId, Nombre, MarcaCodigo, Orden, Activo,
                                EsDigital, UsaCelular, Telefono, UsaCuenta, NumeroCuenta, Cci,
                                UsaQr, QrEmvPayload, QrNota, FamiliaCodigo, SoloCentral
                            )
                            OUTPUT INSERTED.OficinaMedioPagoId
                            VALUES (
                                @OficinaId, @ParentOficinaMedioPagoId, @TipoPagoId, @Nombre, @MarcaCodigo, @Orden, @Activo,
                                @EsDigital, @UsaCelular, @Telefono, @UsaCuenta, @NumeroCuenta, @Cci,
                                @UsaQr, @QrEmvPayload, @QrNota, @FamiliaCodigo, @SoloCentral
                            );
                            """,
                            Bind(request, tipoPagoId),
                            transaction: tx,
                            cancellationToken: cancellationToken))
                    .ConfigureAwait(false);

                if (request.Activo)
                {
                    await EnsureBovedaCuentasAbiertasAsync(
                            connection,
                            (SqlTransaction)tx,
                            request.OficinaId,
                            tipoPagoId,
                            cancellationToken)
                        .ConfigureAwait(false);
                }

                await tx.CommitAsync(cancellationToken).ConfigureAwait(false);
                return new OficinaMedioPagoOperacionResponse(newId, tipoPagoId);
            }

            var existingTipo = await connection
                .ExecuteScalarAsync<short?>(
                    new CommandDefinition(
                        """
                        SELECT TipoPagoId
                        FROM CREDITO.OficinaMedioPago
                        WHERE OficinaMedioPagoId = @Id AND OficinaId = @OficinaId;
                        """,
                        new { Id = request.OficinaMedioPagoId.Value, request.OficinaId },
                        transaction: tx,
                        cancellationToken: cancellationToken))
                .ConfigureAwait(false);

            if (existingTipo is null)
            {
                throw new InvalidOperationException("Medio de pago no encontrado en la oficina.");
            }

            // TipoPagoId del ledger no se mueve entre oficinas ni se renombra el catálogo global.
            tipoPagoId = existingTipo.Value;

            var affected = await connection
                .ExecuteAsync(
                    new CommandDefinition(
                        """
                        UPDATE CREDITO.OficinaMedioPago
                        SET
                            ParentOficinaMedioPagoId = @ParentOficinaMedioPagoId,
                            Nombre = @Nombre,
                            MarcaCodigo = @MarcaCodigo,
                            Orden = @Orden,
                            Activo = @Activo,
                            EsDigital = @EsDigital,
                            UsaCelular = @UsaCelular,
                            Telefono = @Telefono,
                            UsaCuenta = @UsaCuenta,
                            NumeroCuenta = @NumeroCuenta,
                            Cci = @Cci,
                            UsaQr = @UsaQr,
                            QrEmvPayload = @QrEmvPayload,
                            QrNota = @QrNota,
                            FamiliaCodigo = @FamiliaCodigo,
                            SoloCentral = @SoloCentral,
                            UpdatedAtUtc = SYSUTCDATETIME()
                        WHERE OficinaMedioPagoId = @OficinaMedioPagoId
                          AND OficinaId = @OficinaId;
                        """,
                        Bind(request, tipoPagoId, request.OficinaMedioPagoId),
                        transaction: tx,
                        cancellationToken: cancellationToken))
                .ConfigureAwait(false);

            if (affected != 1)
            {
                throw new InvalidOperationException("No se pudo actualizar el medio de pago.");
            }

            if (request.Activo)
            {
                await EnsureBovedaCuentasAbiertasAsync(
                        connection,
                        (SqlTransaction)tx,
                        request.OficinaId,
                        tipoPagoId,
                        cancellationToken)
                    .ConfigureAwait(false);
            }

            await tx.CommitAsync(cancellationToken).ConfigureAwait(false);
            return new OficinaMedioPagoOperacionResponse(request.OficinaMedioPagoId.Value, tipoPagoId);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }

    public async Task<OficinaMedioPagoOperacionResponse> SetActivoAsync(
        int oficinaMedioPagoId,
        int oficinaId,
        bool activo,
        CancellationToken cancellationToken)
    {
        if (oficinaMedioPagoId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaMedioPagoId));
        }

        if (oficinaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId));
        }

        await using var connection = new SqlConnection(_cs);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);

        try
        {
            var tipoPagoId = await connection
                .ExecuteScalarAsync<short?>(
                    new CommandDefinition(
                        """
                        UPDATE CREDITO.OficinaMedioPago
                        SET Activo = @Activo, UpdatedAtUtc = SYSUTCDATETIME()
                        OUTPUT INSERTED.TipoPagoId
                        WHERE OficinaMedioPagoId = @Id
                          AND OficinaId = @OficinaId;
                        """,
                        new { Id = oficinaMedioPagoId, OficinaId = oficinaId, Activo = activo },
                        transaction: tx,
                        cancellationToken: cancellationToken))
                .ConfigureAwait(false);

            if (tipoPagoId is null)
            {
                throw new InvalidOperationException("Medio de pago no encontrado en la oficina.");
            }

            if (activo)
            {
                await EnsureBovedaCuentasAbiertasAsync(
                        connection,
                        (SqlTransaction)tx,
                        oficinaId,
                        tipoPagoId.Value,
                        cancellationToken)
                    .ConfigureAwait(false);
            }

            await tx.CommitAsync(cancellationToken).ConfigureAwait(false);
            return new OficinaMedioPagoOperacionResponse(oficinaMedioPagoId, tipoPagoId.Value);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }

    public async Task EliminarAsync(
        int oficinaMedioPagoId,
        int oficinaId,
        CancellationToken cancellationToken)
    {
        if (oficinaMedioPagoId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaMedioPagoId));
        }

        if (oficinaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId));
        }

        await using var connection = new SqlConnection(_cs);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        await using var tx = await connection.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);

        try
        {
            var row = await connection
                .QueryFirstOrDefaultAsync<(short TipoPagoId, int? ParentOficinaMedioPagoId)>(
                    new CommandDefinition(
                        """
                        SELECT TipoPagoId, ParentOficinaMedioPagoId
                        FROM CREDITO.OficinaMedioPago
                        WHERE OficinaMedioPagoId = @Id AND OficinaId = @OficinaId;
                        """,
                        new { Id = oficinaMedioPagoId, OficinaId = oficinaId },
                        transaction: tx,
                        cancellationToken: cancellationToken))
                .ConfigureAwait(false);

            if (row.TipoPagoId < 1)
            {
                throw new InvalidOperationException("Medio de pago no encontrado en la oficina.");
            }

            var tipoPagoId = row.TipoPagoId;
            var parentId = row.ParentOficinaMedioPagoId;

            // Cuentas canónicas de bóveda (1–13): solo desactivar, no borrar.
            if (tipoPagoId is >= 1 and <= 13 && parentId is null or 0)
            {
                throw new InvalidOperationException(
                    "Las cuentas canónicas de bóveda no se eliminan. Desactívelas si no las usa.");
            }

            var hijos = await connection
                .ExecuteScalarAsync<int>(
                    new CommandDefinition(
                        """
                        SELECT COUNT(1)
                        FROM CREDITO.OficinaMedioPago
                        WHERE ParentOficinaMedioPagoId = @Id AND OficinaId = @OficinaId;
                        """,
                        new { Id = oficinaMedioPagoId, OficinaId = oficinaId },
                        transaction: tx,
                        cancellationToken: cancellationToken))
                .ConfigureAwait(false);

            if (hijos > 0)
            {
                throw new InvalidOperationException(
                    "Elimine o reasigne primero las variantes hijas de este medio.");
            }

            var saldo = await SumSaldoMedioOficinaAsync(
                    connection,
                    (SqlTransaction)tx,
                    oficinaId,
                    tipoPagoId,
                    cancellationToken)
                .ConfigureAwait(false);

            if (Math.Abs(saldo) > 0.005m)
            {
                throw new InvalidOperationException(
                    $"No se puede eliminar: hay saldo S/ {saldo:N2} en bóveda para este medio. " +
                    "Transfiera o liquide el saldo y vuelva a intentar (o desactívelo).");
            }

            await connection
                .ExecuteAsync(
                    new CommandDefinition(
                        """
                        DELETE FROM CREDITO.OficinaMedioPago
                        WHERE OficinaMedioPagoId = @Id AND OficinaId = @OficinaId;
                        """,
                        new { Id = oficinaMedioPagoId, OficinaId = oficinaId },
                        transaction: tx,
                        cancellationToken: cancellationToken))
                .ConfigureAwait(false);

            // Marca catálogo propio de la sede como OBSOLETO si nadie más lo usa.
            if (tipoPagoId > 13)
            {
                await connection
                    .ExecuteAsync(
                        new CommandDefinition(
                            """
                            IF NOT EXISTS (
                                SELECT 1 FROM CREDITO.OficinaMedioPago WHERE TipoPagoId = @TipoPagoId)
                            AND EXISTS (
                                SELECT 1 FROM MAESTRO.ValorTabla
                                WHERE TablaId = 13 AND ItemId = @TipoPagoId
                                  AND (DesCorta = CONCAT('OFI:', @OficinaId) OR DesCorta = 'CENTRAL'))
                            BEGIN
                                UPDATE MAESTRO.ValorTabla
                                SET DesCorta = 'OBSOLETO'
                                WHERE TablaId = 13 AND ItemId = @TipoPagoId;
                            END
                            """,
                            new { TipoPagoId = tipoPagoId, OficinaId = oficinaId },
                            transaction: tx,
                            cancellationToken: cancellationToken))
                    .ConfigureAwait(false);
            }

            await tx.CommitAsync(cancellationToken).ConfigureAwait(false);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }

    /// <summary>
    /// Abre BovedaCuenta en bóvedas abiertas de la oficina al activar/crear un medio.
    /// Paridad con EnsureBovedaCuenta de movimientos: SI cabecera → efectivo si no había cuentas.
    /// No borra al desactivar (historial / saldos previos).
    /// </summary>
    private static async Task EnsureBovedaCuentasAbiertasAsync(
        SqlConnection connection,
        SqlTransaction tx,
        int oficinaId,
        short tipoPagoId,
        CancellationToken cancellationToken)
    {
        await connection
            .ExecuteAsync(
                new CommandDefinition(
                    """
                    DECLARE @BovedaId int, @SiCab decimal(16, 2);

                    DECLARE cur CURSOR LOCAL FAST_FORWARD FOR
                    SELECT b.BovedaId, b.SaldoInicial
                    FROM CREDITO.Boveda AS b
                    WHERE b.OficinaId = @OficinaId
                      AND b.IndCierre = CAST(0 AS bit);

                    OPEN cur;
                    FETCH NEXT FROM cur INTO @BovedaId, @SiCab;
                    WHILE @@FETCH_STATUS = 0
                    BEGIN
                        IF NOT EXISTS (
                            SELECT 1 FROM CREDITO.BovedaCuenta
                            WHERE BovedaId = @BovedaId AND TipoPagoId = @TipoPagoId)
                        BEGIN
                            IF NOT EXISTS (SELECT 1 FROM CREDITO.BovedaCuenta WHERE BovedaId = @BovedaId)
                            BEGIN
                                IF @TipoPagoId = 1
                                    INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
                                    VALUES (@BovedaId, 1, @SiCab);
                                ELSE
                                BEGIN
                                    INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
                                    VALUES (@BovedaId, 1, @SiCab);
                                    INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
                                    VALUES (@BovedaId, @TipoPagoId, CAST(0 AS decimal(16, 2)));
                                END
                            END
                            ELSE
                                INSERT INTO CREDITO.BovedaCuenta (BovedaId, TipoPagoId, SaldoInicial)
                                VALUES (@BovedaId, @TipoPagoId, CAST(0 AS decimal(16, 2)));
                        END

                        FETCH NEXT FROM cur INTO @BovedaId, @SiCab;
                    END
                    CLOSE cur;
                    DEALLOCATE cur;
                    """,
                    new { OficinaId = oficinaId, TipoPagoId = tipoPagoId },
                    transaction: tx,
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);
    }

    public async Task<string?> ValidateMedioActivoAsync(
        int oficinaId,
        int tipoPagoId,
        CancellationToken cancellationToken,
        string fieldName = "tipoPagoId")
    {
        if (oficinaId < 1 || tipoPagoId < 1)
        {
            return $"{fieldName}: oficina/medio inválido.";
        }

        await using var connection = new SqlConnection(_cs);
        await connection.OpenAsync(cancellationToken).ConfigureAwait(false);
        return await TipoPagoOficinaSql
            .RequireMedioActivoEnOficinaAsync(
                connection,
                oficinaId,
                tipoPagoId,
                cancellationToken,
                fieldName: fieldName)
            .ConfigureAwait(false);
    }

    private static async Task<short> AllocTipoPagoIdAsync(
        SqlConnection connection,
        SqlTransaction tx,
        string nombre,
        int oficinaId,
        bool soloCentral,
        CancellationToken cancellationToken)
    {
        if (soloCentral)
        {
            var esCentral = await EsOficinaCentralAsync(connection, tx, oficinaId, cancellationToken)
                .ConfigureAwait(false);
            if (!esCentral)
            {
                throw new InvalidOperationException(
                    "Solo Central puede crear tipos de catálogo con bandera SoloCentral.");
            }
        }

        var next = await connection
            .ExecuteScalarAsync<int>(
                new CommandDefinition(
                    """
                    SELECT ISNULL(MAX(ItemId), 13) + 1
                    FROM MAESTRO.ValorTabla
                    WHERE TablaId = 13;
                    """,
                    transaction: tx,
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);

        if (next > short.MaxValue)
        {
            throw new InvalidOperationException("No hay ItemId disponible en ValorTabla (13).");
        }

        // DesCorta marca el Item como propio de una oficina: no contamina chips de otras sedes.
        var desCorta = soloCentral ? "CENTRAL" : $"OFI:{oficinaId}";

        await connection
            .ExecuteAsync(
                new CommandDefinition(
                    """
                    INSERT INTO MAESTRO.ValorTabla (TablaId, ItemId, Denominacion, DesCorta, Valor)
                    VALUES (13, @ItemId, @Nombre, @DesCorta, NULL);
                    """,
                    new
                    {
                        ItemId = (short)next,
                        Nombre = nombre.Trim(),
                        DesCorta = desCorta,
                    },
                    transaction: tx,
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);

        return (short)next;
    }

    /// <summary>
    /// Paridad FE <c>esMarcaTipoPagoCatalogo</c>: no reutilizar CENTRAL / OFI:ajena / OBSOLETO.
    /// </summary>
    private static async Task RequireTipoPagoCatalogoPermitidoAsync(
        SqlConnection connection,
        SqlTransaction tx,
        int oficinaId,
        short tipoPagoId,
        CancellationToken cancellationToken)
    {
        var meta = await connection
            .QueryFirstOrDefaultAsync<(string? Denominacion, string? DesCorta)>(
                new CommandDefinition(
                    """
                    SELECT Denominacion, DesCorta
                    FROM MAESTRO.ValorTabla
                    WHERE TablaId = 13 AND ItemId = @TipoPagoId;
                    """,
                    new { TipoPagoId = tipoPagoId },
                    transaction: tx,
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);

        if (string.IsNullOrWhiteSpace(meta.Denominacion))
        {
            throw new InvalidOperationException($"TipoPagoId {tipoPagoId} no existe en el catálogo.");
        }

        var dc = (meta.DesCorta ?? string.Empty).Trim().ToUpperInvariant();
        if (dc == "OBSOLETO")
        {
            throw new InvalidOperationException("Ese tipo de pago está marcado OBSOLETO y no se puede reutilizar.");
        }

        var esCentral = await EsOficinaCentralAsync(connection, tx, oficinaId, cancellationToken)
            .ConfigureAwait(false);

        if (!esCentral && dc == "CENTRAL")
        {
            throw new InvalidOperationException(
                "Ese medio pertenece al catálogo de Central. Cree una variante propia de su sucursal.");
        }

        if (dc.StartsWith("OFI:", StringComparison.Ordinal))
        {
            var expected = $"OFI:{oficinaId}";
            if (!string.Equals(dc, expected, StringComparison.Ordinal))
            {
                throw new InvalidOperationException(
                    "Ese tipo de pago pertenece a otra sucursal. Cada sede configura sus propios medios.");
            }
        }
    }

    private static async Task<bool> EsOficinaCentralAsync(
        SqlConnection connection,
        SqlTransaction tx,
        int oficinaId,
        CancellationToken cancellationToken)
    {
        var flag = await connection
            .ExecuteScalarAsync<bool?>(
                new CommandDefinition(
                    """
                    SELECT CAST(ISNULL(IndPrincipal, 0) AS bit)
                    FROM MAESTRO.Oficina
                    WHERE OficinaId = @OficinaId;
                    """,
                    new { OficinaId = oficinaId },
                    transaction: tx,
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);
        return flag == true;
    }

    private static async Task<decimal> SumSaldoMedioOficinaAsync(
        SqlConnection connection,
        SqlTransaction tx,
        int oficinaId,
        short tipoPagoId,
        CancellationToken cancellationToken)
    {
        return await connection
            .ExecuteScalarAsync<decimal>(
                new CommandDefinition(
                    """
                    DECLARE @Total decimal(16, 2) = 0;
                    DECLARE @BovedaId int;

                    DECLARE cur CURSOR LOCAL FAST_FORWARD FOR
                    SELECT BovedaId FROM CREDITO.Boveda WHERE OficinaId = @OficinaId;

                    OPEN cur;
                    FETCH NEXT FROM cur INTO @BovedaId;
                    WHILE @@FETCH_STATUS = 0
                    BEGIN
                        DECLARE @HayCuentas bit = CASE
                            WHEN EXISTS (SELECT 1 FROM CREDITO.BovedaCuenta WHERE BovedaId = @BovedaId)
                            THEN 1 ELSE 0 END;
                        DECLARE @SiMedio decimal(16, 2) = ISNULL((
                            SELECT SaldoInicial
                            FROM CREDITO.BovedaCuenta
                            WHERE BovedaId = @BovedaId AND TipoPagoId = @TipoPagoId), 0);
                        IF @HayCuentas = 0 AND @TipoPagoId = 1
                            SET @SiMedio = ISNULL((
                                SELECT SaldoInicial FROM CREDITO.Boveda WHERE BovedaId = @BovedaId), 0);
                        DECLARE @Neto decimal(16, 2) = ISNULL((
                            SELECT SUM(IIF(IndEntrada = 1, Importe, -Importe))
                            FROM CREDITO.BovedaMov
                            WHERE BovedaId = @BovedaId
                              AND Estado = 1
                              AND TipoPagoId = @TipoPagoId), 0);
                        SET @Total = @Total + ROUND(@SiMedio + @Neto, 2);
                        FETCH NEXT FROM cur INTO @BovedaId;
                    END
                    CLOSE cur; DEALLOCATE cur;
                    SELECT CAST(@Total AS decimal(16, 2));
                    """,
                    new { OficinaId = oficinaId, TipoPagoId = tipoPagoId },
                    transaction: tx,
                    cancellationToken: cancellationToken))
            .ConfigureAwait(false);
    }

    private static object Bind(
        GuardarOficinaMedioPagoRequest request,
        short tipoPagoId,
        int? oficinaMedioPagoId = null) =>
        new
        {
            OficinaMedioPagoId = oficinaMedioPagoId,
            request.OficinaId,
            request.ParentOficinaMedioPagoId,
            TipoPagoId = tipoPagoId,
            Nombre = request.Nombre.Trim(),
            MarcaCodigo = string.IsNullOrWhiteSpace(request.MarcaCodigo)
                ? "otro"
                : request.MarcaCodigo.Trim().ToLowerInvariant(),
            request.Orden,
            request.Activo,
            request.EsDigital,
            request.UsaCelular,
            Telefono = NormalizePhone(request.Telefono),
            request.UsaCuenta,
            NumeroCuenta = NullIfWhite(request.NumeroCuenta),
            Cci = NullIfWhite(request.Cci),
            request.UsaQr,
            QrEmvPayload = NullIfWhite(request.QrEmvPayload),
            QrNota = NullIfWhite(request.QrNota),
            FamiliaCodigo = NullIfWhite(request.FamiliaCodigo)?.ToUpperInvariant(),
            request.SoloCentral,
        };

    private static void Validate(GuardarOficinaMedioPagoRequest request)
    {
        if (request.OficinaId < 1)
        {
            throw new ArgumentException("OficinaId inválida.");
        }

        if (string.IsNullOrWhiteSpace(request.Nombre) || request.Nombre.Trim().Length > 80)
        {
            throw new ArgumentException("Nombre obligatorio (máx. 80).");
        }

        // Configuración progresiva: flags sin dato aún están permitidos (cobro avisa si falta).
        if (!string.IsNullOrWhiteSpace(request.Telefono) && NormalizePhone(request.Telefono) is null)
        {
            throw new ArgumentException("Teléfono inválido: use 9 dígitos (ej. 9XXXXXXXX).");
        }

        if (!string.IsNullOrWhiteSpace(request.Cci))
        {
            var cciDigits = new string(request.Cci.Where(char.IsDigit).ToArray());
            if (cciDigits.Length is not (0 or 20))
            {
                throw new ArgumentException("CCI debe tener 20 dígitos.");
            }
        }
    }

    private static string? NormalizePhone(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        var digits = new string(raw.Where(char.IsDigit).ToArray());
        if (digits.StartsWith("51", StringComparison.Ordinal) && digits.Length == 11)
        {
            digits = digits[2..];
        }

        return digits.Length == 9 ? digits : null;
    }

    private static string? NullIfWhite(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static OficinaMedioPagoDto ToDto(Row r) =>
        new(
            r.OficinaMedioPagoId,
            r.OficinaId,
            r.ParentOficinaMedioPagoId,
            r.TipoPagoId,
            r.Nombre,
            r.MarcaCodigo,
            r.Orden,
            r.Activo,
            r.EsDigital,
            r.UsaCelular,
            r.Telefono,
            r.UsaCuenta,
            r.NumeroCuenta,
            r.Cci,
            r.UsaQr,
            r.QrEmvPayload,
            r.QrNota,
            r.FamiliaCodigo,
            r.SoloCentral,
            Array.Empty<OficinaMedioPagoDto>());
}
