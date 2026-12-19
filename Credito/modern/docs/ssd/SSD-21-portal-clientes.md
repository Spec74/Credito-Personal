# SSD-21 — Portal de Clientes PWA

**Estado:** as-built · 2026-12-09 · acceso rediseñado 2026-12-19 (activación con código + PIN, §11) · desplegado en Cloudflare Workers + Assets (`credito-portal-clientes`)  
**Código:** `Credito.Modern.PortalClientes/` (PWA React + Vite) · `Credito.Modern.Api/portalclientes/` · `Credito.Modern.Application/portalclientes/` · `Credito.Modern.Infrastructure/portalclientes/`  
**SQL:** `Credito/modern/deploy/sql/2026-12-09-portal-clientes.sql` · `2026-12-19-portal-clientes-activacion.sql`  
**Fuente legacy:** módulo nuevo (no existía en MVC legado).

## 1. Propósito y actores

Permitir que cada cliente consulte desde su celular sus créditos vigentes e históricos, su cronograma de cuotas, su historial de pagos y descargue comprobantes/cronogramas en PDF sin consumir cuentas ni permisos del ERP interno.

| Rol | Uso |
|-----|-----|
| Cliente (`ClientePortal`) | Activa su acceso con un código de un solo uso, crea su PIN de 6 números y luego ingresa con DNI + PIN; consulta créditos, cronograma, pagos y PDF |
| Back-office (`ADMINISTRADOR` / `ENCARGADO` / gestor con permiso Clientes) | Habilitar acceso o restablecerlo (olvidó su PIN) desde `ClientesPage` (modal en ERP); el sistema entrega el código y el mensaje de WhatsApp |

## 2. Alcance

**Entra**

- PWA independiente y ultra-ligera (`Credito.Modern.PortalClientes`), mobile-first, sin dependencias del shell ERP ni de Ant Design pesado.
- Tabla `CREDITO.ClientePortalAcceso` (idempotente) con hash PBKDF2 del PIN y del código de activación, intentos fallidos / bloqueo, y bitácora `CREDITO.ClientePortalAccesoLog` (habilitado, restablecido, activado, bloqueado…).
- Autenticación JWT **totalmente aislada** del ERP (audience y claims propios de cliente; un token de cliente no puede invocar ningún endpoint `/api/v1/*` del ERP y viceversa).
- Vistas: Login (DNI + PIN), Activar acceso, Cambio de PIN, Mis créditos, Detalle + Cronograma de cuotas, Historial de pagos y descarga de PDF.
- Instalación como app: íconos PNG (192/512/maskable/Apple), aviso de instalación en Android y guía manual en iOS Safari.
- Modal en `ClientesPage` del ERP para habilitar acceso, restablecer, y enviar el enlace de activación por WhatsApp.

**No entra**

- Pagos en línea / pasarela de pagos (consulta y seguimiento; el cobro sigue por caja/gestor en SSD-03).
- Edición de datos personales del cliente desde el portal.

## 3. Paridad MVC

Módulo 100% nuevo en `Credito.Modern`. No tiene contraparte en `Credito/Web`.

## 4. Contrato de datos

| Objeto SQL | Uso |
|------------|-----|
| `CREDITO.ClientePortalAcceso` | PIN (`ClaveHash`, nulo hasta activar), código de activación (`CodigoActivacionHash/Expira/Intentos`), estado, bloqueo por `PersonaId` |
| `CREDITO.ClientePortalAccesoLog` | Bitácora de eventos del acceso (quién habilitó/restableció y cuándo) |
| `CREDITO.Credito`, `CREDITO.PlanPago`, `CREDITO.MovimientoCaja` | Consultas de solo lectura estrictamente filtradas por el `PersonaId` del JWT del cliente |

## 5. API y SPA

| Pieza | Ruta / detalle |
|-------|----------------|
| Endpoints cliente | `/api/v1/portal-cliente/auth/activar`, `/auth/login`, `/auth/cambiar-clave` (PIN), `/auth/me`, `/mis-creditos`, `/mis-creditos/{id}`, `/mis-creditos/{id}/plan-pagos-pdf`, `/mis-creditos/{id}/estado-credito-pdf` |
| Endpoints back-office | `/api/v1/clientes/{personaId}/portal-acceso` (estado), `/provisionar` (habilitar o restablecer: devuelve el código una sola vez), `/estado` (activar/desactivar); protegidos por política ERP |
| Hosting PWA | Cloudflare Workers + Assets (`credito-portal-clientes`, `wrangler.toml`), `VITE_API_BASE_URL` → API Azure `/api/v1` |

## 6. Seguridad

- JWT aislado con audience propia (`Credito.Modern.PortalClientes`) y claim de `PersonaId`.
- PIN y código de activación almacenados solo con PBKDF2 (`$pbk2$`); el código en claro se muestra una vez al personal y no se guarda.
- Toda consulta filtra por `PersonaId` del token (sin IDOR por `creditoId` ajeno).
- CORS explícito en `api-credito-ocr` (`BrowserCors__AllowedOrigins__*`) incluyendo el dominio de la PWA de clientes.

## 7. Criterios de aceptación

- [x] Script `2026-12-09-portal-clientes.sql` idempotente aplicado en local y en Azure SQL `CREDITO`.
- [x] Habilitar/resetear clave temporal desde `ClientesPage` en ERP.
- [x] Login cliente → cambio obligatorio de clave → consulta de créditos, cronograma, pagos y PDF en móvil.
- [x] Token de cliente rechazado (401/403) en endpoints internos del ERP.
- [x] Build de `Credito.Modern.PortalClientes` + pruebas xUnit/Vitest en verde.

## 8. Desviaciones

Ver [BITACORA-DESVIACIONES.md](../migration/BITACORA-DESVIACIONES.md) (entrada 2026-12-09).

## 9. Pruebas y evidencia

- Pruebas xUnit en `Credito.Modern.Tests` (aislamiento JWT, flujo login/cambio clave, consultas por `PersonaId`).
- Build Vite PWA verificado en `Credito.Modern.PortalClientes`.

## 10. Estado de go-live

**Listo y en producción** (API en `api-credito-ocr` + PWA en Cloudflare Workers + Assets).

## 11. Acceso del cliente: decisión de diseño (2026-12-19)

**Problema.** El esquema anterior obligaba a: entregar una clave temporal → el cliente la usa para entrar → la teclea otra vez como "clave actual" → crea una contraseña. Muchos pasos, claves que circulan por chat y contraseñas que el cliente olvida.

**Opciones evaluadas**

| Opción | Seguridad | Fricción | Veredicto |
|--------|-----------|----------|-----------|
| A. Primera entrada solo con DNI y luego crear clave | **Insegura**: el DNI no es secreto; cualquiera podría reclamar la cuenta antes que el cliente y ver su saldo, pagos y datos personales (Ley 29733). | Mínima | Rechazada |
| B. Clave temporal por defecto + cambio obligatorio (anterior) | Aceptable | Alta (3 pantallas, clave tecleada dos veces) | Reemplazada |
| C. **Código de activación de un solo uso + PIN de 6 dígitos** | Alta: el personal verifica la identidad al entregar el código; vence en 72 h; un solo uso; 5 intentos | Baja: abre enlace → crea PIN → entra | **Adoptada** |
| D. OTP por SMS/WhatsApp automático para auto-registro y olvido | Alta | Mínima, sin intervención del personal | **Fase 2** (requiere proveedor de mensajería y costo por envío) |

**Flujo adoptado**

1. **Habilitar / restablecer (personal):** `ClientesPage` → modal → el sistema genera un código de 6 dígitos (CSPRNG), guarda solo su hash PBKDF2, vigencia 72 h, y muestra un mensaje listo para WhatsApp con un enlace `…/#/activar?d=<DNI>&c=<código>`. El código va en el fragmento (`#`) para que no llegue a servidores ni registros; la PWA lo borra de la barra de direcciones al abrir.
2. **Activar (cliente):** abre el enlace (DNI y código ya cargados), crea su PIN de 6 números y entra directo con la sesión iniciada. Sin clave temporal ni segundo cambio.
3. **Ingresar:** DNI + PIN. El DNI puede quedar recordado en el equipo (opcional, desmarcable). Quien tenga una contraseña con letras del esquema anterior usa "Mi clave tiene letras".
4. **Olvidó su PIN:** el personal usa "Restablecer acceso": el PIN anterior deja de servir inmediatamente y se emite un código nuevo (mismo flujo).

**Controles de seguridad**

- Código: 6 dígitos, un solo uso (el `UPDATE` condicionado por el hash impide dos activaciones simultáneas), 72 h, 5 intentos y luego se invalida.
- PIN: exactamente 6 dígitos; se rechazan repetidos, secuencias (123456/654321), patrones (ABABAB, ABCABC, AABBCC), lista corta de PIN comunes y PIN formados con el DNI (NIST SP 800-63B §5.1.1.2). Reglas en `PortalCredencialPolicy` (fuente de verdad, backend) con espejo en la PWA solo para feedback inmediato.
- Fuerza bruta: bloqueo de 15 min tras 5 PIN errados + rate limiting por IP (`auth-login`, también en `/auth/activar`).
- Enumeración: DNI inexistente, acceso sin PIN y PIN errado devuelven el mismo mensaje y gastan el mismo tiempo (hash de relleno).
- Auditoría: `ClientePortalAccesoLog` registra HABILITADO, RESTABLECIDO, ACTIVADO, PIN_CAMBIADO, BLOQUEADO, CODIGO_INVALIDADO, DESACTIVADO y REACTIVADO, con el usuario que actuó.
- Compatibilidad: las cuentas del esquema anterior siguen funcionando; si aún tienen clave temporal, la PWA las lleva a crear su PIN.

**Calidad (referencias)**: ISO/IEC 25010 (usabilidad, seguridad, mantenibilidad), OWASP ASVS V2 (autenticación), WCAG 2.2 AA (etiquetas ARIA, errores asociados al campo, objetivos táctiles ≥ 44 px, foco visible, `prefers-reduced-motion`), PWA installable (íconos PNG 192/512/maskable, aviso iOS).

**Fase 2 (no implementada)**: auto-servicio de "olvidé mi PIN" con OTP por WhatsApp/SMS; recordar dispositivo con biometría (WebAuthn, ya existe para el ERP); alcance por oficina en los endpoints de habilitación del personal.
