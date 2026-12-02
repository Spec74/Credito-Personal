# Paridad funcional: Morosos empresariales

Spec SSD: [SSD-07-informes.md](../ssd/SSD-07-informes.md) (sección Morosos).  
Fuente legacy: `MorosidadController` / módulo independiente bajo Cierre gerencial (`/Morosidad`).

## Identificación

La ACL de API sigue siendo de aplicación (multisucursal). El ítem de menú
puede vivir en `MAESTRO.Menu` (`deploy/sql/2026-12-02-menu-morosos-cierre-gerencial.sql`,
solo `ADMINISTRADOR` / `ADMIN`). Si el menú SQL aún no está, `AppShell` pinta
el ítem sintético tras `GET /morosidad/permisos`. Override
`Morosidad:UsuarioConsultaIds` sigue usando el sintético + `extraAllowedPaths`.

| Clave | Valor típico | Efecto |
|-------|--------------|--------|
| `Morosidad:PermitirAdministradores` | `true` (default) | `ADMINISTRADOR` / `ADMIN` consultan por rol |
| `Morosidad:UsuarioConsultaIds` | `[]` o ids concretos | Override/transición: usuarios sin rol admin |

En la SPA: `AppShell` consulta `GET /api/v1/morosidad/permisos` y, si `puedeConsultar`, añade la ruta a `extraAllowedPaths` (`EXACT_MENU_ROUTES` incluye `/informes/morosos`).

## Procedimiento

`CREDITO.usp_MorosidadEmpresa` (`deploy/sql/2026-10-07-usp-morosidad-empresa.sql`).

| Parámetro | Uso |
|-----------|-----|
| `@Tipo` | `TODOS`, `SIN_PAGO`, `NUNCA_PAGO`, `DEJO_PAGAR`, `PAGA_CON_ATRASO` |
| `@OficinaId` | Opcional; filtra cartera |
| `@UsuarioId` | Opcional; gestor (`UsuarioRegId` del crédito) |
| `@FechaCorte` | Opcional; default `dbo.ufnFecha()` |

Una fila por `PersonaId` con mora y saldo > 0. Si hay varias oficinas/gestores → `VARIAS OFICINAS` / `VARIOS`.
Si `CreditosMora = 1`, el SP también devuelve `CreditoId` (script `deploy/sql/2026-12-02-usp-morosidad-empresa-credito-id.sql`) para abrir `/credito/consulta` directo. Con varios créditos, la SPA abre `/credito/consulta/persona/{id}`.

Reglas (mismas que el comentario del SP / dashboard gestor mora):

- Crédito `DES`, no irrecuperable, desembolsado antes del día siguiente al corte.
- Mora: cuota `PEN` con `FechaVencimiento < @Hoy`.
- Pago válido: `Operacion = CUO`, `Estado = 1`, `ImportePago > 0`, `FechaReg < mañana`.
- Clasificación: `NUNCA_PAGO` / `DEJO_PAGAR` / `PAGA_CON_ATRASO`.

## API y SPA

| Método | Ruta | Pantalla |
|--------|------|----------|
| `GET` | `/api/v1/morosidad/permisos` | Menú / hub |
| `GET` | `/api/v1/morosidad/empresa` | `/informes/morosos` |
| `GET` | `/api/v1/morosidad/excel` | Export ClosedXML (rango sobre primera cuota vencida) |

El resumen de tarjetas (clientes, créditos, saldo, conteos por código) lo arma el C# sobre el resultado del SP; no hay segundo SP.

**Alcance por sede (2026-10-24):** la ACL no cambia. Lo que cambia es el
`@OficinaId` efectivo. Sucursal: la API ignora el query y usa
`vendix:oficina_id`. Central (`IndPrincipal`): `null` = toda la red; un
id = esa sede. El Excel usa el mismo criterio (`oficinaId` query solo
honrado en Central). La SPA oculta el combo de sede en sucursal.

## Despliegue Azure (BAK 2026-09-22)

En el bak de producción el procedimiento **ya viene**. No hace falta reaplicarlo salvo que falte o se quiera alinear el cuerpo con el script del repo.

## Qué no es

- Informe `rpt-morosidad-gestor` / cobro diario → SSD-07 catálogo RDLC, otra pantalla.
- Cierre gerencial mensual → módulo aparte (`CierreGerencial` + ACL propia).
