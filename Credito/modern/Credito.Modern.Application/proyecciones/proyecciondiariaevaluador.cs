using System.Globalization;

namespace Credito.Modern.Application.Proyecciones;

/// <summary>
/// Motor puro de evaluación de Proyecciones Diarias (sin dependencias de BD ni HTTP).
/// Regla de negocio:
/// - CUMPLE: MetaMonto/MetaOp definidas y alcanza ambas.
/// - PARCIAL: alcanza solo una de las metas definidas.
/// - NO_CUMPLE: no alcanza ninguna meta definida.
/// - SIN_META: MetaMonto == 0 y MetaOperaciones == 0.
/// </summary>
public static class ProyeccionDiariaEvaluador
{
    public static string ClasificarResultado(
        decimal metaMonto,
        decimal aprobadoMonto,
        int metaOperaciones,
        int aprobadoOperaciones)
    {
        var tieneMetaMonto = metaMonto > 0m;
        var tieneMetaOp = metaOperaciones > 0;

        if (!tieneMetaMonto && !tieneMetaOp)
        {
            return ProyeccionResultado.SinMeta;
        }

        if (tieneMetaMonto && tieneMetaOp)
        {
            var okMonto = aprobadoMonto >= metaMonto;
            var okOp = aprobadoOperaciones >= metaOperaciones;
            if (okMonto && okOp) return ProyeccionResultado.Cumple;
            if (okMonto || okOp) return ProyeccionResultado.Parcial;
            return ProyeccionResultado.NoCumple;
        }

        if (tieneMetaMonto)
        {
            return aprobadoMonto >= metaMonto
                ? ProyeccionResultado.Cumple
                : ProyeccionResultado.NoCumple;
        }

        return aprobadoOperaciones >= metaOperaciones
            ? ProyeccionResultado.Cumple
            : ProyeccionResultado.NoCumple;
    }

    public static decimal? CalcularPorcentaje(decimal real, decimal meta)
    {
        if (meta <= 0m) return null;
        return Math.Round((real / meta) * 100m, 1, MidpointRounding.AwayFromZero);
    }

    public static ProyeccionDiariaResponse Build(
        DateTime fecha,
        bool alcanceRed,
        bool esAdministrador,
        int oficinaSesionId,
        int? oficinaFiltroId,
        IReadOnlyList<ProyeccionAnalistaSeedRow> analistasSeed,
        IReadOnlyList<ProyeccionCabeceraRow> cabeceras,
        IReadOnlyList<ProyeccionDetalleRow> detalles,
        IReadOnlyList<CreditoAprobadoDiaRow> creditos,
        IReadOnlyList<ProyeccionHistorialItemDto> historial,
        DateTimeOffset generadoEn)
    {
        var oficinaPorId = new Dictionary<int, string>();
        foreach (var a in analistasSeed) oficinaPorId.TryAdd(a.OficinaId, a.Oficina);
        foreach (var c in cabeceras) oficinaPorId.TryAdd(c.OficinaId, c.Oficina);
        foreach (var cr in creditos) oficinaPorId.TryAdd(cr.OficinaId, cr.Oficina);

        var cabPorOficina = cabeceras.ToDictionary(c => c.OficinaId);
        var detPorClave = detalles.ToDictionary(d => (d.OficinaId, d.UsuarioId));
        var credPorClave = creditos
            .GroupBy(c => (c.OficinaId, c.UsuarioId))
            .ToDictionary(g => g.Key, g => g.OrderBy(x => x.FechaAprobacion).ToList());

        // Universo de (OficinaId, UsuarioId): catálogo activo + quien tenga meta + quien tenga aprobaciones.
        var analistaInfo = new Dictionary<(int OficinaId, int UsuarioId), (string Oficina, string Login, string Nombre)>();
        foreach (var a in analistasSeed)
        {
            analistaInfo[(a.OficinaId, a.UsuarioId)] = (
                a.Oficina,
                a.NombreUsuario,
                string.IsNullOrWhiteSpace(a.NombreCompleto) ? a.NombreUsuario : a.NombreCompleto.Trim());
        }

        foreach (var cr in creditos)
        {
            var key = (cr.OficinaId, cr.UsuarioId);
            if (!analistaInfo.ContainsKey(key))
            {
                analistaInfo[key] = (
                    cr.Oficina,
                    cr.NombreUsuario,
                    string.IsNullOrWhiteSpace(cr.AnalistaNombre) ? cr.NombreUsuario : cr.AnalistaNombre.Trim());
            }
        }

        foreach (var d in detalles)
        {
            var key = (d.OficinaId, d.UsuarioId);
            if (!analistaInfo.ContainsKey(key))
            {
                var nomOf = oficinaPorId.TryGetValue(d.OficinaId, out var o) ? o : $"Oficina {d.OficinaId}";
                var login = string.IsNullOrWhiteSpace(d.NombreUsuario) ? $"U{d.UsuarioId}" : d.NombreUsuario.Trim();
                var nombre = string.IsNullOrWhiteSpace(d.AnalistaNombre) ? login : d.AnalistaNombre.Trim();
                analistaInfo[key] = (nomOf, login, nombre);
            }
        }

        var filas = new List<ProyeccionAnalistaEvaluadoDto>(analistaInfo.Count);
        foreach (var (key, info) in analistaInfo)
        {
            detPorClave.TryGetValue(key, out var det);
            credPorClave.TryGetValue(key, out var creds);
            creds ??= [];

            var metaMonto = det?.MetaMonto ?? 0m;
            var metaOp = det?.MetaOperaciones ?? 0;
            var aprobMonto = Math.Round(creds.Sum(x => x.MontoCredito), 2, MidpointRounding.AwayFromZero);
            var aprobOp = creds.Count;

            var pctMonto = CalcularPorcentaje(aprobMonto, metaMonto);
            var pctOp = CalcularPorcentaje(aprobOp, metaOp);
            var resultado = ClasificarResultado(metaMonto, aprobMonto, metaOp, aprobOp);

            var credDtos = creds
                .Select(c => new CreditoAprobadoItemDto(
                    c.CreditoId,
                    c.PersonaId,
                    c.Cliente,
                    c.Documento,
                    c.MontoCredito,
                    c.MontoDesembolso,
                    c.Estado,
                    c.FechaAprobacion.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture)))
                .ToList();

            filas.Add(new ProyeccionAnalistaEvaluadoDto(
                key.OficinaId,
                info.Oficina,
                key.UsuarioId,
                info.Login,
                info.Nombre,
                metaMonto,
                aprobMonto,
                pctMonto,
                metaOp,
                aprobOp,
                pctOp,
                resultado,
                det?.VencidosMonto,
                det?.VencidosClientes,
                det?.RetomantesCantidad,
                det?.RetomantesMonto,
                det?.NuevosCantidad,
                det?.NuevosMonto,
                det?.Observacion,
                credDtos));
        }

        filas.Sort((a, b) =>
        {
            var cOf = a.OficinaId.CompareTo(b.OficinaId);
            if (cOf != 0) return cOf;
            // Analistas con meta o aprobaciones arriba, luego alfabético
            var aHas = (a.MetaMonto > 0 || a.MetaOperaciones > 0 || a.AprobadoOperaciones > 0) ? 0 : 1;
            var bHas = (b.MetaMonto > 0 || b.MetaOperaciones > 0 || b.AprobadoOperaciones > 0) ? 0 : 1;
            if (aHas != bHas) return aHas.CompareTo(bHas);
            return string.Compare(a.Analista, b.Analista, StringComparison.OrdinalIgnoreCase);
        });

        // Resumen por oficina
        var oficinasIds = oficinaPorId.Keys.OrderBy(id => id).ToList();
        var porOficina = new List<ProyeccionResumenOficinaDto>(oficinasIds.Count);
        foreach (var ofId in oficinasIds)
        {
            var fOf = filas.Where(f => f.OficinaId == ofId).ToList();
            cabPorOficina.TryGetValue(ofId, out var cab);
            var metaM = Math.Round(fOf.Sum(x => x.MetaMonto), 2, MidpointRounding.AwayFromZero);
            var aprobM = Math.Round(fOf.Sum(x => x.AprobadoMonto), 2, MidpointRounding.AwayFromZero);
            var metaO = fOf.Sum(x => x.MetaOperaciones);
            var aprobO = fOf.Sum(x => x.AprobadoOperaciones);

            porOficina.Add(new ProyeccionResumenOficinaDto(
                ofId,
                oficinaPorId[ofId],
                cab?.ProyeccionDiariaId,
                cab?.Estado ?? ProyeccionEstado.Abierta,
                cab?.ObservacionBrechas,
                cab?.UsuarioReg,
                FormatDt(cab?.FechaReg),
                cab?.UsuarioMod,
                FormatDt(cab?.FechaMod),
                cab?.UsuarioCierre,
                FormatDt(cab?.FechaCierre),
                metaM,
                aprobM,
                CalcularPorcentaje(aprobM, metaM),
                metaO,
                aprobO,
                CalcularPorcentaje(aprobO, metaO),
                fOf.Count(x => x.Resultado == ProyeccionResultado.Cumple),
                fOf.Count(x => x.Resultado == ProyeccionResultado.Parcial),
                fOf.Count(x => x.Resultado == ProyeccionResultado.NoCumple),
                fOf.Count(x => x.Resultado == ProyeccionResultado.SinMeta)));
        }

        var totMetaM = Math.Round(filas.Sum(x => x.MetaMonto), 2, MidpointRounding.AwayFromZero);
        var totAprobM = Math.Round(filas.Sum(x => x.AprobadoMonto), 2, MidpointRounding.AwayFromZero);
        var totMetaO = filas.Sum(x => x.MetaOperaciones);
        var totAprobO = filas.Sum(x => x.AprobadoOperaciones);

        var kpis = new ProyeccionKpisDto(
            totMetaM,
            totAprobM,
            CalcularPorcentaje(totAprobM, totMetaM),
            totMetaO,
            totAprobO,
            CalcularPorcentaje(totAprobO, totMetaO),
            filas.Count,
            filas.Count(x => x.Resultado == ProyeccionResultado.Cumple),
            filas.Count(x => x.Resultado == ProyeccionResultado.Parcial),
            filas.Count(x => x.Resultado == ProyeccionResultado.NoCumple),
            filas.Count(x => x.Resultado == ProyeccionResultado.SinMeta));

        var cabActiva = oficinaFiltroId is >= 1 && cabPorOficina.TryGetValue(oficinaFiltroId.Value, out var cSingle)
            ? cSingle
            : null;
        var estadoVista = cabActiva?.Estado ?? ProyeccionEstado.Abierta;
        var puedeEditarVista = oficinaFiltroId is >= 1
            && (estadoVista != ProyeccionEstado.Cerrada || esAdministrador);

        var titulo = oficinaFiltroId is >= 1
            ? (oficinaPorId.TryGetValue(oficinaFiltroId.Value, out var nom) ? nom : $"Oficina {oficinaFiltroId.Value}")
            : "Todas las sedes";

        return new ProyeccionDiariaResponse(
            fecha.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
            alcanceRed,
            oficinaSesionId,
            oficinaFiltroId,
            titulo,
            cabActiva?.ProyeccionDiariaId,
            estadoVista,
            puedeEditarVista,
            cabActiva?.ObservacionBrechas,
            cabActiva?.UsuarioReg,
            FormatDt(cabActiva?.FechaReg),
            cabActiva?.UsuarioMod,
            FormatDt(cabActiva?.FechaMod),
            cabActiva?.UsuarioCierre,
            FormatDt(cabActiva?.FechaCierre),
            generadoEn.ToString("yyyy-MM-dd'T'HH:mm:sszzz", CultureInfo.InvariantCulture),
            kpis,
            porOficina,
            filas,
            historial);
    }

    private static string? FormatDt(DateTime? dt) =>
        dt?.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture);
}
