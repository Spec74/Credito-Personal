using System.Globalization;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Credito.Modern.Api.Auth;
using Credito.Modern.Application.PortalClientes;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Credito.Modern.Api.PortalClientes;

/// <summary>
/// Emisor de JWT aislado para el Portal de Clientes (PWA).
/// Usa una Audience exclusiva (<see cref="Audience"/>) para impedir cualquier cruce de permisos
/// entre tokens del personal y tokens de clientes.
/// </summary>
public sealed class PortalClienteTokenIssuer(IOptions<JwtOptions> options)
{
    public const string Scheme = "PortalClienteBearer";
    public const string Policy = "PortalCliente";
    public const string Audience = "Credito.Modern.PortalCliente";
    public const string ClaimTipo = "portal_typ";
    public const string ClaimDni = "portal_dni";

    private readonly JwtOptions _jwt = options.Value;

    public (string AccessToken, DateTimeOffset ExpiresAtUtc) Issue(PortalClientePerfilDto cliente)
    {
        var now = DateTimeOffset.UtcNow;
        var expires = now.AddHours(4);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, cliente.PersonaId.ToString(CultureInfo.InvariantCulture)),
            new(ClaimTypes.NameIdentifier, cliente.PersonaId.ToString(CultureInfo.InvariantCulture)),
            new(ClaimDni, cliente.Dni),
            new(ClaimTipo, "cliente"),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.SigningKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _jwt.Issuer,
            audience: Audience,
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: expires.UtcDateTime,
            signingCredentials: creds);

        return (new JwtSecurityTokenHandler().WriteToken(token), expires);
    }
}
