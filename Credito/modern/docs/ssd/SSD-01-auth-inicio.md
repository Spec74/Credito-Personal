# SSD-01 — Autenticación, menú e inicio

**Estado:** as-built · 2026-12-02 (huella) · ver validación transversal [SSD-12](SSD-12-validacion.md)  
**Código:** `/login`, `/inicio` · `/api/v1/auth/*`, `/api/v1/menu`, `/api/v1/dashboard/*`  
**Fuente legacy:** `HomeController.Autenticar`, `_Layout.cshtml` (menú + Dashboard), `Dashboard/Admin`, `Dashboard/Gestor`  
**Doc de ingeniería:** [dashboard_migracion.md](../dashboard_migracion.md), [PASSWORD-STORAGE-ROADMAP.md](../migration/PASSWORD-STORAGE-ROADMAP.md), [MODERN-E2E-LOGIN-MENU.md](../migration/MODERN-E2E-LOGIN-MENU.md), [PLATFORM-HARDENING.md](../PLATFORM-HARDENING.md)  
**Cómo se conecta:** [COMO-LEER-EL-CODIGO.md](../COMO-LEER-EL-CODIGO.md)

## 1. Propósito y actores

Entrar al sistema, obtener menú por oficina/usuario y aterrizar en el tablero o mapa de módulos.

| Rol | Inicio |
|-----|--------|
| Analista (sin admin) | Tablero personal `/inicio` (KPIs, mora, ranking, podio, meta mes si hay cierre gerencial) |
| Administrador Central (`IndPrincipal`) | **Tablero Red** por defecto (consolidado + liga de sedes); selector sede → tablero operativo; `?vista=modulos` mapa; `?vista=analista` si también es ANALISTA |
| Administrador sucursal | Tablero gerencial de **su oficina JWT** (sin Red) |
| Gestor / cajero / encargado / aprobador | Mapa de módulos (hub), filtrado en enlaces de crédito |
| Todos | Menú lateral desde `usp_MenuLst` con `ruta` SPA canónica (`MenuSpaPathResolver`) |

## 2. Alcance

**Entra**

- Login SPA (layout Gemini + logo CrediX encima del formulario), refresh JWT, `/auth/me`, hora SQL
- Huella del equipo (WebAuthn): primer ingreso con clave ofrece activarla; el siguiente es un toque. No guarda la huella: solo la llave pública
- Validación FE de acceso (`loginFormValidation`: open-redirect, límites, oficina del catálogo) + cooldown local ante fallos / HTTP 429
- Esquema de color (toggle en login y cabecera, SSD-19; tokens propios en `credix-login.css`)
- Campos de login con marco estable ante autofill Chrome (sin “sin formato” hasta el primer clic; SSD-19)
- Resolución de menú → `MenuItemDto.ruta` en API (`MenuSpaPathResolver`); FE navega y ACL solo por `ruta` (sin mapa MVC en cliente)
- Tableros analista y admin (oficina JWT; Central: Tablero Red + `?sedeId=` en `/dashboard/admin/*`)
- Ranking/podio analista (`usp_DashboardRanking` / `usp_DashboardTopAnterior`) y meta mes (cierre gerencial)
- Almacenamiento de clave (claro legado o `$pbk2$`) y migración perezosa

**No entra**

- Usuarios, roles, oficinas (CRUD) → SSD-08
- Operaciones de cada módulo (crédito, caja, …)
- Alertas persistentes / umbrales configurables (Fase C pendiente)
- `POST /api/v1/dev/token` (solo Development; no es login de negocio)

## 3. Paridad MVC

| Legacy | SPA | Observación |
|--------|-----|-------------|
| `/Home/Login` | `/login` | Oficinas activas + usuario/clave/oficina; logo `public/brand/credix.png` sobre el formulario |
| `/Home/Index` | `/inicio` | Dashboard o hub según rol |
| Dashboard en `_Layout` | Ítem fijo «Dashboard» → `/inicio` | |
| `Dashboard/Admin` | `/inicio` | Ítem REPORTES → DASHBOARD |
| `Dashboard/Gestor` | `/inicio` | Tablero analista si el rol es ANALISTA |
| Menú `usp_MenuLst` | `AppShell` | Padres no navegan; hijos sí |

Padres (CREDITO, REPORTES, SEGURIDAD, MANTENIMIENTO) no se mapean a hubs: el SP los une y ampliaría permisos.

## 4. Contrato de datos

| Procedimiento / tabla | Uso |
|-----------------------|-----|
| `MAESTRO.Usuario`, `UsuarioOficina`, opcional `MAESTRO.Acceso` | Login (paridad MVC) |
| `MAESTRO.UsuarioHuella`, `MAESTRO.UsuarioHuellaReto` | Credencial WebAuthn (llave pública) y reto de un solo uso. Script `deploy/sql/2026-12-02-usuario-huella.sql` |
| `ClaveUsuario` nvarchar(256) | Claro o hash `$pbk2$` (PBKDF2) |
| `MAESTRO.usp_MenuLst` | Menú por oficina y usuario |
| `CREDITO.usp_FechaBD` | Reloj de negocio |
| Tableros KPIs | Batch Dapper en C# (paridad; `usp_DashboardAdmin*` / `usp_DashboardGestor*` no usados en runtime por timeout / no versionados) |
| Ranking / podio | `CREDITO.usp_DashboardRanking`, `CREDITO.usp_DashboardTopAnterior` |
| Mora drill | `CREDITO.usp_DashboardGestorClientesMora` |
| Meta mes analista | Avance cierre gerencial (`ICierreGerencialReadService`) |

La verificación de clave es en C# (`UsuarioPasswordHasher` / `UsuarioPasswordHasherCompat` en MVC). No es `ClaveUsuario == clave` en SQL.

## 5. API y SPA

| Método y ruta | Política | Pantalla |
|---------------|----------|----------|
| `POST /api/v1/auth/login` | Anónimo + rate limit `auth-login` | `/login` |
| `POST /api/v1/auth/huella/registro/opciones` y `…/verificar` | JWT + `auth-login` | Activar huella tras el login con clave |
| `POST /api/v1/auth/huella/acceso/opciones` y `…/verificar` | Anónimo + `auth-login` | Ingresar con huella; emite el mismo JWT |
| `POST /api/v1/auth/refresh` | Anónimo + rate limit `auth-refresh` (cuerpo = refresh JWT) | Sesión |
| `GET /api/v1/auth/me` | `CreditoUser` | Shell (roles + `nombreUsuario` vivos desde MAESTRO; ids del JWT) |
| `GET /api/v1/menu` | Sin política JWT; Bearer o query si `Menu:PermiteParametrosQuery` | Shell |
| `GET /api/v1/oficinas` | Anónimo (combo del login) | `/login` |
| `GET /api/v1/database-time` | Anónimo (`usp_FechaBD`) | Reloj |
| `GET /api/v1/dashboard/analista` | `CreditoRolPrendario` (ANALISTA o admin) | `/inicio` |
| `GET /api/v1/dashboard/analista/clientes-mora` | idem | Modal mora |
| `GET /api/v1/dashboard/admin` | `CreditoRolAdministrador` | `/inicio` sede |
| `GET /api/v1/dashboard/admin/shell` | `CreditoRolAdministrador` | `/inicio` sede (rápido) |
| `GET /api/v1/dashboard/admin/detalle` | `CreditoRolAdministrador` | `/inicio` sede (diferido) |
| `GET /api/v1/dashboard/admin/red` | `CreditoRolAdministrador` + Central | `/inicio` Red |
| `GET /api/v1/dashboard/admin/mapa-clientes` | `CreditoRolAdministrador` (+ `?sedeId=` Central) | Mapa gerencial Inicio |
| `GET /api/v1/geo/search`, `/api/v1/geo/reverse` | JWT + rate limit | Geocodificación OSM (Nominatim proxy) |

`Auth:MigracionClavePerezosa`: true en Development, Staging, PreProduction, Production; false en tests. `dev/token` no reescribe claves.

## 6. Seguridad

- Claims `vendix:usuario_id`, `vendix:oficina_id`, `vendix:usuario_oficina_id`, roles `ClaimTypes.Role`.
- `/auth/me` y el refresh releen `MAESTRO.UsuarioRol` / `NombreUsuario` para no mostrar roles o login tipado obsoletos.
- Tableros de sede acotados a JWT o `sedeId` permitido (Central).
- Tablero Red solo Central (`IndPrincipal`); sucursal → 403.
- Token WhatsApp / ApiPerú / JWT signing key fuera de Git.
- `Hosting:AllowDevToken` solo Development.
- **Login SPA (2026-11-28):** `location.state.from` solo vía `resolveLoginReturnTo` → `parseInternalPath` (rechaza `//…`, URLs absolutas y loop `/login`). Mensajes 401 genéricos (`authLoginError`). Rate limit API `auth-login` + cooldown FE escalonado / 30 s ante 429. Sin filtrar existencia de usuario.
- **Huella (2026-12-02):** la llave privada no sale del equipo. El servidor guarda `PublicKey` y un reto en SQL (válido entre instancias de Azure). El origen tiene que ser `https://credito-personal.sulcaparedescristian.workers.dev`, `https://credito-personal.vercel.app` (sin `/` final) o un origen ya permitido en `BrowserCors`. `localhost` vale en cualquier puerto. Hasta 8 credenciales activas por usuario y oficina. Si el contador de firmas retrocede, la credencial se desactiva.

## 7. Criterios de aceptación

> **Documentación:** criterios redactados al 100%. Las casillas registran **evidencia de ejecución** (Development / preprod), no huecos de spec.

- [x] Login SPA con usuario real (no `dev/token`) entra y carga menú. — [SMOKE-SIGN-OFF](../SMOKE-SIGN-OFF.md) Vercel/`admvendix` 2026-10-09 (cutover local `:9080` sigue en SSD-00)
- [ ] Misma clave vale en MVC tras hash `$pbk2$` (hasher compat). — pendiente humo cruzado MVC+API en preprod
- [x] Analista ve tablero personal (KPIs; ranking/podio/meta si hay datos). — `smoke-local-api` / strangler Docker 2026-11-18
- [x] Admin Central ve Tablero Red (`GET …/admin/red` 200). — smoke Docker 2026-11-18
- [x] Admin sucursal no ve Red (`GET …/admin/red` 403). — smoke Docker 2026-11-18
- [x] Reportes → Dashboard abre `/inicio`, no Informes. — `MenuSpaPathResolverTests` + menú con `ruta`
- [x] Padre CREDITO/SEGURIDAD no habilita consulta ni usuarios. — `menuRouteAccess.test.ts` + ACL SMOKE 2026-10-10
- [ ] Refresh rota access token; Bearer vencido → 401 y re-login. — pendiente humo SPA refresh
- [x] `dev/token` no existe fuera de Development (Production). — Azure HTTP 404 [SMOKE-SIGN-OFF](../SMOKE-SIGN-OFF.md) 2026-10-09

## 8. Desviaciones

- **2026-12-02 — Login autofill / padding:** marco y fondo en el contenedor; input transparente; `:-webkit-autofill` / `:autofill` + animación `credix-login-autofill` y clase `is-autofilled`; padding fijo para que el texto no choque con icono ni borde ([BITACORA](../migration/BITACORA-DESVIACIONES.md), [SSD-19](SSD-19-color-scheme.md)).
- **2026-12-02 — Huella WebAuthn y color del login:** ingreso con la huella del equipo; botón claro `#0f4c68`, oscuro `#1f7a9c`; esferas oscuras sin celeste lavado ([BITACORA](../migration/BITACORA-DESVIACIONES.md)).
- **2026-11-28 — Login Gemini + endurecimiento + logo:** UI dos columnas: «BIENVENIDO A» → logo → frase corta (móvil igual encima del form); validación/cooldown FE; PNG `credix.png` 440×174 ([BITACORA](../migration/BITACORA-DESVIACIONES.md)).
- **2026-11-18 — Tablero Red + ranking/meta:** consolidado Central, `usp_DashboardRanking` / TopAnterior y meta mes ([BITACORA](../migration/BITACORA-DESVIACIONES.md), [dashboard_migracion.md](../dashboard_migracion.md)).
- 2026-10-17 — `/auth/me` roles JWT obsoletos + nombre tipado vs `NombreUsuario` ([BITACORA](../migration/BITACORA-DESVIACIONES.md))
- 2026-09-10 — tableros Inicio acotados a oficina JWT ([BITACORA](../migration/BITACORA-DESVIACIONES.md))
- **2026-10-24 — Central `sedeId`:** el tablero gerencial puede mostrar otra sede sin re-login ([004-alcance-red](../speckit/004-alcance-red/spec.md)).
- 2026-09-09 — `menutree` duplicado / iconos

Password: roadmap (columna 256, flag perezoso). No es desviación financiera.

## 9. Pruebas y evidencia

- API: `loginendpointtests`, `authmeendpointtests`, `usuariopasswordhashertests`, `dashboardadminendpointtests`, `dashboardanalistaendpointtests`
- SPA: `loginFormValidation.test.ts`, `authLoginError.test.ts`, `creditoOperacionPermisos.test.ts` (quién ve cada tablero), `resolvespapathfrommenuitem.test.ts` (Dashboard/Admin, padres nulos), `menuRouteAccess.test.ts`
- Smoke: `deploy/scripts/smoke-local-api.ps1` (health, 401, token, me, menu, database-time, Red 200/403, analista 200) — OK Docker `:5080` 2026-11-18
- Smoke: `deploy/scripts/smoke-strangler-proxy.ps1` (igual + reportes, ventas lectura, MVC upstream) — OK Docker `:9080` 2026-11-18
- Build SPA login 2026-11-28: `tsc -b` + `vite build` OK; vitest login 7/7 OK

## 10. Go-live

Listo en Development. Preprod: login real + menú por rol; confirmar `ALTER ClaveUsuario` en esa base antes de confiar en la migración perezosa.
