namespace Credito.Modern.Application.Geo;

public sealed record GeoSearchHitDto(
    string Etiqueta,
    double Lat,
    double Lng,
    string? Tipo);

public sealed record GeoReverseDto(
    string Etiqueta,
    double Lat,
    double Lng);
