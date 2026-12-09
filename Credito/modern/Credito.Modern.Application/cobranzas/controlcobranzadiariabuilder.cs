using System.Globalization;

namespace Credito.Modern.Application.Cobranzas;

public static class ControlCobranzaDiariaBuilder
{
    private static readonly CultureInfo EsPe = CultureInfo.GetCultureInfo("es-PE");
    private static readonly string[] Dias =
        ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

    public static ControlCobranzaDiariaResponse Build(
        IReadOnlyList<ControlCobranzaPlanPagoRow> rows,
        DateOnly fechaIni,
        DateOnly fechaFin,
        DateOnly fechaCorte,
        bool esCentral,
        int oficinaSesionId,
        int? oficinaFiltro,
        int? gestorFiltro,
        DateTimeOffset generadoEn)
    {
        if (fechaFin < fechaIni)
        {
            (fechaIni, fechaFin) = (fechaFin, fechaIni);
        }

        var corte = fechaCorte;
        if (corte < fechaIni) corte = fechaIni;
        if (corte > fechaFin) corte = fechaFin;

        var columnas = BuildColumnas(fechaIni, fechaFin);
        var porCredito = rows
            .GroupBy(r => r.CreditoId)
            .OrderBy(g => g.First().Cliente, StringComparer.OrdinalIgnoreCase)
            .ThenBy(g => g.Key)
            .ToList();

        var filas = new List<ControlCobranzaFilaDto>(porCredito.Count);
        var kpisProg = 0;
        var kpisCub = 0;
        var kpisPar = 0;
        var kpisSin = 0;
        var montoProg = 0m;
        var montoCub = 0m;
        var montoPen = 0m;
        var clientes = new HashSet<int>();

        var porAnalistaAcc = new Dictionary<int, AnalistaAcc>();

        foreach (var grupo in porCredito)
        {
            var head = grupo.First();
            clientes.Add(head.PersonaId);

            var cuotasPorDia = grupo
                .GroupBy(x => DateOnly.FromDateTime(x.FechaVencimiento))
                .ToDictionary(g => g.Key, g => g.OrderBy(x => x.Numero).First());

            var celdasEval = new List<(DateOnly Fecha, ControlCobranzaCeldaEstado Estado, ControlCobranzaCeldaDto Dto)>();
            decimal atraso = 0m;
            decimal cuotaRef = 0m;

            for (var d = fechaIni; d <= fechaFin; d = d.AddDays(1))
            {
                if (!cuotasPorDia.TryGetValue(d, out var pp))
                {
                    celdasEval.Add((
                        d,
                        ControlCobranzaCeldaEstado.Gris,
                        new ControlCobranzaCeldaDto(Iso(d), ControlCobranzaCelda.CodigoGris, null, null, null, null, null, null, null)));
                    continue;
                }

                if (cuotaRef <= 0m && pp.Cuota > 0m)
                {
                    cuotaRef = Round2(pp.Cuota);
                }

                // Congelar días ya cerrados en su propio cierre (req. gerencia).
                var diaAbierto = d == corte;
                var asOf = diaAbierto ? corte : d;

                var estado = ControlCobranzaCelda.Evaluar(
                    d,
                    asOf,
                    pp.Estado,
                    pp.Cuota,
                    pp.PagoCuota,
                    pp.FechaPagoCuota,
                    diaAbierto);

                var aplicadoAlCorte = AplicadoAlCorte(pp, asOf);
                var pendiente = ControlCobranzaCelda.PendienteCuota(pp.Cuota, aplicadoAlCorte);
                if (d <= corte && estado is ControlCobranzaCeldaEstado.Rojo
                        or ControlCobranzaCeldaEstado.Amarillo
                        or ControlCobranzaCeldaEstado.Pendiente)
                {
                    atraso += pendiente;
                }

                string? fechaPago = null;
                string? horaPago = null;
                if (pp.FechaPagoCuota is { } fp && DateOnly.FromDateTime(fp) <= asOf)
                {
                    fechaPago = Iso(DateOnly.FromDateTime(fp));
                    horaPago = fp.ToString("HH:mm:ss", CultureInfo.InvariantCulture);
                }

                var dto = new ControlCobranzaCeldaDto(
                    Iso(d),
                    ControlCobranzaCelda.ToCodigo(estado),
                    pp.PlanPagoId,
                    pp.Numero,
                    Round2(pp.Cuota),
                    Round2(aplicadoAlCorte),
                    Round2(pendiente),
                    fechaPago,
                    horaPago);

                celdasEval.Add((d, estado, dto));

                // KPIs y resumen por analista = solo el día de corte (tarjetas superiores).
                if (d != corte || estado == ControlCobranzaCeldaEstado.Gris)
                {
                    continue;
                }

                kpisProg++;
                montoProg += Round2(pp.Cuota);

                if (ControlCobranzaCelda.EsCubierta(estado))
                {
                    kpisCub++;
                    montoCub += Round2(aplicadoAlCorte);
                }
                else if (estado == ControlCobranzaCeldaEstado.Amarillo)
                {
                    kpisPar++;
                    montoCub += Round2(aplicadoAlCorte);
                    montoPen += pendiente;
                }
                else
                {
                    kpisSin++;
                    montoPen += pendiente;
                }

                if (!porAnalistaAcc.TryGetValue(head.GestorId, out var acc))
                {
                    acc = new AnalistaAcc(head.GestorId, head.Gestor);
                    porAnalistaAcc[head.GestorId] = acc;
                }

                acc.Programados++;
                acc.ProgramadoMonto += Round2(pp.Cuota);
                if (ControlCobranzaCelda.EsCubierta(estado))
                {
                    acc.Cubiertos++;
                    acc.CubiertoMonto += Round2(aplicadoAlCorte);
                }
                else if (estado == ControlCobranzaCeldaEstado.Amarillo)
                {
                    acc.Parciales++;
                    acc.CubiertoMonto += Round2(aplicadoAlCorte);
                    acc.PendienteMonto += pendiente;
                }
                else
                {
                    acc.SinPago++;
                    acc.PendienteMonto += pendiente;
                }
            }

            var secuencia = celdasEval
                .Select(c => (c.Fecha, c.Estado))
                .ToList();

            var rachaSinPago = ControlCobranzaCelda.CalcularRacha(
                secuencia, corte, ControlCobranzaCelda.EsSinPago);
            var rachaInc = ControlCobranzaCelda.CalcularRacha(
                secuencia, corte, ControlCobranzaCelda.EsIncumplimiento);

            filas.Add(new ControlCobranzaFilaDto(
                head.CreditoId,
                head.PersonaId,
                head.Cliente,
                head.Documento,
                head.OficinaId,
                head.Oficina,
                head.GestorId,
                head.Gestor,
                cuotaRef,
                Round2(atraso),
                rachaSinPago,
                rachaInc,
                celdasEval.Select(c => c.Dto).ToList()));
        }

        // Orden riesgo: mayor racha incumplimiento, mayor atraso.
        filas = filas
            .OrderByDescending(f => f.RachaIncumplimiento)
            .ThenByDescending(f => f.AtrasoAcumulado)
            .ThenBy(f => f.Cliente, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var efectividad = montoProg > 0m
            ? Round2(montoCub / montoProg * 100m)
            : (decimal?)null;

        var kpis = new ControlCobranzaKpisDto(
            kpisProg,
            kpisCub,
            kpisPar,
            kpisSin,
            Round2(montoProg),
            Round2(montoCub),
            Round2(montoPen),
            efectividad,
            filas.Count,
            clientes.Count);

        var analistas = porAnalistaAcc.Values
            .OrderByDescending(a => a.Programados)
            .ThenBy(a => a.Gestor, StringComparer.OrdinalIgnoreCase)
            .Select(a => new ControlCobranzaAnalistaDto(
                a.GestorId,
                a.Gestor,
                a.Programados,
                a.Cubiertos,
                a.Parciales,
                a.SinPago,
                Round2(a.ProgramadoMonto),
                Round2(a.CubiertoMonto),
                Round2(a.PendienteMonto),
                a.ProgramadoMonto > 0m
                    ? Round2(a.CubiertoMonto / a.ProgramadoMonto * 100m)
                    : null))
            .ToList();

        return new ControlCobranzaDiariaResponse(
            true,
            Iso(corte),
            Iso(fechaIni),
            Iso(fechaFin),
            // zzz = offset con colon (ISO). "xxx" no es especificador en .NET y salía literal → Invalid Date en SPA.
            generadoEn.ToOffset(TimeSpan.FromHours(-5)).ToString("yyyy-MM-dd'T'HH:mm:sszzz", CultureInfo.InvariantCulture),
            esCentral,
            oficinaSesionId,
            oficinaFiltro,
            gestorFiltro,
            kpis,
            analistas,
            columnas,
            filas,
            null);
    }

    public static IReadOnlyList<ControlCobranzaColumnaDto> BuildColumnas(DateOnly ini, DateOnly fin)
    {
        var list = new List<ControlCobranzaColumnaDto>();
        for (var d = ini; d <= fin; d = d.AddDays(1))
        {
            var dow = (int)d.DayOfWeek; // 0=Dom
            list.Add(new ControlCobranzaColumnaDto(
                Iso(d),
                Dias[dow],
                dow is >= 1 and <= 6));
        }

        return list;
    }

    private static decimal AplicadoAlCorte(ControlCobranzaPlanPagoRow pp, DateOnly corte)
    {
        if (pp.FechaPagoCuota is not { } fp)
        {
            return 0m;
        }

        if (DateOnly.FromDateTime(fp) > corte)
        {
            return 0m;
        }

        var aplicado = Round2(pp.PagoCuota ?? 0m);
        if (aplicado <= 0m
            && string.Equals(pp.Estado.Trim(), "PAG", StringComparison.OrdinalIgnoreCase))
        {
            return Round2(pp.Cuota);
        }

        return aplicado;
    }

    private static string Iso(DateOnly d) =>
        d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static decimal Round2(decimal v) =>
        Math.Round(v, 2, MidpointRounding.AwayFromZero);

    private sealed class AnalistaAcc(int gestorId, string? gestor)
    {
        public int GestorId { get; } = gestorId;
        public string? Gestor { get; } = gestor;
        public int Programados;
        public int Cubiertos;
        public int Parciales;
        public int SinPago;
        public decimal ProgramadoMonto;
        public decimal CubiertoMonto;
        public decimal PendienteMonto;
    }
}
