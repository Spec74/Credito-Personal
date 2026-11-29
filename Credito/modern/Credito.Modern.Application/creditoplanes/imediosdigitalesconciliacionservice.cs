namespace Credito.Modern.Application.CreditoPlanes;

public interface IMediosDigitalesConciliacionService
{
    Task<MedioDigitalConciliacionResultadoDto> ConciliarYapeAsync(
        int oficinaId,
        Stream archivo,
        string fileName,
        bool aplicarAutos,
        CancellationToken cancellationToken = default);

    Task<MedioDigitalConciliacionResultadoDto> ConciliarPlinCapturasAsync(
        int oficinaId,
        IReadOnlyList<(Stream Stream, string FileName)> capturas,
        bool aplicarAutos,
        CancellationToken cancellationToken = default);
}

public interface IOcrEngine
{
    /// <summary>
    /// Extrae texto de una imagen (jpg/png/webp).
    /// <paramref name="pageSegMode"/> es el PSM de Tesseract (p. ej. 6 bloque, 11 sparse UI).
    /// </summary>
    Task<string> ExtractTextAsync(
        Stream image,
        string fileName,
        CancellationToken cancellationToken = default,
        string pageSegMode = "6");

    bool IsAvailable { get; }
}
