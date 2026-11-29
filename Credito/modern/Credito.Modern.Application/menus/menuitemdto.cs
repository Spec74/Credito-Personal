namespace Credito.Modern.Application.Menus;

/// <summary>
/// Fila de <c>MAESTRO.usp_MenuLst</c> enriquecida con ruta SPA canónica.
/// <see cref="Url"/> es metadato del maestro SQL (MVC); la navegación Credix usa <see cref="Ruta"/>.
/// </summary>
public sealed class MenuItemDto
{
    public int MenuId { get; set; }
    public string? Denominacion { get; set; }
    public string? Modulo { get; set; }
    /// <summary>URL histórica del maestro (MVC). No usar para navegar en la SPA.</summary>
    public string? Url { get; set; }
    public string? Icono { get; set; }
    public bool? IndPadre { get; set; }
    public decimal? Orden { get; set; }
    public decimal? Referencia { get; set; }

    /// <summary>Ruta SPA canónica (p. ej. <c>/credito/tareas</c>). Null si retirado o sin pantalla.</summary>
    public string? Ruta { get; set; }

    /// <summary>Ítem retirado en Credix (no pintar en el menú).</summary>
    public bool Retirado { get; set; }
}
