# Modern E2E — Login y menú

Spec SSD: [SSD-01-auth-inicio.md](../ssd/SSD-01-auth-inicio.md). Endurecimiento: [PLATFORM-HARDENING.md](../PLATFORM-HARDENING.md) §4b.

## Flujo

1. `GET /api/v1/oficinas` alimenta el combo (anónimo).
2. La SPA valida campos (`loginFormValidation`) antes del POST.
3. `POST /api/v1/auth/login` valida usuario, oficina y acceso (rate limit `auth-login`).
4. La SPA guarda sesión JWT en `AuthProvider` (`recordarSesion` → access localStorage / refresh según política).
5. `GET /api/v1/auth/me` confirma claims vivos desde MAESTRO.
6. Menú: `usp_MenuLst` + `MenuSpaPathResolver` → `ruta` canónica; el FE navega y aplica ACL solo con `ruta` (sin mapa MVC en el cliente).
7. Post-login navega a `resolveLoginReturnTo(state.from)` (default `/inicio`). Si el equipo tiene huella y este navegador aún no la activó, se ofrece **Activar huella** antes de entrar.
8. Ingresos siguientes en ese navegador: **Ingresar con huella** → `POST /api/v1/auth/huella/acceso/opciones` y `…/verificar` (mismo JWT que el login con clave).

## Huella

Script `deploy/sql/2026-12-02-usuario-huella.sql` en local y en Azure. La llave privada queda en el equipo. Orígenes permitidos: `https://credito-personal.sulcaparedescristian.workers.dev` y `https://credito-personal.vercel.app` (sin barra final). Un 401 borra el atajo de este navegador.

## UI / marca

- Orden: «BIENVENIDO A» → logo `public/brand/credix.png` → frase corta.
- Desktop: stack en columna izquierda; formulario a la derecha.
- Móvil: mismo stack encima del formulario; una columna con scroll.
- Tema: toggle sol/luna (SSD-19). Botón claro `#0f4c68`, oscuro `#1f7a9c`. Esferas oscuras en petróleo saturado, sin degradado blanquecino.

## Validación

Probar usuarios gestor, cajero, encargado, aprobador y gerente. Confirmar que cada rol ve solo rutas permitidas y que los ítems MVC conocidos redirigen a SPA cuando existe pantalla moderna.

Unitarios FE: `loginFormValidation.test.ts`, `authLoginError.test.ts`, `internalReturnTo.test.ts` (open-redirect).
