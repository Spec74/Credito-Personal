using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Credito.Modern.Application.Menus;

/// <summary>
/// Resuelve la ruta SPA canónica de un ítem de menú a partir de URL/etiqueta/módulo del maestro.
/// Fuente única de verdad para <see cref="MenuItemDto.Ruta"/> (el FE no debe reinterpretar MVC).
/// </summary>
public static class MenuSpaPathResolver
{
    private static readonly (Regex Match, string SpaPath)[] UrlRules =
    [
        (Rx("^/home/index$"), "/inicio"),
        (Rx("^/home$"), "/inicio"),
        (Rx("^/home/login$"), "/login"),
        (Rx("/dashboard/(admin|gestor)"), "/inicio"),
        (Rx("^/dashboard(/index)?$"), "/inicio"),
        (Rx("^/administracion$"), "/admin"),
        (Rx("^/tesoreria$"), "/tesoreria"),
        (Rx("/entrada(/index)?$"), "/almacen"),
        (Rx("/salida(/index)?$"), "/almacen/salida"),
        (Rx("/transferencia(/index)?$"), "/almacen/transferencia"),
        // Reportes legacy ANTES de maestros (evita que /Reporte/Almacen caiga en /maestros/almacenes).
        (Rx("/reporte/credito$"), "/reportes/credito"),
        (Rx("/reporte/almacen$"), "/reportes/almacen"),
        (Rx("/reporte/cobranzapagos$"), "/reportes/cobranza"),
        (Rx("/reporte/venta$"), "/reportes/venta"),
        (Rx("^/marca(/index)?$"), "/maestros/marcas"),
        (Rx("/mediospago(/index)?$"), "/maestros/medios-pago"),
        (Rx("^/mediospago$"), "/maestros/medios-pago"),
        (Rx("^/modelo(/index)?$"), "/maestros/modelos"),
        (Rx("^/tipoarticulo(/index)?$"), "/maestros/tipos-articulo"),
        (Rx("^/articulo(/index)?$"), "/maestros/articulos"),
        (Rx("^/almacen(/index)?$"), "/maestros/almacenes"),
        (Rx("/ventarapida(/index)?$"), "/ventas/venta-rapida"),
        (Rx("/canjearpuntos(/index)?$"), "/ventas/canjear-puntos"),
        (Rx("/ordenventa/ordenesventa"), "/ventas/orden-venta"),
        (Rx("/ordenventa(/index)?$"), "/ventas/orden-venta"),
        (Rx("morosidadempresa|/informes/morosos|^/?morosos$"), "/informes/morosos"),
        (Rx("cierregerencial|/informes/cierre-gerencial"), "/informes/cierre-gerencial"),
        (Rx("reporteavanceventa|rentabilidadventa"), "/informes/rentabilidad-venta"),
        (Rx("/listaprecio/consulta"), "/ventas/informe-lista-precios"),
        (Rx("^/listaprecio(/index)?$"), "/ventas/lista-precios"),
        (Rx("reportelistaprecio|listaprecioinforme"), "/ventas/informe-lista-precios"),
        (Rx("reportekardex|generarkardex"), "/almacen/kardex"),
        (Rx("^/entrada(/index)?$"), "/almacen"),
        (Rx("^/salida(/index)?$"), "/almacen"),
        (Rx("^/transferencia(/index)?$"), "/almacen"),
        (Rx("reporteaval|rptaval|avalpersona"), "/informes/aval-persona"),
        (Rx("reportecentrarriegotxt|centralriesgo"), "/informes/central-riesgo"),
        (Rx("/cliente(/index)?$"), "/clientes"),
        (Rx("^/cliente/mantener"), "/clientes"),
        (Rx("^/oficina(/index)?$"), "/mantenimiento/oficinas"),
        (Rx("^/usuario(/index)?$"), "/admin/usuarios"),
        (Rx("^/rol(/index)?$"), "/admin/roles"),
        (Rx("^/comision(/index)?$"), "/admin/comisiones"),
        (Rx("^/informes?$"), "/informes"),
        (Rx("^/tareas(/index)?$"), "/credito/tareas"),
        (Rx("^/credito/tareas"), "/credito/tareas"),
        (Rx("/condonacion(/index)?$"), "/credito/condonaciones"),
        (Rx("/credito/creditos"), "/credito/consulta"),
        (Rx("^/credito$"), "/credito"),
        (Rx("^/caja/asignar"), "/caja/asignar"),
        (Rx("^/caja/cobro-bloque"), "/caja/cobro"),
        (Rx("^/caja/cobro$"), "/caja/cobro"),
        (Rx("^/caja/diario"), "/caja/diario"),
        (Rx("reportestock(?!anulado)"), "/informes/reporte-stock"),
        (Rx("reportestockanulado|stockanulado"), "/informes/stock-anulados"),
        (Rx("listarsaldocartera|saldo-cartera"), "/informes/saldo-cartera"),
        (Rx("/credito/cajadiario"), "/caja/diario"),
        (Rx("^/caja(/index)?$"), "/mantenimiento/cajas"),
        (Rx("/cajadiario(/index)?$"), "/caja/diario"),
        (Rx("/verificarpagos(/index)?$"), "/caja/verificar-pagos"),
        (Rx("/saldos(/index)?$"), "/caja/saldos"),
        (Rx("/boveda(/index)?$"), "/tesoreria/boveda"),
        (Rx("/cliente/boveda"), "/tesoreria/boveda"),
        (Rx("reportemovimientoboveda|movimientoboveda"), "/tesoreria/movimiento-boveda"),
        (Rx("/credito/simulador"), "/credito/simulador"),
        (Rx("/prendario/create"), "/credito/prendario/nuevo"),
        (Rx("/credito/prendario|/prendario|creditoprendario|creditopredario"), "/credito/prendario"),
        (Rx("/credito/parametrossimulador"), "/credito/parametros-simulador"),
        (Rx("/credito/consulta|/credito/index"), "/credito/consulta"),
        (Rx("/creditoaprobar(/index)?$"), "/credito/aprobar"),
        (Rx("clientesinactivos|reporteclientesinactivos"), "/informes/clientes-inactivos"),
        (Rx("reportemorosidadgestor|morosidadgestor"), "/informes/morosidad-gestor"),
        (Rx("reportecreditovencido|creditovencido"), "/informes/credito-vencido"),
        (Rx("reporteclientebloqueado|clientebloqueado"), "/informes/clientes-bloqueados"),
        (Rx("reporteclientetopecredito|clientetopecredito"), "/informes/clientes-tope-credito"),
        (Rx("reportecreditoobservado|creditoobservado"), "/informes/creditos-observados"),
        (Rx("reportecreditomorosidad|creditomorosidad"), "/informes/credito-morosidad"),
        (Rx("reporteclientesnuevosmes|clientesnuevosmes"), "/informes/clientes-nuevos-mes"),
        (Rx("reportecreditocondonado|creditocondonado"), "/informes/credito-condonado"),
        (Rx("reportecajasasignadas|cajasasignadas"), "/informes/cajas-asignadas"),
        (Rx("reportecajadiario(?!informe)"), "/informes/caja-diario"),
        (Rx("reportecreditorentabilidad|creditorentabilidad"), "/informes/credito-rentabilidad"),
        (Rx("reportecreditoaprobado|creditoaprobacion"), "/informes/credito-aprobacion"),
        (Rx("reportecreditoactivo|creditosactivos"), "/informes/creditos-activos"),
        (Rx("reportecreditocierre|creditoscierres"), "/informes/creditos-cierres"),
        (Rx("reportecreditomorosopagado|creditosmorosospagados"), "/informes/creditos-morosos-pagados"),
        (Rx("reportecomprobantescajaanulados|movimientocajaanulado"), "/informes/movimientos-caja-anulados"),
        (Rx("reportecredito(?!activo|aprob|rentabil|observ|condon|moros|vencido|cierre)"), "/informes/reporte-creditos"),
        (Rx("reportesaldocarteracajadiario|saldocarteracaja"), "/informes/saldo-cartera-caja-diario"),
        (Rx("cobrodiariodetalle|rptcobrodiariodetalle"), "/informes/cobro-diario-detalle"),
        (Rx("reporteplanpagos|planpagos"), "/informes/plan-pagos"),
        (Rx("reporteestadocredito|estadocredito"), "/informes/estado-credito"),
        (Rx("reportecreditotarea|creditotarea"), "/informes/credito-tarea"),
        (Rx("reportecomprobantescajachica"), "/informes/comprobantes-caja-chica"),
        (Rx("reportecliente(?!s|tope|bloqueado|nuevos|inactivo)"), "/informes/reporte-cliente"),
        (Rx("reportecodbarras|codigobarras"), "/almacen/codigo-barras"),
        (Rx("constanciaalmacen"), "/almacen/constancia"),
        (Rx("reportesimuladorplanpagos|simuladorplanpagos"), "/credito/simulador"),
        (Rx("/canjearpuntos"), "/ventas/canjear-puntos"),
        (Rx("reportecobrodiario"), "/informes/cobro-diario"),
        (Rx("reportecobrodiariodetalle"), "/informes/cobro-diario-detalle"),
        (Rx("controlcobranza(diaria|diario)?|/cobranzas/control-diario"), "/cobranzas/control-diario"),
        (Rx("proyeccion(es)?(diarias|diaria)?|/cobranzas/proyecciones"), "/cobranzas/proyecciones"),
        (Rx("contabilidad|/contabilidad"), "/contabilidad"),
    ];

    private static readonly Dictionary<string, string> ModuloHubs = new(StringComparer.OrdinalIgnoreCase)
    {
        ["CREDITO"] = "/credito",
        ["REPORTES"] = "/informes",
        ["REPORTE"] = "/informes",
        ["INFORMES"] = "/informes",
        ["CAJA"] = "/caja",
        ["VENTAS"] = "/ventas",
        ["VENTA"] = "/ventas",
        ["ALMACEN"] = "/almacen",
        ["ADMINISTRACION"] = "/admin",
        ["TESORERIA"] = "/tesoreria",
        ["CLIENTE"] = "/clientes",
        ["CLIENTES"] = "/clientes",
        ["MAESTRO"] = "/maestros",
        ["MAESTROS"] = "/maestros",
        ["PRENDARIO"] = "/credito/prendario",
    };

    public static void Enrich(IList<MenuItemDto> items)
    {
        foreach (var item in items)
        {
            if (IsRetirado(item.Url, item.Denominacion))
            {
                item.Retirado = true;
                item.Ruta = null;
                continue;
            }

            // Padres solo agrupan; no deben llevar hub (/credito, /admin, …) que ampliaría permisos.
            if (item.IndPadre == true)
            {
                item.Retirado = false;
                item.Ruta = null;
                continue;
            }

            item.Retirado = false;
            item.Ruta = Resolve(item.Url, item.Denominacion, item.Modulo);
        }
    }

    public static string? Resolve(string? url, string? denominacion, string? modulo)
    {
        if (IsRetirado(url, denominacion))
            return null;

        var label = Normalize(denominacion);
        var mod = NormalizeKey(modulo);

        if (!string.IsNullOrWhiteSpace(url) && url.Contains('?', StringComparison.Ordinal))
        {
            var fromQuery = ResolveFromUrl(url);
            if (fromQuery is not null && fromQuery.Contains('?', StringComparison.Ordinal))
                return fromQuery;
        }

        var creditoLabel = ResolveCreditoFromLabel(label);
        if (creditoLabel is not null && (mod.Contains("CREDITO", StringComparison.Ordinal) || IsCreditoOperacionLabel(label)))
            return creditoLabel;

        var creditoUrl = ResolveCreditoFromUrl(url);
        if (creditoUrl is not null)
            return creditoUrl;

        if (!string.IsNullOrWhiteSpace(url) && Regex.IsMatch(url, "credito/creditos", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
        {
            var fromCredito = ResolveFromUrl(url);
            if (fromCredito is not null)
                return fromCredito;
        }

        if (!string.IsNullOrWhiteSpace(url))
        {
            var fromUrl = ResolveFromUrl(url);
            if (fromUrl is not null)
                return fromUrl;
        }

        // Antes que el hub genérico «Cobranza»: control diario es pantalla propia.
        if (label.Contains("control cobranza", StringComparison.Ordinal)
            || label.Contains("controlcobranza", StringComparison.Ordinal)
            || label.Contains("control diario", StringComparison.Ordinal))
            return "/cobranzas/control-diario";

        if (label.Contains("proyeccion", StringComparison.Ordinal))
            return "/cobranzas/proyecciones";

        if (label.Contains("contabilidad", StringComparison.Ordinal))
            return "/contabilidad";

        if (label.Contains("cobranza", StringComparison.Ordinal))
            return "/reportes/cobranza";

        if (label is "dashboard" || label.Contains("dashboard admin", StringComparison.Ordinal) || label.Contains("dashboard gestor", StringComparison.Ordinal))
            return "/inicio";

        if (label is "morosos" || label.Contains("morosidad empresarial", StringComparison.Ordinal))
            return "/informes/morosos";

        if (label is "cierre gerencial" || label.Contains("cierre gerencial", StringComparison.Ordinal))
            return "/informes/cierre-gerencial";

        if ((label is "credito" || label.Contains("reporte credito", StringComparison.Ordinal) || label.Contains("creditos", StringComparison.Ordinal))
            && (mod.Contains("REPORTE", StringComparison.Ordinal) || mod == "REPORTES"))
            return "/reportes/credito";

        if ((label is "almacen" || label.Contains("almacen", StringComparison.Ordinal) || label.Contains("stock", StringComparison.Ordinal))
            && (mod.Contains("REPORTE", StringComparison.Ordinal) || mod == "REPORTES"))
            return "/reportes/almacen";

        if ((label is "venta" || label.Contains("reporte venta", StringComparison.Ordinal))
            && (mod.Contains("REPORTE", StringComparison.Ordinal) || mod == "REPORTES"))
            return "/reportes/venta";

        if (mod.Contains("MANTENIMIENTO", StringComparison.Ordinal))
        {
            if (label is "oficina" || label.Contains("oficinas", StringComparison.Ordinal))
                return "/mantenimiento/oficinas";
            if (label is "caja" || label.Contains("cajas", StringComparison.Ordinal))
                return "/mantenimiento/cajas";
        }

        if (mod.Contains("MAESTRO", StringComparison.Ordinal)
            && (label is "oficina" || label.Contains("oficinas", StringComparison.Ordinal)))
            return "/mantenimiento/oficinas";

        var catalogo = ResolveCatalogo(label, mod);
        if (catalogo is not null)
            return catalogo;

        return ResolveModuloHub(modulo);
    }

    public static bool IsRetirado(string? url, string? denominacion)
    {
        var label = Normalize(denominacion);
        var path = Normalize(url);
        if (label.Contains("caja chica", StringComparison.Ordinal)
            || label.Contains("cajachica", StringComparison.Ordinal)
            || path.Contains("cajachica", StringComparison.Ordinal)
            || path.Contains("caja/chica", StringComparison.Ordinal))
            return true;

        var rawPath = (url ?? string.Empty).ToLowerInvariant().Replace('\\', '/');
        if (label.Contains("caja", StringComparison.Ordinal) || rawPath.Contains("caja", StringComparison.Ordinal))
            return false;
        if (rawPath.Contains("almacen/entrada", StringComparison.Ordinal))
            return true;
        if (Regex.IsMatch(rawPath, @"/entrada(/index)?/?$", RegexOptions.CultureInvariant))
            return true;
        return label.Contains("entrada", StringComparison.Ordinal) && label.Contains("almacen", StringComparison.Ordinal);
    }

    private static string? ResolveFromUrl(string legacyUrl)
    {
        var trimmed = legacyUrl.Trim().TrimStart('~');
        var qIndex = trimmed.IndexOf('?', StringComparison.Ordinal);
        var pathOnly = (qIndex >= 0 ? trimmed[..qIndex] : trimmed).Trim();
        var queryString = qIndex >= 0 ? trimmed[(qIndex + 1)..] : string.Empty;
        if (!pathOnly.StartsWith('/'))
            pathOnly = "/" + pathOnly;

        var qs = ParseQuery(queryString);

        if (Regex.IsMatch(pathOnly, "/credito/creditos", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
        {
            if (qs.TryGetValue("ppersonaid", out var pid) || qs.TryGetValue("personaid", out pid))
                return $"/credito/consulta?personaId={pid}";
        }

        if (Regex.IsMatch(pathOnly, "/credito/(consulta|index)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
        {
            if (qs.TryGetValue("pcreditoid", out var cid) || qs.TryGetValue("creditoid", out cid))
                return $"/credito/consulta?creditoId={cid}";
        }

        if (Regex.IsMatch(pathOnly, "constanciaalmacen", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
        {
            if (qs.TryGetValue("pmovimientoid", out var mid) || qs.TryGetValue("movimientoid", out mid))
                return $"/almacen/constancia?movimientoId={mid}";
        }

        if (Regex.IsMatch(pathOnly, "reportecliente", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant))
        {
            if (qs.TryGetValue("ppersonaid", out var pid2) || qs.TryGetValue("personaid", out pid2))
                return $"/informes/reporte-cliente?personaId={pid2}";
        }

        foreach (var (match, spaPath) in UrlRules)
        {
            if (match.IsMatch(pathOnly))
                return spaPath;
        }

        return null;
    }

    private static string? ResolveCreditoFromLabel(string label)
    {
        if (string.IsNullOrEmpty(label))
            return null;
        if (label is "tareas" || label.Contains("tarea", StringComparison.Ordinal))
            return "/credito/tareas";
        if (label is "cliente" or "clientes")
            return "/clientes";
        if (label is "creditos" || label.Contains("consulta de credito", StringComparison.Ordinal))
            return "/credito/consulta";
        if (label.Contains("prendario", StringComparison.Ordinal) || label.Contains("predario", StringComparison.Ordinal))
            return label.Contains("nuevo", StringComparison.Ordinal) ? "/credito/prendario/nuevo" : "/credito/prendario";
        if (label.Contains("solicitud", StringComparison.Ordinal)
            && (label.Contains("nueva", StringComparison.Ordinal) || label.Contains("crear", StringComparison.Ordinal))
            && !label.Contains("prendario", StringComparison.Ordinal)
            && !label.Contains("condonacion", StringComparison.Ordinal))
            return "/credito/nuevo";
        if ((label.Contains("simulador", StringComparison.Ordinal)
                || label.Contains("simular", StringComparison.Ordinal)
                || label.Contains("simulacion", StringComparison.Ordinal))
            && !label.Contains("parametro", StringComparison.Ordinal))
            return "/credito/simulador";
        if (label.Contains("aprobacion", StringComparison.Ordinal) || label.Contains("aprobar", StringComparison.Ordinal))
            return "/credito/aprobar";
        if (label.Contains("caja diario", StringComparison.Ordinal))
            return "/caja/diario";
        if (label.Contains("condonacion", StringComparison.Ordinal))
            return "/credito/condonaciones";
        if (label.Contains("movimiento", StringComparison.Ordinal) && label.Contains("boveda", StringComparison.Ordinal))
            return "/tesoreria/movimiento-boveda";
        if (label.Contains("boveda", StringComparison.Ordinal))
            return "/tesoreria/boveda";
        if (label.Contains("verificar pago", StringComparison.Ordinal))
            return "/caja/verificar-pagos";
        if (label is "saldos caja" || label.Contains("saldos", StringComparison.Ordinal))
            return "/caja/saldos";
        if (label.Contains("cajachica", StringComparison.Ordinal) || label.Contains("caja chica", StringComparison.Ordinal))
            return null;
        if (label.Contains("parametro", StringComparison.Ordinal) && label.Contains("simulador", StringComparison.Ordinal))
            return "/credito/parametros-simulador";
        return null;
    }

    private static string? ResolveCreditoFromUrl(string? url)
    {
        var normalized = Normalize(url).Replace("~/", "/", StringComparison.Ordinal);
        if (string.IsNullOrEmpty(normalized))
            return null;
        if (normalized.Contains("/credito/tareas", StringComparison.Ordinal) || normalized.Contains("/tareas", StringComparison.Ordinal))
            return "/credito/tareas";
        if (normalized.Contains("/prendario/create", StringComparison.Ordinal) || normalized.EndsWith("prendario/create", StringComparison.Ordinal))
            return "/credito/prendario/nuevo";
        if (normalized.Contains("/credito/prendario", StringComparison.Ordinal)
            || normalized.Contains("/credito/predario", StringComparison.Ordinal)
            || normalized.Contains("creditoprendario", StringComparison.Ordinal)
            || normalized.Contains("creditopredario", StringComparison.Ordinal)
            || normalized.Contains("/prendario", StringComparison.Ordinal))
            return "/credito/prendario";
        if (normalized.Contains("/condonacion", StringComparison.Ordinal))
            return "/credito/condonaciones";
        if (normalized.Contains("/credito/simulador", StringComparison.Ordinal) || normalized.Contains("reportesimuladorplanpagos", StringComparison.Ordinal))
            return "/credito/simulador";
        if (normalized.Contains("/credito/parametrossimulador", StringComparison.Ordinal))
            return "/credito/parametros-simulador";
        return null;
    }

    private static string? ResolveCatalogo(string label, string mod)
    {
        if (mod.Contains("SEGURIDAD", StringComparison.Ordinal) || mod.Contains("ADMINISTRACION", StringComparison.Ordinal))
        {
            if (label is "usuario" or "usuarios")
                return "/admin/usuarios";
            if (label is "rol" or "roles")
                return "/admin/roles";
            if (label.Contains("comision", StringComparison.Ordinal))
                return "/admin/comisiones";
        }

        if (label is "marca" or "marcas")
            return "/maestros/marcas";
        if (label is "modelo" or "modelos")
            return "/maestros/modelos";
        if (label.Contains("tipo articulo", StringComparison.Ordinal) || label == "tipoarticulo")
            return "/maestros/tipos-articulo";
        if (label is "articulo" or "articulos")
            return "/maestros/articulos";
        if (label == "almacenes" || (label == "almacen" && mod.Contains("MAESTRO", StringComparison.Ordinal)))
            return "/maestros/almacenes";
        if (label.Contains("medios de pago", StringComparison.Ordinal)
            || label.Contains("medio de pago", StringComparison.Ordinal)
            || label is "mediospago" or "mediopago")
            return "/maestros/medios-pago";
        if (label.Contains("venta rapida", StringComparison.Ordinal))
            return "/ventas/venta-rapida";
        if (label.Contains("orden venta", StringComparison.Ordinal) || label.Contains("ordenes de venta", StringComparison.Ordinal))
            return "/ventas/orden-venta";
        if (label.Contains("canje", StringComparison.Ordinal) && label.Contains("punto", StringComparison.Ordinal))
            return "/ventas/canjear-puntos";
        // "Consulta de precio" = informe lectura; "Lista de precio" = mantenimiento CRUD.
        if (label.Contains("consulta de precio", StringComparison.Ordinal)
            || label is "consulta precio" or "consultaprecio")
            return "/ventas/informe-lista-precios";
        if (label.Contains("lista precio", StringComparison.Ordinal) && !mod.Contains("REPORTE", StringComparison.Ordinal))
            return "/ventas/lista-precios";
        if (label.Contains("kardex", StringComparison.Ordinal))
            return "/almacen/kardex";
        if (label.Contains("salida", StringComparison.Ordinal) && label.Contains("almacen", StringComparison.Ordinal))
            return "/almacen/salida";
        if (label.Contains("transferencia", StringComparison.Ordinal) && label.Contains("almacen", StringComparison.Ordinal))
            return "/almacen/transferencia";
        if (label.Contains("asignar", StringComparison.Ordinal) && label.Contains("caja", StringComparison.Ordinal))
            return "/caja/asignar";
        return null;
    }

    private static string? ResolveModuloHub(string? modulo)
    {
        var key = NormalizeKey(modulo);
        return string.IsNullOrEmpty(key) ? null : ModuloHubs.GetValueOrDefault(key);
    }

    private static bool IsCreditoOperacionLabel(string label) =>
        label is "tareas" or "cliente" or "clientes" or "creditos"
        || label.Contains("tarea", StringComparison.Ordinal)
        || label.Contains("consulta de credito", StringComparison.Ordinal)
        || label.Contains("prendario", StringComparison.Ordinal)
        || label.Contains("predario", StringComparison.Ordinal)
        || label.Contains("solicitud", StringComparison.Ordinal)
        || label.Contains("simulador", StringComparison.Ordinal)
        || label.Contains("simular", StringComparison.Ordinal)
        || label.Contains("simulacion", StringComparison.Ordinal)
        || label.Contains("aprobacion", StringComparison.Ordinal)
        || label.Contains("aprobar", StringComparison.Ordinal)
        || label.Contains("condonacion", StringComparison.Ordinal)
        || label.Contains("boveda", StringComparison.Ordinal);

    private static Dictionary<string, string> ParseQuery(string queryString)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrEmpty(queryString))
            return result;
        foreach (var part in queryString.Split('&', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var eq = part.IndexOf('=', StringComparison.Ordinal);
            if (eq <= 0)
                continue;
            var key = Uri.UnescapeDataString(part[..eq]).ToLowerInvariant();
            var value = Uri.UnescapeDataString(part[(eq + 1)..]);
            result[key] = value;
        }
        return result;
    }

    private static string Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return string.Empty;
        var formD = value.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(formD.Length);
        foreach (var ch in formD)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark)
                sb.Append(ch);
        }
        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    private static string NormalizeKey(string? value) =>
        Normalize(value).ToUpperInvariant();

    private static Regex Rx(string pattern) =>
        new(pattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.Compiled);
}
