# SSD-08 — Administración (seguridad y oficinas)

**Estado:** as-built · 2026-09-11 · validación usuarios/roles/oficinas con `formRules` / `UsuarioValidacion` 2026-09-27 ([SSD-12](SSD-12-validacion.md)) · **alcance por sede 2026-10-24** · **gerente de sede + admin de red 2026-11-26**  
**Código:** `/admin/*`, `/mantenimiento/oficinas` · `/api/v1/usuarios/*`, `/api/v1/roles/*`, `/api/v1/oficinas/*`  
**Fuente legacy:** `UsuarioController`, `RolController`, `OficinaController`, `ComisionController`  
**Doc de ingeniería:** [ui_modernizacion_modulos.md](../ui_modernizacion_modulos.md) (no hay `*_migracion.md` propio)

## 1. Propósito y actores

Dar de alta oficinas, usuarios, roles/menús y (vacío a propósito) comisiones.

| Rol | Uso |
|-----|-----|
| **Encargado de sede** (`ENCARGADO`) | Menú = plantilla sede (`RolMenu` completo menos Roles/alta sucursal/cierre gerencial red). Lista/escribe usuarios y cajas **solo de su oficina**; picker de roles: alta → `GET /usuarios/roles-disponibles`; edición → `GET /usuarios/{id}/roles-asignacion`. No asigna `ADMINISTRADOR`; no muta Roles globales (`/roles/gestion` solo Admin). Medios/bóveda de su sede |
| **Administrador de red** (`ADMINISTRADOR` + Central) | `AlcanceRed`: ve la red (`verRed`), asigna otras sedes, desactiva cuenta, muta sedes ajenas; cierre gerencial / morosos empresa por rol. UI: «Administrador de red» |
| Administrador en sucursal (legado) | Si aún hay `ADMINISTRADOR` fuera de Central, `AlcanceRed=false`. Preferir `ENCARGADO` |
| Cualquier autenticado | Combo de oficinas activas en login (SSD-01); gestores para filtros de informe |
| Resto | Sin ítem USUARIO/ROL/OFICINA no entra (AppShell añade rutas de sede a encargado/admin) |

**Etiquetas vs códigos:** no renombrar `Denominacion`. Glosario UI en `roleDisplayLabels` / `roleCatalog` (canónicos vs legacy). Cajero único = `CAJA` (`2026-11-28-consolidar-caja-central-a-caja.sql`). `ENCARGADO` plantilla `gerente-sede` + SQL menús sede. Roles CRUD: bloqueo de renombre de códigos de política, no reactivar legacy, plantillas + checkboxes por módulo, conteo `menusCount`. `CreditoRolOperador` incluye `CAJA`.

## 2. Alcance

**Entra**

- Hub `/admin` (mapa; no sustituye ítems exactos)
- Usuarios: listado, ficha, guardar, activar, resetear clave (`123456` hasheada), oficinas y roles. Un login / DNI; varias sedes vía `UsuarioOficina` + `UsuarioRol.OficinaId`
- Roles: listado, drawer único (datos + módulos, como Usuarios), guardar, activar, menús por módulo (checkboxes), plantillas (`gerente-sede`, `admin-red`, `cajero`, `analista`, `aprobador`); confirmaciones vía `credixConfirm`
- Oficinas: `/mantenimiento/oficinas` (`/admin/oficinas` redirige)
- Comisiones: pantalla reservada (el MVC no calcula)

**No entra**

- Login / hash perezoso / menú de sesión → SSD-01
- Maestro de cajas → SSD-03
- Marcas, artículos, almacenes → SSD-09
- Tablero gerencial → SSD-01

## 3. Paridad MVC

| Legacy | SPA | Observación |
|--------|-----|-------------|
| `/Usuario` | `/admin/usuarios` | Menú USUARIO módulo SEGURIDAD |
| `/Rol` | `/admin/roles` | Exact menu |
| `/Oficina` | `/mantenimiento/oficinas` | Módulo MANTENIMIENTO |
| `/Comision` | `/admin/comisiones` | Solo título; hub admin sí abre esta reserva |
| Padre SEGURIDAD | — | No habilita usuarios ni roles |

## 4. Contrato de datos

| Tabla / procedimiento | Uso |
|-----------------------|-----|
| `MAESTRO.Usuario`, `UsuarioOficina`, `UsuarioRol` | Un usuario, N sedes. `ClaveUsuario` nvarchar(256), hasher C#. Alcance de listado/escritura = oficina JWT salvo Central + `verRed` |
| `MAESTRO.Rol`, menú por rol (`usp_MenuLst` consume esto) | Asignar menús |
| `MAESTRO.Oficina` | Alta/edición/activar |
| Comisiones | **Ningún** `usp_*` ni tabla |

Resetear clave: paridad MVC (`123456`) con hash `$pbk2$` para el login moderno.

## 5. API y SPA

| Método y ruta | Política | Pantalla |
|---------------|----------|----------|
| `GET /api/v1/usuarios/gestion`, `GET .../detalle` | `CreditoRolEncargadoOAdministrador` | `/admin/usuarios` |
| `GET /usuarios/roles-disponibles` | Encargado o Admin | Picker roles en **alta** |
| `GET /usuarios/{id}/roles-asignacion` (`id` ≥ 1) | Encargado o Admin | Picker roles en **edición** |
| `POST /usuarios/guardar`, `.../activar`, `.../resetear-clave` | Encargado o Admin | Usuarios |
| `POST .../asignar-oficinas`, `.../asignar-roles` | Encargado o Admin (roles `ADMIN*` solo Admin) | Usuarios |
| `GET /usuarios/reporte-gestores` | `CreditoUser` | Combos de informes |
| `GET/POST /api/v1/roles/*` (incl. `asignar-menus`, `aplicar-plantilla-menus`) | Solo Admin | `/admin/roles` |
| `GET /oficinas/gestion` | `CreditoUser` | Oficinas |
| `POST /oficinas/guardar`, `.../activar` | Admin | Oficinas |
| `POST /cajas/guardar`, `.../activar` | Encargado o Admin | `/mantenimiento/cajas` |

## 6. Seguridad

- `EXACT_MENU_ROUTES`: `/admin/usuarios`, `/admin/roles`, `/mantenimiento/oficinas`.
- Hub `/admin` no abre usuarios/roles/oficinas; sí puede abrir `/admin/comisiones`.
- Padre SEGURIDAD no se mapea a `/admin`.
- Escrituras de usuario/caja/medios: `CreditoRolEncargadoOAdministrador`. Catálogo de roles: solo `CreditoRolAdministrador`.
- `UsuarioAdminScope.AlcanceRed` = `EsCentral && ActorEsAdministrador`. Encargado en Central **no** ve la red.
- Alcance 2026-10-24 / 2026-11-26: sucursal no ve ni edita sedes ajenas; quitar de sede ≠ borrar la cuenta. Central admin reemplaza el set de oficinas y limpia `UsuarioRol` huérfanos.

## 7. Criterios de aceptación

> **Documentación:** criterios redactados al 100%. Las casillas registran **evidencia de ejecución** (Development / preprod), no huecos de spec.

- [ ] Ítem USUARIO abre listado; sin ítem, 403 de ruta aunque exista el padre SEGURIDAD.
- [ ] Guardar usuario y asignar oficina/rol permite login SPA en esa oficina.
- [ ] Roles se asignan **por oficina** (`UsuarioRol`); la UI muestra resumen de todas las sedes y edita una sede a la vez.
- [ ] Resetear clave deja `123456` verificable por el hasher (claro legado o `$pbk2$`).
- [ ] Rol + menús cambia `usp_MenuLst` en el siguiente login (solo la oficina elegida en login).
- [ ] `/admin/comisiones` no inventa liquidación.
- [ ] Gestor no llama `POST /usuarios/guardar` (403).
- [ ] Admin de sucursal no lista usuarios que no tienen `UsuarioOficina` en su sede.
- [ ] Admin de sucursal no desactiva `Usuario.Estado`; solo quita o reincorpora en su sede.
- [ ] Central con «Ver toda la red» ve la columna Sedes.

## 8. Desviaciones

- 2026-09-10 — Comisiones: paridad del vacío del MVC ([BITACORA](../migration/BITACORA-DESVIACIONES.md))
- **2026-10-17 — Roles por oficina:** menú/login = `UsuarioRol` de la sede elegida; no son globales. UX de Usuarios aclara resumen multi-sede ([BITACORA](../migration/BITACORA-DESVIACIONES.md)).
- **2026-10-24 — alcance sucursal vs Central:** listado, alta, roles y desactivar acotados a la oficina JWT; Central ve la red. No son islas (un login, varias `UsuarioOficina`).

Password: [PASSWORD-STORAGE-ROADMAP.md](../migration/PASSWORD-STORAGE-ROADMAP.md) (columna 256).

## 9. Pruebas y evidencia

- API: `usuariosadminendpointtests`, `roladminendpointtests`, `oficinaendpointtests`, `usuariopasswordhashertests`
- SPA: `menuRouteAccess.test.ts` (padre SEGURIDAD; hub admin vs usuarios; comisiones), `resolvespapathfrommenuitem.test.ts`
- Smoke: admin crea usuario de prueba, asigna GESTOR + oficina, login en SSD-01

## 10. Go-live

Listo en Development. Preprod: un alta real + reset de clave y comprobar MVC y SPA con la misma fila.
