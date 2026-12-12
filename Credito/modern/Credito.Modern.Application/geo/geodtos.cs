namespace Credito.Modern.Application.Geo;

public sealed record GeoSearchHitDto(
    string Etiqueta,
    double Lat,
    double Lng,
    string? Tipo,
    string? Clase = null,
    double? Importancia = null,
    string? Via = null,
    string? Numero = null,
    string? Distrito = null,
    string? Provincia = null,
    string? Departamento = null);

public sealed record GeoReverseDto(
    string Etiqueta,
    double Lat,
    double Lng);
