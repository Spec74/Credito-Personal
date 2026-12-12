namespace Credito.Modern.Application.Clientes;

public enum ClienteCarteraModo
{
    Red,
    Oficina,
    CarteraPropia,
}

/// <summary>
/// Alcance de cartera para el módulo Clientes.
/// Admin en Central: red. Encargado o admin en sucursal: sede.
/// Analista/gestor sin esos roles: solo su cartera de la oficina de sesión.
/// </summary>
public sealed record ClienteCarteraFiltro(
    ClienteCarteraModo Modo,
    int UsuarioId,
    int OficinaId,
    string Codigo,
    string Etiqueta)
{
    public bool EsRed => Modo == ClienteCarteraModo.Red;

    public bool EsPropia => Modo == ClienteCarteraModo.CarteraPropia;
}

public static class ClienteCarteraAlcance
{
    public const string CodigoRed = "RED";
    public const string CodigoSede = "SEDE";
    public const string CodigoPropia = "PROPIA";

    public static ClienteCarteraFiltro ParaListado(
        int usuarioId,
        int oficinaId,
        bool esCentral,
        string? oficinaNombre,
        bool esAdministrador,
        bool esEncargado,
        bool esAnalistaOGestor)
    {
        EnsureIds(usuarioId, oficinaId);
        if (esAdministrador && esCentral)
        {
            return Red(usuarioId, oficinaId);
        }

        if (esAdministrador || esEncargado || !esAnalistaOGestor)
        {
            return Sede(usuarioId, oficinaId, oficinaNombre);
        }

        return Propia(usuarioId, oficinaId, oficinaNombre);
    }

    /// <summary>
    /// Autocomplete de crédito/caja: nunca recorta al analista.
    /// Cobra y origina en la oficina; admin en Central busca en la red.
    /// </summary>
    public static ClienteCarteraFiltro ParaBusquedaOperativa(
        int usuarioId,
        int oficinaId,
        bool esCentral,
        string? oficinaNombre,
        bool esAdministrador)
    {
        EnsureIds(usuarioId, oficinaId);
        return esAdministrador && esCentral
            ? Red(usuarioId, oficinaId)
            : Sede(usuarioId, oficinaId, oficinaNombre);
    }

    private static ClienteCarteraFiltro Red(int usuarioId, int oficinaId) =>
        new(ClienteCarteraModo.Red, usuarioId, oficinaId, CodigoRed, "Red");

    private static ClienteCarteraFiltro Sede(int usuarioId, int oficinaId, string? oficinaNombre)
    {
        var sede = NombreSede(oficinaNombre, oficinaId);
        return new(ClienteCarteraModo.Oficina, usuarioId, oficinaId, CodigoSede, $"Sede · {sede}");
    }

    private static ClienteCarteraFiltro Propia(int usuarioId, int oficinaId, string? oficinaNombre)
    {
        var sede = NombreSede(oficinaNombre, oficinaId);
        return new(ClienteCarteraModo.CarteraPropia, usuarioId, oficinaId, CodigoPropia, $"Mis clientes · {sede}");
    }

    private static string NombreSede(string? oficinaNombre, int oficinaId)
    {
        var nombre = oficinaNombre?.Trim();
        return string.IsNullOrWhiteSpace(nombre) ? $"Oficina {oficinaId}" : nombre;
    }

    private static void EnsureIds(int usuarioId, int oficinaId)
    {
        if (usuarioId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(usuarioId));
        }

        if (oficinaId < 1)
        {
            throw new ArgumentOutOfRangeException(nameof(oficinaId));
        }
    }
}
