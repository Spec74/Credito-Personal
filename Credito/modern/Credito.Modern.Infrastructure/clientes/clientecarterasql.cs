using Credito.Modern.Application.Clientes;

namespace Credito.Modern.Infrastructure.Clientes;

/// <summary>
/// FROM de Persona/Cliente recortado por alcance. La búsqueda se añade encima;
/// no abre el catálogo de otra sede ni de otro analista.
/// </summary>
public static class ClienteCarteraSql
{
    public static string FromPersonaCliente(ClienteCarteraFiltro filtro) =>
        filtro.Modo switch
        {
            ClienteCarteraModo.Red => """
                FROM MAESTRO.Persona AS p
                INNER JOIN MAESTRO.Cliente AS cl ON cl.PersonaId = p.PersonaId
                """,
            ClienteCarteraModo.Oficina => """
                FROM (
                    SELECT DISTINCT cr.PersonaId
                    FROM CREDITO.Credito AS cr
                    WHERE cr.OficinaId = @OficinaId
                    UNION
                    SELECT c.PersonaId
                    FROM MAESTRO.Cliente AS c
                    INNER JOIN MAESTRO.UsuarioOficina AS uo
                        ON uo.UsuarioId = c.UsuarioRegId
                       AND uo.OficinaId = @OficinaId
                       AND uo.Estado = 1
                    WHERE NOT EXISTS (
                        SELECT 1
                        FROM CREDITO.Credito AS ox
                        WHERE ox.PersonaId = c.PersonaId
                          AND ox.OficinaId <> @OficinaId
                    )
                    UNION
                    SELECT c.PersonaId
                    FROM MAESTRO.Cliente AS c
                    WHERE c.UsuarioRegId = @UsuarioId
                      AND NOT EXISTS (
                        SELECT 1
                        FROM CREDITO.Credito AS ox
                        WHERE ox.PersonaId = c.PersonaId
                          AND ox.OficinaId <> @OficinaId
                    )
                ) AS u
                INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = u.PersonaId
                INNER JOIN MAESTRO.Cliente AS cl ON cl.PersonaId = p.PersonaId
                """,
            ClienteCarteraModo.CarteraPropia => """
                FROM (
                    SELECT DISTINCT cr.PersonaId
                    FROM CREDITO.Credito AS cr
                    WHERE cr.UsuarioRegId = @UsuarioId
                      AND cr.OficinaId = @OficinaId
                    UNION
                    SELECT c.PersonaId
                    FROM MAESTRO.Cliente AS c
                    WHERE c.UsuarioRegId = @UsuarioId
                      AND NOT EXISTS (
                        SELECT 1
                        FROM CREDITO.Credito AS ox
                        WHERE ox.PersonaId = c.PersonaId
                          AND ox.OficinaId <> @OficinaId
                    )
                ) AS u
                INNER JOIN MAESTRO.Persona AS p ON p.PersonaId = u.PersonaId
                INNER JOIN MAESTRO.Cliente AS cl ON cl.PersonaId = p.PersonaId
                """,
            _ => throw new ArgumentOutOfRangeException(nameof(filtro), filtro.Modo, "Modo de cartera no soportado."),
        };

    public static string BusquedaWhere(bool conBuscar) =>
        conBuscar
            ? """
                WHERE (
                    p.NombreCompleto LIKE @Clave
                    OR p.NumeroDocumento LIKE @Clave
                    OR ISNULL(p.Codigo, '') LIKE @Clave
                    OR ISNULL(p.Celular1, '') LIKE @Clave
                    OR ISNULL(p.EmailPersonal, '') LIKE @Clave
                )
                """
            : string.Empty;
}
