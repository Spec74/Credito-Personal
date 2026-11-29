using System.Diagnostics;
using System.Text;
using Credito.Modern.Application.CreditoPlanes;
using Microsoft.Extensions.Logging;

namespace Credito.Modern.Infrastructure.CreditoPlanes;

/// <summary>
/// OCR vía CLI <c>tesseract</c> (Docker: tesseract-ocr + spa). Sin tesseract → IsAvailable=false.
/// </summary>
public sealed class TesseractCliOcrEngine(ILogger<TesseractCliOcrEngine> logger) : IOcrEngine
{
    private static readonly Lazy<bool> Available = new(Detect);

    public bool IsAvailable => Available.Value;

    public async Task<string> ExtractTextAsync(
        Stream image,
        string fileName,
        CancellationToken cancellationToken = default,
        string pageSegMode = "6")
    {
        if (!IsAvailable)
        {
            throw new InvalidOperationException(
                "OCR no disponible: instale Tesseract (tesseract-ocr + idioma spa) en el servidor.");
        }

        ArgumentNullException.ThrowIfNull(image);
        var psm = string.IsNullOrWhiteSpace(pageSegMode) ? "6" : pageSegMode.Trim();
        if (psm.Length > 2 || !psm.All(char.IsDigit))
        {
            psm = "6";
        }

        var ext = Path.GetExtension(fileName);
        if (string.IsNullOrWhiteSpace(ext) || ext.Length > 8)
        {
            ext = ".png";
        }

        var tmpDir = Path.Combine(Path.GetTempPath(), "credito-ocr");
        Directory.CreateDirectory(tmpDir);
        var imgPath = Path.Combine(tmpDir, $"{Guid.NewGuid():N}{ext}");
        var outBase = Path.Combine(tmpDir, Guid.NewGuid().ToString("N"));

        try
        {
            await using (var fs = File.Create(imgPath))
            {
                await image.CopyToAsync(fs, cancellationToken).ConfigureAwait(false);
            }

            var psi = new ProcessStartInfo
            {
                FileName = ResolveTesseractBin(),
                // spa+eng: montos/S/; PSM configurable (11 = pantallas Yape/Plin).
                ArgumentList = { imgPath, outBase, "-l", "spa+eng", "--psm", psm },
                RedirectStandardError = true,
                RedirectStandardOutput = true,
                UseShellExecute = false,
                CreateNoWindow = true,
            };

            using var proc = Process.Start(psi)
                ?? throw new InvalidOperationException("No se pudo iniciar tesseract.");

            // 12 s por pasada: el servicio puede intentar 2 PSM sin llegar a 25 s de espera ciega.
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(12));

            try
            {
                var stderrTask = proc.StandardError.ReadToEndAsync(timeoutCts.Token);
                await proc.WaitForExitAsync(timeoutCts.Token).ConfigureAwait(false);
                var stderr = await stderrTask.ConfigureAwait(false);

                if (proc.ExitCode != 0)
                {
                    logger.LogWarning("tesseract exit {Code} psm={Psm}: {Err}", proc.ExitCode, psm, stderr);
                    throw new InvalidOperationException("No se pudo leer la captura con OCR.");
                }
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                try
                {
                    if (!proc.HasExited) proc.Kill(entireProcessTree: true);
                }
                catch
                {
                    // ignore
                }

                throw new InvalidOperationException(
                    "OCR tardó demasiado. Use una foto más liviana o tipifique la hora manualmente.");
            }

            var txtPath = outBase + ".txt";
            if (!File.Exists(txtPath))
            {
                return string.Empty;
            }

            return await File.ReadAllTextAsync(txtPath, Encoding.UTF8, cancellationToken)
                .ConfigureAwait(false);
        }
        finally
        {
            TryDelete(imgPath);
            TryDelete(outBase + ".txt");
        }
    }

    private static bool Detect()
    {
        try
        {
            var bin = ResolveTesseractBin();
            var psi = new ProcessStartInfo
            {
                FileName = bin,
                ArgumentList = { "--version" },
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
            };
            using var p = Process.Start(psi);
            if (p is null) return false;
            p.WaitForExit(4000);
            return p.ExitCode == 0 || p.ExitCode == 1;
        }
        catch
        {
            return false;
        }
    }

    private static string ResolveTesseractBin()
    {
        var env = Environment.GetEnvironmentVariable("TESSERACT_PATH");
        if (!string.IsNullOrWhiteSpace(env)) return env.Trim();
        return OperatingSystem.IsWindows() ? "tesseract.exe" : "tesseract";
    }

    private static void TryDelete(string path)
    {
        try
        {
            if (File.Exists(path)) File.Delete(path);
        }
        catch
        {
            // ignore temp cleanup
        }
    }
}
