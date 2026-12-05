using System;
using System.Collections.Generic;
using System.Linq;

namespace Helper
{
    /// <summary>
    /// Paridad con CreditoAuthorizationPolicies / puedeAprobarCreditoUi del stack moderno.
    /// El legado adapta su UI a esta política (no al revés).
    /// </summary>
    public static class CreditoRolPermisosLegacy
    {
        public static string NormalizeRole(string role)
        {
            if (string.IsNullOrWhiteSpace(role))
                return string.Empty;

            var chars = role.Trim().ToUpperInvariant()
                .Where(c => !char.IsWhiteSpace(c) && c != '-' && c != '_')
                .ToArray();
            return new string(chars);
        }

        public static bool HasAdministrador(IEnumerable<string> roles)
        {
            foreach (var role in roles ?? Enumerable.Empty<string>())
            {
                var n = NormalizeRole(role);
                if (n == "ADMINISTRADOR" || n == "ADMIN")
                    return true;
            }

            return false;
        }

        /// <summary>APROBADOR unificado (incluye legacy 1/2 y alias cortos).</summary>
        public static bool HasAprobador(IEnumerable<string> roles)
        {
            foreach (var role in roles ?? Enumerable.Empty<string>())
            {
                var n = NormalizeRole(role);
                if (n == "APROBADOR"
                    || n == "APROBADOR1" || n == "APROBADOR01" || n == "APRO1" || n == "APRO01"
                    || n == "APROBADOR2" || n == "APROBADOR02" || n == "APRO2" || n == "APRO02")
                {
                    return true;
                }
            }

            return false;
        }

        public static bool HasEncargado(IEnumerable<string> roles)
        {
            foreach (var role in roles ?? Enumerable.Empty<string>())
            {
                var n = NormalizeRole(role);
                if (n == "ENCARGADO" || n.StartsWith("ENCARGADO", StringComparison.Ordinal))
                    return true;
            }

            return false;
        }

        /// <summary>Quién puede aprobar/rechazar: APROBADOR | ENCARGADO | ADMIN.</summary>
        public static bool HasAprobarCredito(IEnumerable<string> roles) =>
            HasAprobador(roles) || HasEncargado(roles) || HasAdministrador(roles);

        /// <summary>Anular / tope / campos sensibles: APROBADOR | ADMIN (sin ENCARGADO).</summary>
        public static bool HasAprobadorOAdministrador(IEnumerable<string> roles) =>
            HasAprobador(roles) || HasAdministrador(roles);
    }
}
