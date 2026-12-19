using System.Globalization;

namespace Credito.Modern.Application.PortalClientes;

/// <summary>
/// Reglas de credenciales del Portal de Clientes (PIN personal y código de activación).
/// Funciones puras: sin acceso a datos, probadas en <c>PortalCredencialPolicyTests</c>.
/// El frontend de la PWA replica estas reglas solo para dar feedback inmediato; la fuente de verdad es este tipo.
/// </summary>
public static class PortalCredencialPolicy
{
    public const int LongitudPin = 6;
    public const int LongitudCodigoActivacion = 6;

    /// <summary>Vigencia del código de activación emitido por el personal.</summary>
    public const int HorasVigenciaCodigo = 72;

    /// <summary>Intentos permitidos sobre un mismo código antes de invalidarlo.</summary>
    public const int MaxIntentosCodigo = 5;

    /// <summary>Intentos fallidos de PIN antes del bloqueo temporal.</summary>
    public const int MaxIntentosPin = 5;

    public const int MinutosBloqueoPin = 15;

    /// <summary>PIN de uso común que no se acepta aunque cumpla la forma (NIST SP 800-63B §5.1.1.2).</summary>
    private static readonly HashSet<string> PinsComunes = new(StringComparer.Ordinal)
    {
        "123321", "159753", "147258", "258369", "789456", "456123", "100000", "200000", "202020", "696969", "121314",
    };

    /// <summary>Normaliza un DNI/documento (trim + mayúsculas).</summary>
    public static string NormalizarDocumento(string? raw) =>
        string.IsNullOrWhiteSpace(raw) ? string.Empty : raw.Trim().ToUpperInvariant();

    /// <summary>Devuelve el mensaje de error si el PIN no es aceptable; <c>null</c> si es válido.</summary>
    public static string? ValidarPin(string? pin, string? documento = null)
    {
        if (string.IsNullOrEmpty(pin) || pin.Length != LongitudPin || !pin.All(char.IsAsciiDigit))
        {
            return $"Tu PIN debe tener exactamente {LongitudPin} números.";
        }

        if (pin.All(c => c == pin[0]))
        {
            return "Elige un PIN menos obvio: no uses el mismo número repetido.";
        }

        if (EsSecuencia(pin))
        {
            return "Elige un PIN menos obvio: no uses números consecutivos (123456, 654321).";
        }

        if (EsPatronRepetido(pin) || PinsComunes.Contains(pin))
        {
            return "Elige un PIN menos obvio: evita patrones repetidos o muy comunes.";
        }

        var doc = NormalizarDocumento(documento);
        if (doc.Length >= LongitudPin && doc.All(char.IsAsciiDigit))
        {
            if (string.Equals(doc[..LongitudPin], pin, StringComparison.Ordinal)
                || string.Equals(doc[^LongitudPin..], pin, StringComparison.Ordinal))
            {
                return "Por seguridad, tu PIN no puede formarse con los números de tu DNI.";
            }
        }

        return null;
    }

    /// <summary>Valida únicamente la forma del código de activación (6 dígitos).</summary>
    public static string? ValidarFormaCodigo(string? codigo)
    {
        if (string.IsNullOrEmpty(codigo)
            || codigo.Length != LongitudCodigoActivacion
            || !codigo.All(char.IsAsciiDigit))
        {
            return $"El código de activación tiene {LongitudCodigoActivacion} números.";
        }

        return null;
    }

    /// <summary>Código de activación aleatorio (CSPRNG) de 6 dígitos con ceros a la izquierda permitidos.</summary>
    public static string GenerarCodigoActivacion() =>
        System.Security.Cryptography.RandomNumberGenerator
            .GetInt32(0, 1_000_000)
            .ToString("D6", CultureInfo.InvariantCulture);

    private static bool EsSecuencia(string pin)
    {
        var ascendente = true;
        var descendente = true;
        for (var i = 1; i < pin.Length; i++)
        {
            var delta = pin[i] - pin[i - 1];
            ascendente &= delta == 1;
            descendente &= delta == -1;
        }

        return ascendente || descendente;
    }

    /// <summary>ABABAB, ABCABC o AABBCC.</summary>
    private static bool EsPatronRepetido(string pin) =>
        pin[..3] == pin[3..]
        || (pin[..2] == pin[2..4] && pin[2..4] == pin[4..])
        || (pin[0] == pin[1] && pin[2] == pin[3] && pin[4] == pin[5]);
}
