using Credito.Modern.Application.CreditoPlanes;
using Microsoft.Extensions.Options;

namespace Credito.Modern.Infrastructure.CreditoPlanes;

public sealed class MorosidadAccessService(IOptions<MorosidadOptions> options)
    : IMorosidadAccessService
{
    private readonly MorosidadOptions _options = options.Value;

    public bool PuedeConsultar(int usuarioId, IEnumerable<string> roles)
    {
        if (usuarioId < 1)
        {
            return false;
        }

        // Override legacy por UsuarioId concreto.
        if (ContieneUsuario(_options.UsuarioConsultaIds, usuarioId))
        {
            return true;
        }

        // Admin de red: toda la red. Encargado de sede: su oficina (alcance lo fuerza la API).
        if (_options.PermitirAdministradores && EsAdministrador(roles))
        {
            return true;
        }

        return _options.PermitirEncargados && EsEncargado(roles);
    }

    private static bool EsAdministrador(IEnumerable<string> roles) =>
        roles.Any(r =>
        {
            var u = Normalize(r);
            return u is "ADMIN" or "ADMINISTRADOR";
        });

    private static bool EsEncargado(IEnumerable<string> roles) =>
        roles.Any(r =>
        {
            var u = Normalize(r);
            return u is "ENCARGADO" || u.StartsWith("ENCARGADO", StringComparison.Ordinal);
        });

    private static string Normalize(string? role) =>
        (role ?? string.Empty).Trim().ToUpperInvariant().Replace(" ", string.Empty);

    private static bool ContieneUsuario(int[]? ids, int usuarioId) =>
        ids is { Length: > 0 } && ids.Contains(usuarioId);
}
