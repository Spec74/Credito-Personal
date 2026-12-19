# Bitácora de desviaciones respecto al legacy

Registro de cada punto donde el sistema moderno se aparta del comportamiento del MVC legacy,
con el motivo. Existe para que cualquier diferencia de resultado frente al sistema viejo tenga
una respuesta documentada en lugar de una discusión.

### 2026-12-09 — Bóveda por oficina y apertura limpia Día 1

**Qué hay:** `boveda-red-posicion` filtra a la oficina JWT salvo `ADMINISTRADOR` en Central (`BovedaConsultaAccess.PuedeConsultarRed`); `saldos-caja-diario-boveda` exige `c.OficinaId = b.OficinaId`. Script de auditoría solo lectura `2026-12-09-auditoria-boveda-cajas-oficinas.sql`. Para el corte desde legacy cerrado, gerencia confirmó que solo el efectivo de cabecera es real (`S/ 112,503.00` al 09/12): en Día 1 se limpian saldos digitales ficticios en `BovedaCuenta` de la bóveda abierta, se conserva intacto el historial y se marcan `6–8` como `OBSOLETO`.

**Qué no hay:** no se borran medios ni movimientos históricos; no se hacen egresos "OTROS" en producción legacy.

**Por qué:** evitar fugas entre oficinas en consultas de bóveda/cajas y arrancar el moderno con `SumaMedios = SaldoFinal` (`Diferencia = 0.00`) sin perder trazabilidad.

### 2026-12-09 — Portal de Clientes PWA, Proyecciones diarias y Clientes drawer

**Qué hay:**
- **Portal de Clientes (`Credito.Modern.PortalClientes`):** PWA independiente (Cloudflare Workers + Assets) con JWT aislado (`portal_typ=cliente`), provisión de clave temporal de 6 dígitos desde Clientes y cambio obligatorio al primer ingreso; vista de créditos activos/cancelados, cronograma e historial de pagos con branding CrediConfiable (sin botones de descarga PDF por decisión operativa).
- **Proyecciones diarias:** módulo por sede para registro diario por analista y medición de cumplimiento en la tarde (buscador, paginación 10/20/50, columnas agrupadas y responsive); `ENCARGADO` de sede accede a su dashboard gerencial y a proyecciones de su oficina; `ADMINISTRADOR` en Central ve toda la red.
- **Clientes:** clic en fila abre drawer lateral de acciones rápidas (`maskClosable`) con Ver créditos, Ver/editar, Nuevo crédito personal, Nuevo crédito prendario y Acceso Portal de Clientes; se retiró la columna redundante de acciones.

**Qué no hay:** acceso de clientes al JWT de personal ni exposición de formatos internos con firmas.

**Por qué:** separar seguridad del portal público, dar seguimiento diario a analistas por sede y agilizar la navegación de Clientes en PC y móvil.

### 2026-12-02 — Onboarding contextual, consulta crédito y login autofill

**Qué hay:** guía SSD-20 con **15 tips** en 5 grupos (navegación, crédito, caja, clientes, informes); un tip por visita; checklist en `?` y Apariencia. Consulta `/credito/consulta` sin capas legacy (toolbar plana, resumen liviano, plan con acento lateral, ficha cliente colapsada). Buscador dock Credix (sticky solo móvil). Login: marco estable con autofill Chrome (sin “sin formato” hasta el clic; padding icono↔texto).

**Qué no hay:** tour modal al login; tips por rol filtrados en servidor (el catálogo es FE; anclas ausentes = no se muestra).

**Por qué:** el cimiento de 7 tips era superficial; la consulta seguía ruidosa; Chrome pisaba el estilo de usuario/clave al recargar.

### 2026-12-02 — Cierre gerencial: vacío controlado y layout Credix

**Qué hay:** periodo pasado sin cierre CER deja de tumbar la pantalla con
409 genérico; el API devuelve filas vacías + `aviso`. Excel sin datos
responde 409 con mensaje claro (antes 404 → toast «Error HTTP 404»).
Estado «Sin datos» cuando no hay filas. Filtros Productiva/Especial con
leyenda y base en `MetaGerencialAnalista.TipoCartera`. Layout con gap,
filtros en columna en móvil y tokens Credix.

**Qué no hay:** no se inventan las 19 carteras si no existen en
`MetaGerencialAnalista` / cierre CER.

**Por qué:** pocos registros o meses sin cierre no deben verse como fallo
opaco; la UI no debe pegar filtros ni fingir cierre oficial vacío.

### 2026-12-02 — Morosos: salto a consulta, responsive y menú SQL

**Qué hay:** «Ver crédito» abre `/credito/consulta` cuando hay un solo
crédito en mora (`CreditoId` en `usp_MorosidadEmpresa`). Varios créditos
abren el listado de la persona en consulta. Filtros con gap y columna
completa en móvil. Script de menú para Morosos y Cierre gerencial bajo
REPORTES (solo admin).

**Qué no hay:** ficha intermedia enriquecida; encargado sin RolMenu ni
override no ve el módulo.

**Por qué:** tres clics hasta el plan de pago era demasiado; los selects
pegados fallaban en pantallas chicas; el menú sintético no vivía en
`MAESTRO`.

### 2026-12-02 — Huella WebAuthn y login petróleo

**Qué hay:** ingreso con la huella o el rostro del equipo (WebAuthn). El primer acceso sigue siendo usuario y clave; después se puede activar la huella en ese navegador. `MAESTRO.UsuarioHuella` guarda solo la llave pública; `MAESTRO.UsuarioHuellaReto` guarda el reto de un solo uso. Orígenes: Cloudflare `https://credito-personal.sulcaparedescristian.workers.dev` y Vercel `https://credito-personal.vercel.app`, más los de `BrowserCors`. El botón del login vuelve a `#0f4c68` en claro y `#1f7a9c` en oscuro. Las esferas oscuras no usan el stop `#8cb6e8`.

**Qué no hay:** no se almacena la huella ni la llave privada. No hay un selector de todos los usuarios del equipo.

**Por qué:** el ingreso con clave es lento en el celular, y el celeste lavado del modo oscuro no se leía como marca.

### 2026-11-30 — Menú móvil, GAD tipado y Egreso/Ingreso digital

**Qué hay:** drawer móvil con `maskClosable` + swipe desde borde izquierdo
(abrir) / swipe izquierda (cerrar); hamburguesa sigue como respaldo. GAD/CxC
acepta medios de `OficinaMedioPago` (Central/sucursal) con **QR dinámico +
celular/cuenta/CCI** (`CobroMedioInstrucciones` + monto), fecha voucher y
`MovimientoCajaExtension` → Verificar pagos / bloqueo cierre. Egreso/Ingreso
usa chips de medio + extensión digital (QR solo en ingresos); el saldo de caja
se actualiza en el SP y fluye a bóveda en transfer/cierre masivo.

**Qué no hay:** embudo automático digital→efectivo en E/S; clave de egreso
sigue siendo gate de UI (paridad legacy).

**Por qué:** menú solo con X era poco usable en móvil; GAD forzaba efectivo
sin datos de cobro; E/S tipaba medio pero no entraba al circuito de verificación.

### 2026-11-30 — Asignar caja: desglose de medios + dotación digital

**Qué hay:** `GET monto-boveda-asignacion` sigue exponiendo `monto` = **efectivo**
(SI de apertura) y ahora también `medios[]` (desglose). SPA de asignar muestra
el desglose, permite **SI = 0** y, opcionalmente, líneas de **dotación digital**
que tras abrir ejecutan `transferir-boveda-caja` (mismo medio 1:1). No convierte
BCP→efectivo. Caja chica: solo efectivo. `AsignarCajaResponse` incluye `cajaId`.

**Qué no hay:** el SI de `CajaDiario` no mezcla digitales (conteo/cierre siguen
efectivo-céntricos). No hay embudo automático al asignar.

**Por qué:** fondeo Central→sucursal en BCP dejaba efectivo = 0 y el encargado
creía que no podía abrir; el camino correcto es abrir + dotar el medio, no
forzar Entre medios BCP→efectivo.

### 2026-11-30 — Aprobación única (PEN/AP1 → APR)

**Qué hay:** un solo clic **Aprobar** deja el crédito en **APR** (listo para
desembolso). API `AprobarAsync` valida PEN|AP1; si es PEN registra Nivel 1 y
luego ejecuta `usp_Credito_Upd` opcion=1 en la misma transacción. Créditos
legacy en AP1 también aprueban en un paso. UI sin «1ª/2ª».

**Qué no hay:** segundo paso obligatorio para el operador. El estado AP1 sigue
existiendo solo como residuo histórico en bandeja hasta aprobar/rechazar.

**Por qué:** el doble paso incomodaba (mismo rol ya unificado APROBADOR/
ENCARGADO); el SP definitivo ya no exigía estar en AP1.

### 2026-11-30 — Encargado de sede aprueba créditos (personal y prendario)

**Qué hay:** política `CreditoRolAprobarCredito` / `HasAprobarCredito` =
`APROBADOR` **o** `ENCARGADO` **o** admin. Aplica a `POST aprobar-credito` y
`POST rechazar-credito`. SPA: `puedeAprobarCreditoUi`. Listado sigue filtrando
`OficinaId` JWT (Central y sucursales independientes). Flujo: analista genera
(`usp_Credito_Ins` → PEN) → encargado/aprobador **aprueba una vez** → APR.

**Qué no hay:** ENCARGADO no gana anular/prorrogar/cambiar analista (siguen
APROBADOR|ADMIN).

**Por qué:** el menú plantilla del encargado ya incluía APROBACION, pero la
API/UI solo dejaban APROBADOR/ADMIN: veía la bandeja y no podía actuar.

### 2026-11-29 — Login: colores de empresa + un solo ojito

**Qué hay:** `credix-login.css` deja el petrol/cian Gemini y usa tokens de
marca (`#114885` / `#2e69ae` / `#3DB5EA`) en claro y oscuro (acción oscura
`#2e69ae`, SSD-19). Se oculta `::-ms-reveal` / autofill webkit para que no
duplique el botón mostrar contraseña.

**Qué no hay:** rediseño de layout; el split Gemini se mantiene.

**Por qué:** el login debe reconocerse como CrediConfiable, no como plantilla
teal genérica; Edge/Chrome añaden un segundo ojo nativo.

### 2026-11-29 — Cobro digital: sin captura OCR de constancia

**Qué hay:** en cobro (diario / cobro campo / mixto) el medio digital muestra
**QR dinámico**, celular, N° cuenta y CCI (copiables). La hora del voucher se
**tipifica** con `FechaHoraDigitalField`. Se retiró `VoucherValidarCaptura` y el
cliente FE `voucherValidacion` (cámara/galería → OCR).

**Qué no hay:** OCR de constancia en el camino de cobro. Conciliar Plin/Yape en
`/caja/verificar-pagos` (encargado) **sigue** con Excel/OCR de contenedor.

**Por qué:** el OCR de voucher aportaba poco frente a tipar monto/fecha/hora; el
QR y los datos de cuenta sí son útiles en mostrador.

### 2026-11-29 — Prendario: cartera por sucursal **y** por analista

**Qué hay:** listado/resumen/avisos prendarios ya filtraban `OficinaId` JWT.
Ahora el **analista** además se acota a `Credito.UsuarioRegId` (= JWT
`usuario_id`). **ADMINISTRADOR** ve toda la sede. Job WhatsApp automático sigue
sin filtro de analista (toda la red). Menú: `CREDI PRENDARIO` /
`PRENDARIO - Listado` / `PRENDARIO - Nuevo` → **Prendario / Cartera / Nuevo**
(`deploy/sql/2026-11-29-prendario-menu-nombres.sql`).

**Qué no hay:** alcance “ver red” en prendario (ni admin de Central ve otras
sedes: `ValidateJwtOficina`).

**Por qué:** cada sucursal es independiente y cada analista solo opera sus
clientes prendarios (paridad tablero analista / tareas).

### 2026-11-28 — Login Gemini, logo CrediX y endurecimiento FE

**Qué hay:** `/login` con layout Gemini (hero + formulario). Orden de marca:
«BIENVENIDO A» (arriba) → logo `public/brand/credix.png` (440×174) → frase
corta. En desktop el stack va en la columna izquierda; en móvil, encima del
formulario. Validación FE (`loginFormValidation` / `resolveLoginReturnTo`),
mensajes 401 genéricos (`authLoginError`), cooldown local + respeto HTTP 429,
a11y de campos, scroll responsive y tokens oscuros AA en `credix-login.css`.
Cache-bust `?v=20261128` en `branding.ts`.

**Qué no hay:** no se inventa isotipo SVG; no se usa `credix-3x.png` desfasado
en el `srcset` del login (ambos src apuntan al PNG nuevo); no hay párrafos
largos en el hero.

**Por qué:** el operador reconoce la marca al entrar; el `from` del router no
puede abrir redirect externo; el rate-limit API se complementa en UI.

### 2026-11-26 — ENCARGADO gerente permanente ≠ responsable temporal

**Qué hay:** `asignar-caja`, `transferir-boveda-caja` / analista / chica y
`monto-boveda-asignacion` usan la **misma fuente**: temporal si abierta, si no
principal (`BovedaOperativaSql`). Monto = **efectivo** disponible (no
`SaldoFinal` total). Tabla `CREDITO.BovedaTemporalResponsable` + índice único
temporal abierta; cierre solo revoca ENCARGADO si `OtorgoEncargado=1`. Sin
tabla + otorgo nuevo → falla el alta (no deja privilegio huérfano). Dashboard:
capas + progreso (diario + chica). Script
`deploy/sql/2026-11-26-boveda-temporal-encargado-gerente.sql`.

**Qué no hay:** rol separado `RESPONSABLE_TEMPORAL`; el consolidado de medios
sigue mostrando PRI+TMP+caja (a propósito, para no “perder” dinero del radar).

**Por qué:** el legado borraba **todos** los `UsuarioRol ENCARGADO` al cerrar
temporal; con ENCARGADO = gerente de sede eso destruía el perfil permanente.

### 2026-11-18 — Tablero Red Central + ranking/meta + Red SQL v2

**Qué hay:** Admin Central en `/inicio` sin `sedeId` ve consolidado de red
(`GET /api/v1/dashboard/admin/red`): KPIs + semáforo + drill (`?sedeId=`).
Implementación **v2:** un SQL multi-sede (`dashboardadminreadservice.red.cs`),
sin fan-out N×detalle. FE Red en `AdminRedDashboard.tsx`. Sucursal → 403.
Analista: ranking / podio / meta mes. Docs as-built: `COMO-LEER-EL-CODIGO`,
`DEUDA-TECNICA`, inventario endpoints separado del `readme`.

**Qué no hay:** alertas persistentes (Fase C); smoke SSD §7 firmado (ops);
partir automáticamente todos los endpoints >1500 líneas (backlog DEUDA §2).

### 2026-11-13 — Bóveda módulo: gaps de UI/auth/paridad cerrados

**Qué hay:** Tab **Caja chica** visible en operaciones. Analista = embudo
a efectivo (paridad MVC). A caja = mismo medio (UI alineada). Cierre
temporal con `ValidarCierreBovedaTemporal` (no exige cuadre de la
principal). `saldos-caja-diario-boveda` exige que `bovedaId` sea de la
oficina JWT. Docs `boveda_migracion` / SSD-04 honestos (pendientes =
solo anular).

**Qué no hay:** casillas SSD §7 siguen siendo smoke operativo; no se
inventa “aceptar transferencia” flag 1.

### 2026-11-13 — Ciclo temporal↔cajas: un solo destino y céntimos

**Qué hay:** Con bóveda temporal abierta, el **retorno** de caja diario /
caja chica (transferir-saldos y cierre chica) usa la misma regla que
`usp_CerrarCajasDiarios`: destino = **temporal**. Antes el retorno iba a
la principal (`ORDER BY IndTemporal` ASC) y el cierre masivo a temporal,
partiendo el dinero. Helper `BovedaOperativaSql`. `asignar-caja` redondea
AwayFromZero(2) y llama `usp_ActualizarSaldosBoveda`. Cierre temporal:
`2026-11-13-usp-cerrar-boveda-temporal-centimos.sql` (ROUND 2, sin TRE 0).

**Ciclo completo (sede = JWT oficinaId):**
1. Principal → temporal (`asignar-boveda-temporal` / `usp_TransferirBoveda`)
2. Temporal → caja (`asignar-caja` si ENCARGADO)
3. Operación caja; retorno parcial/total → **temporal**
4. `cerrar-cajas-diarios` → TRE a **temporal** + `usp_ActualizarSaldosBoveda`
5. Cuadre (`ValidarCierreBoveda`)
6. `cerrar-boveda-temporal` → TRE a **principal**; quita ENCARGADO

**Multisucursal:** cada USP/escritura filtra `OficinaId` del JWT; no hay
cross-sede en cuerpo. Central remesa con reglas propias (no peer
sucursal↔sucursal).

**Qué no hay:** la pantalla `/tesoreria/boveda` sigue mostrando la
**principal** (fondeo sede); no cambia `GetBovedaAbiertaId` a temporal.

### 2026-11-13 — Bóveda temporal: UsuarioId, ENCARGADO y fuente del monto

**Qué hay:** El combo «Responsable de bóveda temporal» enviaba
`personaId` como `usuarioId`, así que `UsuarioRol.ENCARGADO` se
grababa mal y al asignar caja el débito seguía saliendo de la
**principal**. `/usuarios/buscar` ahora devuelve `usuarioId` +
`personaId`; la SPA usa `usuarioId`. El write resuelve UsuarioId
(y acepta PersonaId→Usuario por compatibilidad). Rol exacto
`ENCARGADO` (no `LIKE %ENCARGADO%`). `monto-boveda-asignacion`
expone `esBovedaTemporal`. Formulario temporal con `Form`
propio (deja de «recargar» campos al invalidar queries).

**Lógica de negocio (paridad MVC):** encargado/admin de oficina
asigna temporal → el responsable recibe `ENCARGADO` → ese perfil
abre cajas y el saldo inicial sale de la **temporal**. Sin
`UsuarioRol.ENCARGADO` el débito es de la principal. Cerrar
temporal quita todos los `ENCARGADO` de la oficina
(`usp_CerrarBovedaTemporal`). El responsable debe **re-login**
para ver el menú/acciones de asignar caja (JWT).

**Qué no hay:** no se guarda el responsable en `CREDITO.Boveda`;
no se cambia el criterio legado «ENCARGADO ⇒ temporal».

### 2026-11-12 — Mantenibilidad: endpoints crédito partidos por dominio

**Qué hay:** `creditooperacionendpoints.cs` y
`creditoreportesrestantesendpoints.cs` quedan como **fachadas**; la
lógica se movió a archivos por dominio (simulador/ficha/cobro/caja/
bóveda/chica/ciclo; reportes central-riesgo, cobro diario, clientes,
cartera, caja-bóveda, etc.). `program.cs` sigue llamando
`MapCreditoOperacionEndpoints` / `MapCreditoReportesRestantesEndpoints`
(mismas rutas y políticas). Script:
`deploy/scripts/split-credito-god-endpoints.py`. Build API 0 errores.

**Qué no hay:** no se cambian contratos HTTP ni reglas de negocio; no se
extrae aún un helper compartido tipo `ReadError` en reportes.

### 2026-11-12 — Central de riesgos por sede

**Qué hay:** `CREDITO.usp_CentralRiesgoGenerar(@OficinaId, @Anio, @Mes,
@Regenerar)` filtra cache y lectura por oficina; `regenerar=true`
recalcula solo el snapshot de esa sede/periodo. La API
(`central-riesgo-generar`, `-csv`, `-pdf`, `-txt`) valida la sede con
`GestorInformeReportAccess.EnsureOficinaConsultaAsync`: sucursal solo su
JWT, Central cualquier sede. Archivos exportados:
`DM007898_O{sede}_{AAAAMM}.{txt|csv|pdf}`. Deploy:
`deploy/sql/2026-11-12-usp-central-riesgo-generar-por-sede.sql`
(el `smoke-db-gate.ps1` verifica el filtro por sede).

**Qué no hay:** no se cambia el layout TXT DM007898 ni se consolida la
red en un solo archivo; no se agrega un endpoint nuevo.

### 2026-11-12 — Reportes crédito: sede del hub llega a «Ver pantalla»

**Qué hay:** En `/reportes/credito`, Central elige **Sede a consultar**
(`oficinaConsulta`; sin elegir usa la oficina del JWT). Las tarjetas
pasan `oficinaId` y sus filtros (fechas, año/mes) a «Ver pantalla»
(`screenSearchParams`). Las pantallas `/informes/*` resuelven la sede con
`resolveInformeOficinaId` (`utils/informeUrlParams.ts`): query
`oficinaId`/`pOficinaId` primero, JWT si no hay. En el API, los `rpt-*`
de crédito usan `ResolveAsync`/`EnsureOficinaConsultaAsync`: Central
puede consultar otra sede; sucursal con `oficinaId` ajeno recibe 403.
Morosos y Cierre gerencial muestran una «Acción sugerida» según sede y
`useEsCentral`.

**Qué no hay:** el hub no abre `/informes/morosos` ni
`/informes/cierre-gerencial` (siguen por ACL); la escritura de caja y
crédito sigue exigiendo oficina = JWT.

### 2026-11-11 — Conteo billetes: céntimos y gobernanza de cierre (ROUND 2)

**Qué hay:** Umbral de conteo = solo efectivo tipado; moneda de
5 céntimos; parse de resumen tolerante (paridad C#); API
`cerrar-cajas-diarios` valida cierre masivo (409) y rechaza
sobrante negativo; USP `ROUND(...,2)` + `@Sobrante >= 0`; la SPA
revalida al confirmar. Saldo final: SQL `usp_RecalcularCajaDiario`
(`2026-11-06-caja-saldo-final-centimos.sql`) y C#
(`CajaDiarioCierreService`, `Math.Round(SaldoFinal, 2)`, antes 1
decimal) alineados en ROUND 2. Deploy:
`2026-11-11-usp-cerrar-cajas-diarios-centimos.sql` — orden en
[DEPLOY-AL-SUBIR](DEPLOY-AL-SUBIR.md).

**Qué no hay:** no se reintroduce conteo de Yape como billetes
(legacy `Σ SaldoFinal`); no se inventa desglose de denominaciones
en BD (solo sobrante neto).

### 2026-11-09 — Responsive + dark: avisos y saldos caja

**Qué hay:** Toolbar de avisos en columna ≤640 px; campana usa
`credix-notify-popover` con max-width de viewport; cards móviles y
saldos (hover, summary, banner, popover resumen) con tokens
`--credix-*` bajo `:root[data-theme='dark']`. Doc: SSD-14/15/19 +
`responsive-audit.md`.

**Qué no hay:** no se inventan breakpoints; se mantienen 991 / 640 / 480.

### 2026-11-08/09 — Tickets térmicos con datos reales

**Qué hay:** Los tres tickets (caja, bóveda, caja chica) dejan
placeholders legacy (`SISTEMA`, oficina fija, sin medio). Imprimen
oficina, agente/usuario, `DisplayLabel` del medio, glosa y E/S.
Catálogo: [tickets_comprobantes.md](../tickets_comprobantes.md).

**Qué no hay:** no se vuelve a RDLC/ReportViewer; layout QuestPDF
estrecho compartido.

### 2026-10-27 — Login: lockup más grande

**Qué hay:** El logo del login pasa a 440 px, placa 16×22 y un
aro cian suave. Se lee de frente en la columna de marca.

**Qué no hay:** no se agranda el menú ni se inventa un isotipo.

### 2026-10-27 — Login: lockup sobre placa blanca ceñida

**Qué hay:** El PNG transparente sobre `#114885` lava el navy. En
login el lockup va sobre blanco recortado (10×14, radio 10, sin
sombra). No se invierte el arte.

**Qué no hay:** no se vuelve a la tarjeta grande con sombra.

### 2026-10-27 — Docs: mapa de código y limpieza de fases UI

**Qué hay:** `docs/ESTRUCTURA.md` para el ingeniero (capas, carpetas,
qué se publica). Se retiran PHASE-3B/4/5-UI y el script de demo
docente. El cutover operativo sigue en PHASE-5-OPERATIONS-CUTOVER.

**Qué no hay:** no se borra BE/BL/DA/`Web` (rollback). No se toca
`deploy/sql` ni los SSD.

### 2026-10-27 — Logo: recorte al lockup y mayor en login

**Qué hay:** El canvas 300×120 dejaba el arte en ~238×79. Se recorta
al trazo (250×91 / 748×275) y el login lo muestra a 340 px.

**Qué no hay:** no se cambia el arte ni se pinta el SVG.

### 2026-10-27 — Logo: PNG/SVG Corel 300×120 y 900×360

**Qué hay:** Se aplican los export 300×120 y 900×360. Al PNG se le
quita el fondo blanco de la hoja (el lockup queda con alpha). El SVG
se guarda sin el rectángulo de página ni los tiradores de Corel.

**Qué no hay:** no se usa el SVG en el `<img>` (los huecos de letra
siguen en blanco casi puro). El srcset sigue en PNG.

### 2026-10-27 — Logo: export Corel recortado

**Qué hay:** El PNG de Corel venía en hoja 791×1024 con velo
semitransparente. Se recorta al lockup, se quita el velo blanco y se
generan `credix.png` 300×107 y `credix-3x.png` 900×321.

**Qué no hay:** no se recolorea el arte ni se commitea `credix-hq.png`.

### 2026-10-27 — Login: logo sin placa blanca

**Qué hay:** El PNG oficial ya es RGBA. En la columna de marca se
quita la placa blanca; el lockup va directo sobre el azul. El sider
oscuro conserva placa: el wordmark navy no se invierte.

**Qué no hay:** no se usa el JPEG con ajedrez pintado ni se invierte
el wordmark.

### 2026-10-27 — Login: menos copy, saludo mayor, esquinas en el form

**Qué hay:** Se quitan cite de marca, lead, pie de puntos y la línea
al lado del saludo. El saludo pasa a 22–28 px. El formulario lleva
solo halos y un aro en las esquinas (no malla sobre los campos).

**Qué no hay:** no se publica el manual interno en el login.

### 2026-10-27 — Login: saludo diario, sin fecha

**Qué hay:** Se quita la fecha (el reloj del equipo ya la da). En su
lugar: Buenos días/tardes/noches + apodo de oficio (banco SDT, un
apodo por día) y una línea corta al lado. El “Buenos días” del
formulario se elimina. El cuerpo de marca deja de centrarse, para no
dejar un hueco bajo el saludo.

**Qué no hay:** no hay apodos de “hustle” ni datos de caja.

### 2026-10-27 — Login: página completa, no pozo de 380 px

**Qué hay:** Cada mitad es una grilla de página (cabecera / cuerpo /
pie) a todo el ancho útil. La frase usa el ancho de columna. El
formulario se alinea al mismo inset; campos tope 32 rem. Apariencia
con Segmented Claro/Oscuro (no icono de teléfono). En móvil se apila
sin `1fr` vacío.

**Qué no hay:** no se vuelve al max-width 380 px centrado.

### 2026-10-27 — Login: sin marcos, ritmo de página

**Qué hay:** Frase y formulario sueltos (sin tarjeta). Cada columna es
cabecera / contenido / pie, mismo ancho 380 px. Malla y aros se
quedan. Tipografía: frase display, pie en una línea.

**Qué no hay:** no se vuelve al card-in-card de 2016.

### 2026-10-27 — Login: espacio de sucursal, no panel vacío

**Qué hay:** Columna de marca con malla, retícula y aros cian (el C
de la marca, no un isotipo nuevo). Fecha del día + tarjeta de cristal
con lockup y frase. Tres anclas públicas (oficina, sin alta, mostrador).
Formulario en tarjeta sobre canvas, barra “sesión de sucursal” y aviso
de que la sesión queda en la sede.

**Qué no hay:** no hay mascota inventada ni KPIs de caja/mora.

### 2026-10-27 — Login: columnas 50/50 y formulario de sistema

**Qué hay:** Mitades iguales; marca y formulario se centran al mismo
ancho (400 px). Campos con prefijo, foco de marca, CTA 44 px y tokens
de título/etiqueta. El split anterior dejaba la marca en 70 % y el
formulario topeado a 480 px.

**Qué no hay:** no se cambia el hasher ni el combo de oficina.

### 2026-10-27 — Login: lockup oficial + calor

**Qué hay:** El PNG original de Inversiones CrediConfiable (no un SVG
inventado). En navy/oscuro va sobre placa blanca. Frase en tarjeta
esmerilada, saludo según hora, colores `#114885` / `#3DB5EA`.

**Qué no hay:** no se redibuja el isotipo ni se indexa el sistema.

### 2026-10-27 — Login público: personal, no portal de clientes

**Qué hay:** Quien abre la URL ve marca + “acceso del personal” + que no hay
registro ni consulta de créditos. `robots`/`noindex` para no indexar el
sistema de trabajo. El combo de oficinas sigue (nombres de sede, como el
legado) porque el JWT nace con oficina.

**Qué no hay:** no se publica el manual interno (caja, mora, liberar). No se
esconde el login detrás de otra web: la URL es pública y el candado es el
usuario.

### 2026-10-27 — Login a dos columnas + logo sin placa + dashboard oscuro

**Qué hay:** Login partido: escenario institucional y formulario. PNG de
marca con alpha; en oscuro el wordmark se aclara. Textos de marca en
dashboard y shell usan `--credix-ink-brand`.

**Qué no hay:** no se inventan KPIs en el login ni se cambia el hasher.

### 2026-10-27 — Venta de prenda: comprador que no está en el padrón

**Qué hay:** En venta rápida y orden de venta, si el comprador no es
cliente de crédito se registra con DNI (ApiPerú o a mano) y queda en el
ticket. Si el DNI ya existía, se reutiliza. Misma alta rápida del
simulador; no se usa un “consumidor final” anónimo.

**Qué no hay:** no se origina ni se aprueba crédito. Caja/cobranzas sigue
exigiendo un cliente ya existente.

### 2026-10-27 — Remate: catálogo GENERAL si no hay tipo/modelo

**Qué hay:** `usp_RematarPrenda` usa (o crea) marca/tipo/modelo GENERAL
para que el bien rematado salga vendible sin armar catálogo a mano.
Nuevo artículo en maestros hace lo mismo si el catálogo está vacío.

**Qué no hay:** no se aprueba crédito ni se cobra/libera/remata sin
confirmación del operador.

### 2026-10-27 — Remate: vender ahora en el ticket

**Qué hay:** Tras `usp_RematarPrenda` el bien ya es artículo + precio + serie
en el almacén de la sede. La gestión ofrece **Vender ahora** y venta rápida
carga el código `PRM{id}` al ticket.

**Qué no hay:** no se arma un POS nuevo ni se emite SUNAT (US-3).

### 2026-10-27 — Cierre gerencial: chips oscuros + replicar mes

**Qué hay:** Pastillas `SIN CONFIGURAR`, PRODUCTIVA y la barra de cierre
oficial usan tokens/chips (SSD-19). Gerencia puede «Replicar mes anterior»
(prellena la grilla; el motor sigue siendo `usp_GuardarMetaGerencialDefinitiva`).

**Qué no hay:** no se inventa TEA/LTV ni se guarda sin confirmar.

### 2026-10-27 — Usuarios: un solo guardado

**Qué hay:** Alta/edición en un formulario (identidad, acceso, oficina y rol).
`POST /usuarios/guardar` acepta `oficinaIds` + `rolIds` y los aplica en la misma
transacción. Clave generada al crear; copiar; restablecer temporal en edición.

**Qué no hay:** no se reescribe el hasher ni el login; sucursal sigue sin asignar
otras sedes.

### 2026-10-27 — Esquema de color (claro / oscuro)

**Qué hay:** SSD-19. Toggle en cabecera y login. Oscuro por tokens WCAG 2.2 AA
(`data-theme`, no `filter: invert`). El SO manda hasta que el operador elija.
Menú, informes, pickers y restos de módulo (`#f8fafc`, degradés a `#fff`,
thead/summary Ant, scroll de tabla) usan `--credix-surface*` / `--credix-table-head`.

**Qué no hay:** no se invierten fotos ni el logo; no hay columna de tema en BD;
el MVC sigue solo claro.

### 2026-10-26 — Consulta crédito: mesa, no lookup WinForms

**Qué hay:** El buscador se queda (DNI / nro. de crédito cargan solos). Borrar
el campo o «Nueva consulta» limpia URL y ficha: un nombre ya no se reelige
solo. El vacío es una mesa (recientes de sesión + atajos). El pie
`Soporte: 966…` sale del chrome; el teléfono vive en el panel de sesión.

**Qué no hay:** no se inventa motor financiero ni bandeja de mora nueva.

### 2026-10-26 — Chrome: sesión no es el toolbar MVC

**Qué hay:** Spec Kit `006-estructura-contemporanea` / SSD-17. El header deja
de pintar `Usuario · Oficina` en una línea (ellipsis `JVL… · OFL…`). La oficina
es un control; usuario, sede y roles salen en un panel. El chip de caja en
móvil dice `Caja` / `Sin caja` (nombre en tooltip). `index.html` usa
`viewport-fit=cover` y `color-scheme: light`. Landmarks: banner, nav módulos,
main, contentinfo.

**Qué no hay:** no se reescriben 95 páginas, no hay PWA/i18n, no se toca `usp_*`.

### 2026-10-26 — Ciclo empeño (ficha, remate, cobros)

**Qué hay:** Spec Kit `005-facturador-smart`. En gestión prendaria: observaciones
(“cómo llegó”) + foto en `storage/{creditoId}/prenda-{id}`. Renovar cobra
`SUM(PlanPago.Interes)` PEN + `usp_ProrrogarCredito` (no el 5 % del demo).
Abonar reusa `usp_PagarCuotaPagoLibre`. Liberar = `usp_PagarCuotasCancelacion`
+ prendas `DEVUELTO`. Remate (`usp_RematarPrenda`) exige cola
(`FechaRemate` < hoy) y crea artículo `PRM{id}` + lista precio a tasación +
serie `EN_ALMACEN`. Columnas nuevas: `Credito.FechaRemateEjecutado`,
`Prenda.ArticuloRemateId`. Script
`deploy/sql/2026-10-26-prendario-ficha-remate-cobros.sql`.

**Qué no hay:** no se clona Facturador Smart, SIRE, ni se inventa TEA/LTV/%
en C#. US-3 (PSE/SUNAT) queda fuera hasta elegir proveedor. Oficina 1
CREDITO sin ítems de ventas: el grant de menú no inventa pantallas.

### 2026-10-24 — Alcance red: sucursal ≠ rol de reporte

**Qué hay:** Spec Kit `004-alcance-red`. Un ADMIN de sucursal ya no consulta
otra oficina ni “toda la red” en cobranza/cobro diario. Maestro de cajas
acotado a la sede. Central elige sede en `/inicio` (`sedeId`) sin re-login.

**Qué no hay:** no se reescriben los ~28 informes con oficina oculta (Central
entra a la sede o usa cierre/morosos). No se relajan escrituras JWT de
crédito/caja diario. Sin USP nuevo.

### 2026-10-24 — Shell móvil: cuerpo pegado al título

**Qué hay:** Spec Kit `003-movil-shell` + SSD-15. `html`/`body`/`CredixPage`/
`.credix-app`/login con `translate="no"`. CSS de shell: pila `flex-start`,
`100dvh`, KPI en fila compacta, sin margen doble de
`app-shell-content`, pie oculto en ≤640 px. Segunda pasada: el CSS lazy
(inicio 28rem, bóveda 200px, stats 1-col de chica/verificar/diario)
se parchea en su archivo porque llega *después* del shell.

**Qué no hay:** no se toca USP ni se reescriben 95 páginas. Guía:
`docs/speckit/COMO-APRENDER.md`.

### 2026-10-24 — Una sola base para la red

**Qué hay:** arquitectura física = un SQL `CREDITO`. Sucursal = `OficinaId`,
no un servidor. Central = `IndPrincipal`. Documentado en
`ARCHITECTURE.md` §3.1 y SSD-07/08.

**Qué no hay:** no se abre SQL por sede ni réplica entre locales.
Andahuaylas se da de alta como Oficina + bóveda + cajas + usuarios.

### 2026-10-24 — Usuarios, cierre gerencial y morosos por sede

**Qué hay:** el mismo criterio sucursal / Central. Sucursal lista y
escribe solo su `UsuarioOficina`; el alta nace en la oficina del JWT;
quitar de sede no apaga la cuenta. Cierre gerencial llama
`usp_ObtenerAvanceMetasGerenciales` por oficina (Central recorre
activas o `sedeId` y sella sede). Metas oficiales siguen siendo las
19 carteras; sucursal solo ve/guarda analistas de su sede. Morosos
fuerza `@OficinaId` del JWT; Central honra el filtro o pide la red.
Excel igual. `SesionOficina` resuelve `IndPrincipal` con
`IOficinaReadService.GetActivas`.

**Qué no hay:** no se inventa USP, no se toca
`usp_GenerarCierreGerencialMensual`, no se ensancha RoleHome ni las
listas ACL `UsuarioConsultaIds` / `UsuarioMetasIds`.

### 2026-10-24 — Medios 1–5: wordmark oficial PNG

**Qué hay:** Yape, BCP, Interbank, Banco de la Nación y CASH usan
PNG oficiales (wordmark + mark recortado). El select es marca 20×20
+ nombre. BCP = medialuna naranja + «BCP». CASH = clip circular.
Yape en resumen = lockup horizontal. `translate="no"` en UI operativa.

**Qué no hay:** no se inventan SVG de marca. Ítems 6–8 no son medios
de catálogo vigente (legado pre-multisucursal).

### 2026-10-24 — Huanta es oficina, no medio 6–8

**Qué hay:** script `2026-10-24-boveda-huanta-sede.sql` alinea montos
legado de Principal hacia la bóveda de Huanta en marcas 1–5. Sede =
`Boveda.OficinaId`.

**Qué no hay:** no se usa `usp_TransferirBoveda` para pasar saldo
negativo. No se indexan tablas de 1,6 M ahora.

### 2026-10-24 — Bóveda: cuadre y contrato de asientos

**Qué hay:** tablero Red = efectivo por sede (no cartera).
`usp_TransferirBoveda` lleva `@TipoPagoId` (default 1) en
TRS/TRE y no deja overdraw del medio. `usp_CerrarBoveda` exige una
sola principal y cajas en orden. `usp_CerrarBovedaTemporal` devuelve
todos los medios y borra ENCARGADO solo de esa oficina.
`usp_CerrarCajasDiarios` redondea a 2 decimales. La pantalla muestra
SI+E−S, Σ medios y efectivo de oficina (sin mezclar cartera). Índice
B-06 en el mismo script de deploy.

**Qué no hay:** no se inventa flag 1 ni se toca
`usp_ActualizarSaldosBoveda`. MVC sigue válido: el nuevo parámetro
va al final con default.

**Script:** `deploy/sql/2026-10-24-boveda-cuadre-contrato.sql`

### 2026-10-24 — Bóveda: operaciones como escritorio

**Qué hay:** cada operación tiene título y una línea de para qué.
El formulario usa el ancho (2 columnas donde corresponde). Se quitó
el alto forzado de 420px que dejaba un hueco blanco. El recuadro no
lo traduce Google.

**Qué no hay:** no se cambia USP.

### 2026-10-24 — Bóveda: un número, un sitio

**Qué hay:** stats = saldo / entradas / salidas / total fondo. La sesión
es una línea (tipo, estado, fecha, id). «Fuera de esta bóveda» son 4
baldosas: caja chica, cajas, por cobrar y cartera vencida (atajo
visible). Se quitaron ID, estado y saldo repetidos, los 3 tramos de
mora y el PDF duplicado del encabezado.

**Qué no hay:** no se cambia USP ni montos.

### 2026-10-23 — Bóveda: medios a todo el ancho

**Qué hay:** los medios de pago salen debajo de operaciones (no en la
columna estrecha). La sesión queda a la derecha. Evita que la grilla
de 2 columnas se meta en el formulario.

**Qué no hay:** no se cambia cómo se calculan los saldos.

### 2026-10-23 — Simulador prendario: cotización ≠ ficha de bienes

**Qué hay:** al elegir prendario en el simulador (prospecto o cliente) solo
se pide la **garantía** para el PDF. Marca, serie y tasación se piden al
crear la solicitud, cuando sí se persisten.

**Qué no hay:** no se inhabilita el editor prendario ni se inventa USP.
Desde Credi Prendario → Nuevo la ficha ya viene y no se reedita.

### 2026-10-23 — Bóveda: pendientes = leftovers, no aceptación

**Qué hay:** Fondeo pide confirmación de importe y acredita al instante
(flag 0). Pendientes lista filas antiguas de `BovedaMovTemp` y solo
permite Anular (flag 2). La API rechaza cualquier otro flag si hay
tempId y exige que el destino sea la oficina del token.

**Qué no hay:** no se inventa aceptación (flag 1) ni INSERT a
`BovedaMovTemp`. El USP no tiene ese camino.

### 2026-10-23 — Prendario: cuotas editables (default 1)

**Qué hay:** en simulador y prendario nuevo las cuotas ya no están
bloqueadas. Al elegir prendario quedan en 1 y se pueden ampliar.
Modalidad sigue fija en mensual. El trámite adm. se propone solo
(monto / central de riesgo) y el analista puede ajustarlo.

**Qué no hay:** no se copia el trámite de solo lectura del MVC.

### 2026-10-23 — Bóveda: buscador de historial

**Qué hay:** historial en una sola grilla (Movimientos / Cierres /
Cajas) con filtro al escribir (glosa, medio, agente, caja). El
informe de movimientos usa el mismo criterio. Sin botón Buscar.

**Qué no hay:** no hay USP nuevo de búsqueda en servidor.

### 2026-10-23 — Bóveda: una operación a la vez

**Qué hay:** las pestañas ya no montan los 9 formularios juntos
(un CSS global de `.credix-tabs` los dejaba visibles). Hay un menú
y un solo formulario. Operaciones al centro; sesión y medios al lado.

**Qué no hay:** no se cambia USP ni montos.

### 2026-10-23 — Encabezado sin franja duplicada

**Qué hay:** se quitó la franja blanca de oficina + «Cambiar sede».
La oficina queda solo en la barra azul; Salir es el único cierre
(re-login para cambiar sede). El estado de caja sube al encabezado.

**Qué no hay:** no hay selector de oficina en sesión.

### 2026-10-23 — Flechas fijas al viewport (scroll de página)

**Qué hay:** las flechas se anclan a la ventana y siguen el scroll del
panel (`.credix-content`), no solo el scroll interno de la tabla. Sin
re-render por rueda. Se quitó `scroll-behavior: smooth` del contenido
(hacía lento Caja diario / Cobro).

**Qué no hay:** no se cambia la lógica de cobro.

### 2026-10-23 — Tareas: toolbar y KPI proporcionales

**Qué hay:** tres KPI al mismo ancho. Búsqueda acotada, filtros en una
franja, acciones en otra con «Nueva tarea» a la derecha. Aire en
toolbars CRUD compartidas. La CSS de tareas se carga en la página.

**Qué no hay:** no se cambia el USP de completar/eliminar.

### 2026-10-23 — Flechas de tabla ancladas al tramo visible

**Qué hay:** las flechas izquierda/derecha de tablas anchas suben y
bajan con el scroll, en el centro de lo que se ve (no a media tabla).
Vale para todos los `CredixWideTable`.

**Qué no hay:** no se vuelve a robar la rueda vertical.

### 2026-10-23 — Prendario nuevo: sin 3 columnas ni botón Buscar

**Qué hay:** la lista de clientes sale al escribir. Cliente arriba en
dos tarjetas; bienes a todo el ancho; «Simular y solicitar» fijo abajo.
Móvil apila. No se usa el canvas de tres columnas.

**Qué no hay:** no se cambia el USP ni el tope de tasación.

### 2026-10-23 — Formularios compactos y labels alineados

**Qué hay:** simulador en 2–3 columnas (no de canto a canto). Filtros
inline con label a la misma altura que el campo (cierre e informes).
En móvil el label queda a la izquierda, no encima.

**Qué no hay:** no se cambian reglas de simulación ni USP.

### 2026-10-23 — Orden de página: cards arriba, filtros en la tabla

**Qué hay:** indicadores arriba; periodo, cartera y buscador pegados a
la tabla. Cierre gerencial y todos los `CredixInformePage` /
`CredixCrudPage` (informes, maestros, aprobar, caja).

**Qué no hay:** no se cambian fórmulas ni USP. Solo el orden visual.

### 2026-10-23 — Tablas anchas: rueda vertical libre

**Qué hay:** la rueda ya no convierte el scroll de página en columnas.
Mayús+rueda o trackpad horizontal mueven columnas. Sombra + flechas si
hay más a los lados. Barra inferior visible. Vale para todos los
`CredixDataTable` / `CredixWideTable` (cierre, saldos, informes).

**Qué no hay:** no se obliga a salir de la tabla para bajar la página.

### 2026-10-23 — Densidad automática (sin Compacto / Holgado)

**Qué hay:** se quitó el selector de la barra de sede. Escritorio/ratón
usa compacto; teléfono o puntero grueso usa holgado. WCAG 24/40 px se
mantiene. No hay preferencia en localStorage.

**Qué no hay:** no se ofrece un tercer modo “estándar” a mano.

### 2026-10-23 — PLA: TC del oficial + índice de desembolso

**Qué hay:** `/informes/pla-uif` prellena periodo del mes anterior,
avisa si falta TC SBS y guarda con toast. Índice
`IX_Credito_Oficina_FechaDesembolso` para candidatos RO (desembolsos).
Script `2026-10-23-indices-pla-desembolso.sql`.

**Qué no hay:** no se indexa cobranzas CUO (894 k) en este paso. No se
inventa el tipo de cambio.

### 2026-10-23 — Índices cobro / anulación / sesión caja

**Qué hay:** CxC por movimiento, anulaciones por movimiento, CajaDiario
por cajero asignado. Script `2026-10-23-indices-cobro-anulacion.sql`. Azure 23-oct: `IxCobro=3`.

**Qué no hay:** no se indexan las tablas de 1,6 M (MovimientoCaja /
PlanPago) en este paso.

### 2026-10-23 — Azure backups automáticos (PITR)

**Qué hay:** `2026-10-23-azure-backup-pitr.sql` en Query Editor: 1 fila
de SKU + 20 filas de `sys.dm_database_backups`. Azure está copiando la
base actualizada. Solo lectura; no se restauró sobre CREDITO.

**Qué no hay:** no sustituye mirar en Portal que la retención PITR sea
≥ 7 días. Hyperscale no aplica (hubo filas).

### 2026-10-23 — Índices consulta / login / condonación

**Qué hay:** `PersonaId` en crédito y cliente; condonación por crédito;
bóveda por oficina; cuenta de bóveda; subtarea por tarea; login
`UsuarioOficina` / `UsuarioRol` (usuario + oficina). Script
`2026-10-23-indices-consulta-login.sql`. Azure 23-oct: `IxConsulta=8`.

**Qué no hay:** no se indexan MovimientoCaja.PersonaId ni
PlanPago.MovimientoCajaId (1,6 M cada una) en este paso.

### 2026-10-23 — Azure SQL alineado (PLA + índices + rechazo)

**Qué hay:** smoke `2026-10-23-smoke-cierre.sql` en Azure = local: USP
solicitud, prenda, mora, clave 256, `PlaInusual`, 11 índices calientes,
FK Pla trusted. Aplicados `2026-10-21-pla-uif.sql` (tablas + USP, no
créditos) y reaplicado `2026-10-23-indices-caminos-calientes.sql` (solo
añadió IX/FK de PLA). `/informes/pla-uif` ya no debe responder 503.

**Qué no hay:** Corte A no firmado. Backup/PITR se confirma en portal +
`2026-10-23-azure-backup-pitr.sql`. TC SBS mensual lo carga el oficial
(no se inventa). `usp_Credito_Del` / `usp_OrdenVenta_Del` no se tocan.

### 2026-10-23 — Índices de caminos calientes

**Qué hay:** índices en hijos de `CreditoId` (cargo, tarea, imagen, mora, CxC,
central, PLA), `CajaDiario (CajaId, IndCierre)`, `Caja.OficinaId` y
`BovedaMov`. FK `PlaInusual→Credito`. Se confía `RolMenu` si no hay
huérfanos. Script `deploy/sql/2026-10-23-indices-caminos-calientes.sql`.

**Qué no hay:** no se indexan las ~87 FK de almacén; no se agregan columnas
de auditoría (romperían INSERT de USP).

### 2026-10-23 — Rechazar solicitud PEN (hijos que el USP no borraba)

**Qué hay:** el rechazo de bandeja quita, en C# y en
`usp_SolicitudCredito_Del`, filas de solicitud que bloquean
`DELETE CREDITO.Credito`: Aprobacion, Prenda, CreditoImagen, Tarea/Subtarea,
Cargo, CentralRiesgo; desvincula PlaInusual. Si hay CxC, caja, mora o
condonación, o el estado no es PEN, responde 409 y pide **anular**.
`usp_Credito_Del` (ANULAR del legacy) no se toca.

**Qué no hay:** no se reemplaza `VENTAS.usp_OrdenVenta_Del` en producción
(el MVC lo usa para borrar OV). No se inventa USP ni % / cuotas. Script
`deploy/sql/2026-10-23-rechazar-solicitud-hijos.sql` (solo solicitud).

### 2026-10-23 — Superficies intranet (campana, bandeja, calendario)

**Qué hay:** campana tipo cajón (marcar todo); avisos lista+lectura; agenda
tipo Google Calendar (Día/Semana/3 días/Mes/Agenda, línea de ahora, clic
en hueco). Spec: SSD-14.

**Qué no hay:** RRULE, invitados, arrastrar para alargar, WhatsApp/correo.

### 2026-10-21 — Comunicados, agenda y chrome móvil

**Qué hay:** avisos del gerente (vigencia o permanente, PDF/imagen en SQL),
agenda personal/sede con recordatorio, campana en el encabezado. La barra
de sede en móvil es dos filas táctiles (sin letras C/E/H). Spec: SSD-14.

**Qué no hay:** envío WhatsApp del aviso; recordatorio por correo.

### 2026-10-21 — T-C7 PLA/UIF con piso legal (no cifra inventada)

**Qué hay:** D.S. 020-2017-JUS art. 24.4: RO individual US$ 10 000; múltiples
mes US$ 50 000; TC = promedio venta SBS del mes anterior. ROS sin monto
(art. 25). Tablas `CREDITO.PlaParametro` / `PlaInusual` y USP. Pantalla
`/informes/pla-uif` (mismo ACL que reportes crédito). Gerencia solo puede
**bajar** el piso. Contrato: [contrato-pla-uif.md](../speckit/001-experiencia-operativa/contrato-pla-uif.md).

**Qué no hay:** envío a ROSEL; umbral en soles inventado; norma sectorial
de empeño US$ 2 500 (sigue en prepublicación, no se usa).

### 2026-10-21 — Oficinas locales Huanta y Pichari

**Qué hay:** script `deploy/sql/local/2026-10-21-oficinas-huanta-pichari.sql` (no entra en
`apply-migrations`). Activa oficina 3 como HUANTA, crea PICHARI (4), bóveda abierta y
roles de RMANTILLA/YCERVANTES. Azure no se toca (ya tiene sedes).

### 2026-10-21 — Cambio de sede y `usp_DevolverPrenda` en BD

**Qué hay:** `CREDITO.usp_DevolverPrenda` aplicado en la base local (puerto 14330).
El tablero red ya no manda a `/login` con sesión viva (rebote a Inicio): cierra
sesión y abre login con `?oficinaId=`. La barra de contexto tiene «Cambiar sede».

**Qué no hay:** envío ROSEL (lo hace el oficial). El umbral RO ya no espera cifra de gerencia: es el piso legal UIF.

### 2026-10-20 — T-C2 `usp_DevolverPrenda`

**Qué hay:** procedimiento nuevo sobre columnas existentes (`Estado`, `FechaMod`,
`UsuarioModId`). No se crea tabla. No se libera garantía de un crédito `DES`.
Comprobante QuestPDF. Script `deploy/sql/2026-10-20-usp-devolver-prenda.sql`.

**Qué no hay:** renovación como crédito nuevo (se usa `usp_ProrrogarCredito`);
TEA/TCEA; umbral PLA (sin cifra UIF).

### 2026-10-20 — Oleada C: LTV, cola remate y lo que no se inventa

**Qué hay:** LTV observado en listado/nuevo/gestión (`MontoCredito / MontoTasacion`).
El tope vigente sigue siendo 100% (`validarMontoVsTasacion`). El listado acepta
`categoria` en servidor (paginación sobre el CASE ya documentado). Se muestra
`Prenda.Estado`. La búsqueda de persona sigue siendo global, con aviso de no duplicar.

**Qué no hay (y no se inventó):** tope LTV 80%, renovación (≠ prórroga),
TEA/TCEA, umbral PLA. `DEVUELTO` quedó en T-C2. Contrato: `docs/speckit/001-experiencia-operativa/contrato-datos-c.md`.

### 2026-10-17 — Dos WSULCA activos: login “configuración incompleta”

**Síntoma:** login con `wsulca` / Pichari devolvía 503 “configuración incompleta”.
En admin había #1038 y #1039 ambos `WSULCA` activos en la misma oficina.

**Causa:** `QuerySingleOrDefault` sobre `Usuario`+`UsuarioOficina` lanzaba
`InvalidOperationException` (“más de un elemento”); el endpoint lo mapeaba al
mensaje genérico de cadena SQL no configurada.

**Corrección:** login detecta ambigüedad → 409 con texto claro; admin bloquea
guardar `NombreUsuario` activo duplicado. Datos: script
`deploy/sql/2026-10-17-fix-nombreusuario-duplicado-wsulca.sql` (renombrar/desactivar #1038).

### 2026-10-17 — Header con roles JWT obsoletos + NombreUsuario tipado

**Síntoma:** en admin, usuario #1038 solo tiene ANALISTA en Pichari, pero el shell
mostraba tags ADMINISTRADOR/ANALISTA/CAJA y menú amplio. El header decía `wsulca`
mientras en ficha `NombreUsuario = CREDITO_E2E_USER`.

**Causa:** (1) `GET /auth/me` devolvía roles del **access JWT** emitidos al login
(no relectura de `MAESTRO.UsuarioRol`); (2) el nombre del header salía de
`sessionStorage` con el texto tipado en el login, no de `MAESTRO.Usuario.NombreUsuario`
(p. ej. renombrado a `CREDITO_E2E_USER` para E2E). El menú sí sale de
`usp_MenuLst` por UsuarioRol; los tags/ACL de rol en shell no.

**Corrección:** `/auth/me` lee NombreUsuario, oficina y roles vivos; al cargar
sesión la SPA hace refresh JWT (roles actualizados) y pinta el nombre desde `/me`.
Si tras logout el login `wsulca` falla, restaurar `NombreUsuario` en ficha admin.

### 2026-10-17 — Roles “desaparecen” al editar usuario multisucursal

**Confusión de negocio:** usuario con sede Pichari entra con menú de ADMINISTRADOR;
al abrir Roles como ADMVENDIX solo se ve ANALISTA (u otros). Causa: los roles viven
en `MAESTRO.UsuarioRol` **por oficina**. La UI listaba/editaba una sola sede
(por defecto la primera alfabética, p. ej. OFICINA PRINCIPAL) y al cambiar de sede
limpiaba el multi-select. El login en Pichari seguía usando la fila de Pichari.

**Corrección UX:** pestaña Roles muestra resumen de roles en **todas** las oficinas
asignadas; deja explícito “Editando roles de: {sede}”; no vacía la selección al
cambiar oficina; el guardado indica la sede afectada.

### 2026-10-17 — Alta oficina falla: `TESORERIA.Boveda` inexistente

**Defecto:** al crear oficina desde SPA (`OficinaWriteService.GuardarAsync`) se
insertaba en `TESORERIA.Boveda`. En la BD real la tabla es `CREDITO.Boveda`
(paridad `OficinaBL.CrearOficina`). Resultado: DbException genérica
“No se pudo completar la operación.” al dar de alta Pichari.

**Corrección:** `INSERT INTO CREDITO.Boveda` con `IndTemporal=0`; coerce
`UsuarioAsignadoId`; al marcar Principal se limpia en las demás oficinas;
detalle SQL visible en ProblemDetails de maestros.

### 2026-10-16 — Cierre cajas diarios: destino forzado a bóveda central

**Producción (script 16/10/2026):** el origen de cajas ya usaba `@OficinaId`, y
el CTE `MOVS_BASE` unificaba SaldoInicial (efectivo) + movimientos del día
(bancos/apps). Pero el **destino** estaba forzado a la bóveda principal de
`OficinaId = 1` (“para las tarjetas del dashboard”), de modo que el cierre en
Pichari/Huanta acreditaba en Huamanga.

**Corrección (autonomía sucursal):** conservar `MOVS_BASE`; destino =
bóveda abierta de `@OficinaId` (temporal de esa oficina si existe).  
Deploy: `deploy/sql/2026-10-16-usp-cerrar-cajas-diarios-oficina.sql`.  
Plan: [PLAN-MULTISUCURSAL-PRENDARIO.md](PLAN-MULTISUCURSAL-PRENDARIO.md).

### 2026-10-16 — Fondeo bóveda central → sucursal (inmediato)

**Regla de negocio deliberada (gerencia):** la autonomía de sucursales se
fondea con transferencia bóveda↔bóveda **inmediata** (`flagAceptar = 0` en
`usp_TransferirBoveda`: TRS origen + TRE destino). No se exige aceptación en
destino para operar Pichari / Andahuaylas. La UI de “Pendientes” solo
anula leftovers (`flagAceptar = 2`); no se vende como aceptación.

---

## Regla de decisión

Ante una diferencia entre legacy y moderno se aplica este criterio:

- **Regla de negocio deliberada** → se preserva, aunque parezca extraña. Se documenta solo si
  resulta contraintuitiva.
- **Defecto** (pérdida de centavos por redondeo, validación ausente, estado no controlado,
  condición de carrera) → se corrige y se registra aquí.
- **Hueco funcional** (el legacy nunca implementó algo que el negocio necesita) → se implementa
  y se registra aquí.

Nunca se cambia lógica financiera en silencio. Toda corrección que altere un importe, un saldo
o un estado contable debe aparecer en esta bitácora.

### 2026-09-14 — PDF saldo caja (cierre): Total efectivo / medios digitales

El PDF de `rpt-saldos-caja-pdf` (arqueo y auto al cerrar) ya traía
`usp_RptSaldosCajaResumenIngreso` como una sola línea. Ahora la cabecera muestra
**Total efectivo**, **Total medios digitales** y **detalle por medio** (misma
composición que el PDF de bóveda), parseando `ufnResumenCuentaCajaDiario`.

### 2026-09-14 — Pago OK + error falso por mora postergada ausente en BD

**Defecto UX:** tras restaurar BD 2026-09-01, faltan `usp_CreditoMora_Registrar` /
`_Liquidar` (script `deploy/sql/2026-06-credito-mora-postergada.sql`). El cobro
`usp_PagarCuotas` **sí confirmaba**, pero el orquestador de mora lanzaba excepción y la
API respondía 503/422 como si el pago hubiera fallado; un reintento devolvía nulo porque
la cuota ya estaba `PAG`.

**Corrección:** el endpoint `pagar-cuotas` no falla el cobro si la mora postergada falla
(se registra en log). Reaplicar el script de deploy tras cada restore. SPA solo pide mora
si `indMoraProducto === true`.


**Defecto corregido — P0:** cobro de **cuotas** con `TipoPagoId > 1` (Yape/Plin/…)
escribía el tipo en `MovimientoCaja` pero **no** creaba `MovimientoCajaExtension`
(`usp_PagarCuotas` solo lo hacía en pago libre). Esos pagos no entraban a Verificar
pagos ni bloqueaban el cierre. Se corrigió el SP (schema) y un safety-net en
`CajaPagoWriteService` (INSERT Extension idempotente tras el SP).

**Defecto corregido — P1:** liquidación de mora postergada ya no confía en
`esUltimaCuota` del cliente; el servidor verifica que no queden `PlanPago` PEN.

**Paridad UX:** fecha transferencia se envía como `dd/MM/yyyy HH:mm` (legacy);
arqueo lista anulados (`incluirAnulados`); doble clic muestra líneas OV
(`MostrarDetalleOvMovCaja`).

### 2026-09-14 — Caja diario: anular INI+PAG, tipo pago E/S, cierre

**Defecto corregido:** el endpoint `validar-anular-movimiento-caja` devolvía
`requiereConfirmacion=true` cuando un movimiento **INI** tenía cuotas **PAG**, y la SPA lo
trataba como “pedir confirmación”. En `CajaDiario.cshtml` ese `true` **bloquea** la anulación
(«Tiene Pagos de cuotas…»). Ahora la respuesta es `bloqueadoPorPagosCuota`; la SPA y el
`POST anular-movimiento-caja` rechazan con **409**. Observación siempre obligatoria.

**Paridad UX:** Egreso/Ingreso usa catálogo `ValorTabla` 13 (no hardcoded). Cierre ejecuta
validación antes de confirmar.

**Desviación deliberada (Saldos):** en MVC Saldos el `ValidarAnular` estaba comentado; modern
aplica el mismo bloqueo INI+PAG en el panel Anular de Saldos.

## Fuente de verdad

La base de datos es el contrato. La lógica de negocio vive en los procedimientos almacenados
(`CREDITO.usp_*`, `MAESTRO.usp_*`), no en el C# del legacy, que solo los invoca. El snapshot
versionado en `db/schema` refleja la entrega vigente; el legacy en C# se usa como referencia de
flujo de pantallas y experiencia de usuario, no de reglas de cálculo.

Ver `deploy/scripts/export-db-schema.ps1` y `deploy/scripts/restore-db-backup.ps1`.

---

## Registro

### 2026-09-13 — Saldos: PDF de módulo con layout RDLC (no tabular genérico)

**Tipo:** hueco funcional (los importes no cambian de origen)

Los tres PDF del módulo (`rpt-cajas-asignadas-pdf`, `rpt-saldos-caja-pdf`,
`rpt-movimiento-boveda-pdf`) salían por el generador tabular CSV→PDF. El RDLC de
producción (`rptCajasAsignadas`, `rptSaldoCaja`, `rptMovimientoBoveda`) tiene cabecera
de oficina/cajero/saldos, grupos INGRESOS/EGRESOS y totales. El moderno ahora genera
esos layouts en QuestPDF con los mismos SP y la misma cabecera (`ObtenerRptSaldoCajaCab`,
`usp_RptSaldosCajaResumenTipoCuenta`, saldos de `CREDITO.Boveda` + `usp_ResumenCuentaBoveda`
con total efectivo y medios digitales al inicio del PDF). Fechas e importes van en formato
`es-PE`.

### 2026-09-13 — Saldos caja: totales del historial calculados en servidor

**Tipo:** hueco funcional (los importes no cambian de origen)

El jqGrid del legado paginaba en servidor (`rowNum: 10` + `Skip/Take` en
`CajaDiarioBL.LstSaldosCajaDiarioJGrid`) y **no mostraba totales** en las grillas de historial
(solo en cajas asignadas). La SPA había pasado a traer el historial completo para poder sumar
en el cliente, lo que crece sin límite con los años.

Se restituye la paginación en servidor (`page`, `pageSize`, `buscar`) y los totales de saldo
inicial/final se calculan en SQL sobre **todo el filtro**, no sobre la página visible: así el
total es correcto y el navegador nunca recibe el historial entero. La consulta de bóveda pasó de
`JOIN ... DISTINCT` sobre `BovedaMov` a `EXISTS`, que da el mismo conjunto sin depender del
`DISTINCT` para deduplicar.

Se conserva una particularidad del legado: la grilla de caja chica **no filtra por oficina**
(`CajaChicaDiarioBL.LstSaldosCajaChicaDiarioJGrid` tampoco lo hace).

### 2026-09-13 — Asignar caja: cajero editable por administrador

**Tipo:** mejora de producto (la regla de negocio no cambia)

El MVC (`Saldos/Index.cshtml`) tiene el combo de usuario comentado y manda
`pUsuarioAsignadoId: 0`; `CajaDiarioBL.AsignarUsuarioCaja` ignora ese parámetro y abre la caja
a nombre de `Caja.CajeroId`. Si la caja no tenía cajero, el legado recién avisaba después de
guardar con «No tiene adignado un Cajero.».

La SPA mantiene la regla (`UsuarioAsignadoId = Caja.CajeroId`) y agrega dos cosas: el modal
muestra el cajero de la caja elegida, y el **administrador** puede corregirlo sin salir de la
pantalla (`POST /api/v1/cajas/guardar`, política `CreditoRolAdministrador`, antes de asignar).
Para los demás perfiles el cajero es de solo lectura y las cajas sin cajero quedan
deshabilitadas. Sin impacto en importes.

Además, `POST /api/v1/credito/asignar-caja` pasa a exigir la política `CreditoNoLecturaSaldo`:
antes cualquier autenticado podía asignar aunque la UI lo ocultara para `LECTURA_SALDO`.

### 2026-09-09 — Corrección de esquema en catálogos de almacén

**Tipo:** defecto (moderno, no del legacy)

Cinco tablas se consultaban bajo el esquema `MAESTRO` cuando en la base real viven en `ALMACEN`:
`Marca`, `Modelo`, `TipoArticulo`, `TipoMovimiento` y `Articulo`. Confirmado contra el EDMX del
legacy (`ITB.VENDIX.DA/VENDIXModel.edmx`) y contra el error SQL 208 devuelto por el servidor.

Efecto: los endpoints de marcas, modelos, tipos de artículo y tipos de movimiento respondían 503;
además fallaban la grilla de gestión de Artículos, el reporte de lista de precios general, salidas
y transferencias de almacén, el reporte de stock anulados y las altas y ediciones de Marca, Modelo
y Tipo de Artículo.

Corregidas 25 referencias en 11 archivos de infraestructura. Sin impacto en importes.

### 2026-09-09 — Tabla incorrecta en comprobante de movimiento de bóveda

**Tipo:** defecto (moderno, no del legacy)

`movimientobovedaticketreadservice.cs` consultaba `CREDITO.MovimientoBoveda`, que es el nombre de
la constraint de clave primaria, no de la tabla. La tabla real es `CREDITO.BovedaMov`. El resto de
servicios de bóveda ya usaba el nombre correcto.

Efecto: el comprobante de movimiento de bóveda no se podía emitir. Sin impacto en importes: la
consulta es de solo lectura y las columnas ya coincidían.

Detectado automáticamente por `EsquemaContratoTests` al ejecutarse por primera vez.

### 2026-09-09 — Análisis de la entrega de base `creditodb20260901.bak`

**Tipo:** análisis de entrega

Restaurada en paralelo como `CREDITO_20260901` (respaldo del 2026-09-01) y comparada contra la
base en uso. Resultado:

**Agregado por el cliente (13 objetos):** diez procedimientos de dashboards
(`usp_DashboardAdminResumen`, `AdminAnalistas`, `AdminFlujoCaja`, `AdminHistorico`,
`AdminHistoricoMensual`, `Gestor`, `GestorClientesMora`, `Productividad`, `Ranking`,
`TopAnterior`), `usp_RegistrarTransferenciaBancos`, y el flujo de condonación
(`usp_SolicitarCondonacion` más la tabla `CREDITO.CreditoCondonacion`). Ninguno está
implementado todavía en el sistema moderno.

**Modificado por el cliente (17 objetos):** tres índices nuevos de rendimiento en
`CREDITO.Credito` y `CREDITO.MovimientoCaja`; reescrituras importantes de
`usp_RptCobroDiario` (92 a 298 líneas), `usp_RptClientesInactivos`, `usp_RptCreditosActivos` y
`usp_RptAval`; y cambios menores en `usp_CompletarImpagos`, `usp_PagarCuotaPagoLibre`,
`usp_CerrarCajasDiarios`, `usp_RecalcularCajaDiario`, `usp_RptCreditosCierres` y `dbo.ufnFecha`.
`CREDITO.Tarea.FechaCreacion` perdió su valor por defecto.

**Ausente en la entrega:** las adiciones propias del sistema moderno. Se documentaron como
migraciones idempotentes en `deploy/sql` y se reaplican con `deploy/scripts/apply-migrations.ps1`.

### 2026-09-09 — Mora postergada frente a `MovimientoCajaId NOT NULL`

**Tipo:** divergencia deliberada, pendiente de confirmación con el negocio

La entrega del cliente define `CREDITO.CreditoMora.MovimientoCajaId` como `NOT NULL`. El flujo
moderno de mora postergada registra la mora de una cuota vencida antes de cobrarla, y usa
`MovimientoCajaId NULL` para marcarla como pendiente hasta que `usp_CreditoMora_Liquidar` genere
el movimiento de caja.

`deploy/sql/2026-06-credito-mora-postergada.sql` vuelve la columna nullable. Es una divergencia
respecto al esquema del cliente y debe confirmarse: la alternativa es rediseñar el estado
pendiente sin usar `NULL` como centinela.

### 2026-09-09 — `@@IDENTITY` reemplazado por `SCOPE_IDENTITY()` en liquidación de mora

**Tipo:** defecto con impacto financiero

`usp_CreditoMora_Liquidar` capturaba el id del movimiento de caja recién insertado con
`@@IDENTITY`, que devuelve el último identity generado en la conexión **incluyendo el de
cualquier trigger**. Si algún trigger inserta en otra tabla con identity, la mora se vincularía
a un movimiento de caja equivocado.

Corregido a `SCOPE_IDENTITY()`, que se limita al ámbito actual. Afecta la trazabilidad del
dinero cobrado por mora.

### 2026-09-09 — Mensajes de error técnicos ocultos al usuario

**Tipo:** endurecimiento de seguridad

El legacy y las primeras versiones de la API exponían el texto de la excepción en la respuesta
HTTP. Se reemplazó por mensajes genéricos en producción, conservando el detalle en el log del
servidor y en entorno de desarrollo.

Efecto en negocio: ninguno. Cambia solo el texto visible ante error.

### 2026-09-09 — Correcciones al script de prendario entregado por gerencia

**Tipo:** defectos en el script entregado

Gerencia entregó el DDL del módulo de crédito prendario. Se aplicó en
`deploy/sql/2026-09-prendario-modulo.sql` con cuatro correcciones:

1. **Permisos concedidos al módulo equivocado.** El script hacía
   `INSERT INTO MAESTRO.RolMenu (RolId, MenuId) VALUES (6, 38), (6, 39)` con los ids fijos. Los
   MenuId 38 y 39 ya existen en la entrega vigente y corresponden a **CONDONACION** y
   **DASHBOARD**; los menús de prendario reciben 40, 41 y 42 porque `MenuId` es `IDENTITY`. Tal
   cual, el script habría dado al rol ANALISTA acceso a condonación y al dashboard, y ningún
   acceso a prendario. Ahora los MenuId se resuelven por `Denominacion`.

2. **`CREATE TABLE` inválido.** Faltaba la coma entre `CodigoInterno nvarchar(50) NULL` y
   `CONSTRAINT FK_Prenda_Credito`, por lo que el lote fallaba con error de sintaxis.

3. **Tipos incompatibles.** `Credito.PrendaId` se declaraba `INT` mientras
   `Prenda.PrendaId` es `BIGINT IDENTITY`. Se unificó a `bigint`.

4. **Sin trazabilidad.** La prenda es un bien físico en custodia y la tabla no registraba quién
   la dio de alta ni quién la modificó. Se agregaron `UsuarioRegId`, `UsuarioModId` y `FechaMod`,
   nullables para no romper inserciones existentes.

El menú padre no lleva fila en `RolMenu` a propósito: `usp_MenuLst` lo deriva uniendo
`Menu.Orden` con la `Referencia` de los hijos concedidos. Verificado ejecutando
`MAESTRO.usp_MenuLst` con un usuario analista real sobre la base restaurada.

### 2026-09-09 — `CREDITO.Prenda` sustituye a `CREDITO.CreditoPrenda`

**Tipo:** decisión de diseño

El sistema moderno había creado una tabla provisional `CREDITO.CreditoPrenda` (una prenda por
crédito, campos mínimos). El diseño de gerencia usa `CREDITO.Prenda`, admite varias prendas por
crédito y agrega marca, modelo, serie, color, foto y código interno.

Se adopta `CREDITO.Prenda` porque el MVC legacy modificado va a leer esa tabla y ambos sistemas
comparten la base durante la migración strangler.

`CreditoPrenda` ya se retiró: `deploy/sql/2026-09-prendario-migrar-creditoprenda.sql` copia sus
filas a `Prenda` (con `Serie = 'N/T'`, que es el centinela del legacy), traslada el indicador y la
fecha de remate al crédito, y elimina la tabla.

### 2026-09-09 — Retirado el DDL en caliente

**Tipo:** endurecimiento de seguridad y operación

`CreditoPrendaSchema.EnsureAsync` ejecutaba `CREATE TABLE` en cada lectura y escritura de prenda.
Eso obliga a que la cuenta de la aplicación tenga permisos de DDL en producción, y hacía que el
esquema dependiera del código en lugar de las migraciones.

Eliminado. El esquema se toca solo desde `deploy/sql`, y la prueba de contrato
(`EsquemaContratoTests`) verifica que el SQL del código coincida con el snapshot.

### 2026-09-09 — `menutree.ts` duplicado tapaba los iconos del menú

**Tipo:** defecto por código redundante

Existían `src/utils/menutree.ts` y `src/utils/menutree.tsx` con el mismo contenido salvo que el
`.tsx` renderiza iconos. Vite resuelve `.ts` antes que `.tsx`, así que la aplicación cargaba
siempre la versión sin iconos y el trabajo del `.tsx` era código muerto.

Se eliminó el `.ts`. El menú ahora muestra los iconos que ya estaban implementados.

### 2026-09-09 — Eliminada la inyección artificial del menú de prendario

**Tipo:** endurecimiento de seguridad

`ensureCreditoPrendarioMenuItem` agregaba un ítem de menú sintético de prendario cuando el menú
del usuario no traía ninguno. Era un parche para cuando la base no tenía el menú, pero con la
ruta ya restringida habría concedido prendario a cualquier usuario con algún ítem de crédito.

Eliminada: el acceso sale de `MAESTRO.RolMenu`, que es la fuente real.

### 2026-09-09 — Prendario restringido al rol ANALISTA en la SPA

**Tipo:** endurecimiento de seguridad

`/credito/prendario` se resolvía por prefijo del hub `/credito`, así que cualquier usuario con
algún ítem del menú de crédito podía entrar. Se agregó a `EXACT_MENU_ROUTES`: ahora exige que el
menú del usuario conceda esa ruta en concreto, que es lo que hace `RolMenu` solo para ANALISTA.

### 2026-09-09 — `MontoTasacion` no cuadraba con los bienes guardados

**Tipo:** defecto con impacto financiero

En `CreditoBL.GuardarPrendario` (rama `Prendario-Eber` del legacy) el guardado descarta las
prendas sin descripción:

```csharp
foreach (var p in pPrendas.Where(x => !string.IsNullOrWhiteSpace(x.Descripcion)))
```

pero el total se calcula sobre la lista completa:

```csharp
credito.MontoTasacion = pPrendas.Sum(x => x.ValorTasacion);
```

Un renglón con tasación y sin descripción no se guarda como bien pero sí suma al
`MontoTasacion` del crédito. El monto garantizado queda por encima del valor de los bienes que
la empresa realmente tiene en custodia, y es la cifra que se imprime en el contrato.

En el moderno la suma se calcula sobre las prendas efectivamente insertadas. Ver
`docs/migration/PARIDAD-PRENDARIO.md`.

### 2026-09-09 — El listado prendario del legacy no filtra por oficina

**Tipo:** hueco de aislamiento de datos

`PrendarioController.ListarPrendarioGrd` consulta `Credito` con el único filtro
`EsPrendario = 1 OR ProductoId = 2`. Un analista de cualquier oficina ve los créditos prendarios
de todas, con nombre, documento y celular del cliente. El resto del sistema moderno acota cada
consulta de crédito a la oficina del token (`ValidateJwtOficina`), así que replicar el legacy
aquí abriría un hueco que ya está cerrado en los demás módulos.

`/api/v1/prendario/resumen` y `/api/v1/prendario/creditos` exigen `oficinaId`, lo validan contra
el token y filtran por `Credito.OficinaId`.

**A confirmar con el cliente:** si gerencia necesita una vista consolidada de todas las
oficinas, corresponde un endpoint aparte con su propia autorización, no relajar este.

### 2026-09-09 — La categoría del listado se calcula en SQL, no en memoria

**Tipo:** rendimiento

El legacy trae las filas y luego llama a `CalcularCategoria` por cada una en C#, de modo que no
puede paginar ni contar por categoría en el servidor. Con 2414 créditos prendarios en la base
del cliente eso significa traer la tabla completa en cada carga del listado.

En el moderno el `CASE` de la categoría y los días para vencer viven en la consulta, sobre
`dbo.ufnFecha()` para no depender del reloj del servidor de aplicación. Así el `OFFSET/FETCH`
pagina sobre el conjunto ya clasificado. El orden de evaluación es el mismo que el del legacy.

### 2026-09-09 — Alta de solicitud prendaria repetida

**Tipo:** defecto de datos

`CreditoBL.CrearSolicitudCreditoPrendario` inserta un crédito en estado `CRE` en cada llamada,
sin comprobar si la persona ya tiene una solicitud abierta. Su método hermano,
`CrearSolicitudCredito`, sí lo comprueba. Dos clics en el botón dejan dos solicitudes muertas en
`CRE` para la misma persona.

`CrearSolicitudPrendariaAsync` reutiliza la solicitud prendaria en `CRE` de la persona en esa
oficina, igual que la ordinaria.

Como efecto del indicador nuevo, la reutilización de la solicitud ordinaria pasó a exigir
`EsPrendario = 0`: sin eso, pedir un crédito normal para una persona con una solicitud prendaria
abierta devolvía la prendaria.

### 2026-09-09 — `EsPrendario` se rellena en la cartera existente

**Tipo:** migración de datos

La columna nace con `DEFAULT 0`, así que los 2414 créditos del producto CREDI PRENDARIO que ya
existían en la base del cliente quedaban con el indicador apagado. El listado los recuperaba por
`ProductoId = 2`, pero el resumen (que filtra por `EsPrendario = 1`) marcaba cero créditos
prendarios vigentes teniendo 114 desembolsados, y el índice filtrado
`IX_Credito_EsPrendario` quedaba vacío.

`2026-09-01-prendario-modulo.sql` rellena `EsPrendario = 1` donde `ProductoId = 2`. El producto
es la fuente de verdad; el indicador es una denormalización para el índice filtrado.

### 2026-09-09 — Orden de las migraciones de prendario

**Tipo:** defecto de despliegue

`apply-migrations.ps1` ejecuta los `.sql` en orden alfabético, y
`2026-09-prendario-migrar-creditoprenda.sql` ordenaba antes de
`2026-09-prendario-modulo.sql`. Como la migración de datos está guardada con
`IF OBJECT_ID('CREDITO.Prenda') IS NOT NULL`, sobre una base recién restaurada no habría hecho
nada y los bienes se habrían quedado en la tabla vieja sin aviso.

Los scripts pasan a llamarse `2026-09-01-prendario-modulo.sql` y
`2026-09-02-prendario-migrar-creditoprenda.sql`, y el segundo lanza `THROW 51000` si encuentra
`CreditoPrenda` sin `Prenda` en lugar de no hacer nada.

### 2026-09-09 — Contrato y acta prendarios en QuestPDF

**Tipo:** hueco funcional cubierto

El legacy genera `rptContratoPrendario.rdlc` y `rptActaEntregaPrendario.rdlc`, y anexa el PDF
fijo `ClausulasPrendario.pdf` al contrato. El moderno los sustituye por QuestPDF
(`/api/v1/prendario/contrato-pdf` y `/acta-entrega-pdf`). Ambos exigen al menos un bien
guardado (409 si no hay). El departamento y la provincia salen del catálogo
(`MAESTRO.Distrito` → `Provincia` → `Departamento`), no del literal `AYACUCHO` del legacy.

Las cláusulas fijas se anexan con `PrendarioPdfMerge` sobre el PDF oficial de la rama
`Prendario-Eber` (`Web/Reporte/ClausulasPrendario.pdf`), embebido en
`ReportAssets/ClausulasPrendario.pdf`. El moderno estampa fecha, nombre y DNI sobre
los blancos de la última página (`Ayacucho, __ de __ de ____`) para no rellenar a
mano; el texto legal no se transcribe.

El importe en letras corrige el "VEINTIuno" del legacy y emite `VEINTIUN`.

Anexo A / Anexo B y el acta reproducen los campos y el texto legal del RDLC
(`rptContratoPrendario.rdlc`, `rptActaEntregaPrendario.rdlc`). No se transcriben las
19 cláusulas: el PDF oficial se anexa y se le estampa la fecha de generación.

### 2026-09-09 — Aviso WhatsApp de vencimiento prendario

**Tipo:** paridad con desviación deliberada

El legado envía plantillas de WhatsApp Business (Meta) al arrancar IIS
(`Global.asax`) y con `TareasProgramadas/ProbarWhatsapp?pClave=`. El moderno usa un
`BackgroundService` diario a las 08:00 (zona Lima) y opcionalmente una pasada al
arrancar. La plantilla es `aviso_vencimiento_prendario` (`{{1}}` nombre, `{{2}}`
fecha `dd/MM/yyyy`, `{{3}}` importe `MontoCredito + MontoCredito * Interes / 100`).
El token vive en user-secrets, no en el repositorio. Con credenciales de prueba Meta
solo entrega a números agregados como testers.

### 2026-09-09 — `usp_Credito_Ins` y el índice filtrado de prendario

**Tipo:** defecto de despliegue

`IX_Credito_EsPrendario` es un índice filtrado (`WHERE EsPrendario = 1`). Cualquier
`UPDATE`/`INSERT` sobre `CREDITO.Credito` desde un módulo creado con
`QUOTED_IDENTIFIER OFF` falla con el error 1934. `usp_Credito_Ins` (generar crédito,
prendario y ordinario) nació así en la base del cliente; la solicitud en `CRE` sí
insertaba porque Dapper abre la sesión con `QUOTED_IDENTIFIER ON`.

`2026-09-03-usp-credito-ins-quoted-identifier.sql` recrea el procedimiento con las
opciones correctas y deja el cuerpo intacto. `2026-06-usp-credito-ins-saldo-compat.sql`
pasa a emitir `SET QUOTED_IDENTIFIER ON` antes del `CREATE OR ALTER` para que una
restauración posterior no vuelva a dejarlo apagado.

### 2026-09-09 — CTE `Base` en el listado prendario

**Tipo:** defecto

`ListarAsync` usaba un CTE `Base` y luego dos `SELECT` (conteo y página). Un CTE solo
vive para la sentencia inmediata, así que el segundo `SELECT` respondía
«El nombre de objeto 'Base' no es válido». El conjunto intermedio pasa a una tabla
temporal `#PrendarioListado`.

### 2026-09-10 — Tableros de Inicio (analista y gerencial) acotados a la oficina del JWT

**Tipo:** paridad con desviación deliberada

El legado `Dashboard/Gestor` y `Dashboard/Admin` invoca SPs del bak 2026-09-01
(`usp_DashboardGestor*`, `usp_DashboardAdmin*`) que no están versionados en git y, en
producción, los de gestor llegaron a timeout. El moderno no los llama: un batch Dapper
por tablero replica la semántica (colocaciones DES/PAG/REP, cobro CUO, saldos de plan
de pago, flujo por caja de la oficina, analistas de `UsuarioRol`).

Desviación: los SP de Admin del cliente reciben solo `fechaCorte` y agregan toda la
compañía. Aquí `GET /api/v1/dashboard/admin` y `GET /api/v1/dashboard/analista` usan
`OficinaId` (y `UsuarioId` en analista) del JWT, igual que el resto de la API. Un
administrador ve el tablero gerencial en `/inicio`; `?vista=modulos` abre el mapa de
módulos y `?vista=analista` el tablero personal si también tiene rol ANALISTA.

### 2026-09-10 — Solicitud de condonación (`CreditoCondonacion`)

**Tipo:** paridad con el bak 2026-09-01

El legado tiene bandeja `Condonacion/Index` y, al aprobar, marca `IndAprobado` y cobra
la CxC en la caja que originó el pedido. El procedimiento `usp_SolicitarCondonacion`
(caja, crédito, mora) no estaba en el moderno. Se versiona tal cual en
`deploy/sql/2026-09-10-credito-condonacion.sql`. El C# no recalcula `TotalPago`.

Desviación deliberada: el listado y el alta se acotan a la oficina del JWT (el MVC
listaba todas las pendientes de la compañía). El cierre de caja bloquea si esa caja
tiene solicitudes sin aprobar, igual que `ValidarCierreCajaDiario`.

### 2026-09-10 — Transferencia entre bancos de bóveda

**Tipo:** paridad con el bak 2026-09-01, con endurecimiento de saldos

El legado `Boveda/RegistrarTransferenciaBancos` llama `usp_RegistrarTransferenciaBancos`
(dos `BovedaMov` `TRF`, salida origen / entrada destino) y no recalcula saldos. El SP no
estaba versionado. Se deja el cuerpo tal cual en
`deploy/sql/2026-09-10-boveda-transferencia-bancos.sql`. El C# no arma los movimientos.

Desviaciones deliberadas:

- Combos de origen/destino: catálogo `MAESTRO.ValorTabla` tabla 13 (incluye efectivo), no
  los ocho IDs fijos de Huanta del `Index.cshtml`.
- Tras un `Resultado = 1` se ejecuta `usp_ActualizarSaldosBoveda`, igual que el resto de
  escrituras modernas de bóveda.
- La glosa es obligatoria (el MVC la enviaba vacía y el SP concatenaba `Trf. Salida: `).
- `POST /api/v1/credito/transferir-boveda-bancos` lee `Resultado`/`Mensaje` del SP; el BL
  legado usaba `ExecuteSqlCommand` y trataba un `SELECT 0` como éxito.

### 2026-09-10 — Informe de movimientos de bóveda exigía un ítem de menú extra

**Tipo:** defecto (moderno)

Quien tiene Bóveda ya consulta `usp_RptMovimientoBoveda` (grilla y PDF) en
`/tesoreria/boveda`. El enlace «Ver movimientos bóveda» iba a
`/tesoreria/movimiento-boveda`, ruta que el guardia de menú no heredaba del ítem
Bóveda. Un ADMIN sin el reporte suelto veía «Sin permiso». Ahora Bóveda abre ese
informe; la API sigue acotada a la oficina del JWT.

### 2026-09-10 — Comisiones: paridad del vacío del MVC

**Tipo:** paridad (sin lógica que migrar)

`ComisionController.Index` solo renderiza `<h2>Comisiones</h2>`. No hay BL, SP ni
tabla. `/admin/comisiones` deja constancia de eso; no se inventa liquidación. El hub
Administración puede abrir esa pantalla reservada (usuarios, roles y oficinas siguen
exigiendo su ítem de menú).

### 2026-09-10 — PDFs tabulares: catálogo RDLC por título (tildes) y layout usable

**Tipo:** defecto de presentación (moderno)

`TabularPdfDocument` ya tenía mapeo de columnas al estilo RDLC, pero
`TryGetByLegacyTitle` comparaba el título literal. La API envía «Movimiento bóveda»
y el mapa tenía «Movimiento boveda»: el PDF caía al fallback genérico (cabeceras
camelCase, columnas iguales, hoja vertical). El listado que se imprimió desde
bóveda salía ilegible.

Se normalizan tildes/mayúsculas, se añaden los alias que usa `Program.cs`
(saldo cartera, avales, morosidad crédito, etc.) y movimiento de bóveda vuelve a
A4 apaisado. Importes y fechas se formatean solo en pantalla (`es-PE` / `dd/MM/yyyy`);
los `usp_*` no cambian. No se replica el RDLC píxel a píxel.

### 2026-10-06 — Retirada `FechaNotifWhatsapp3d` de `CREDITO.Credito`

**Tipo:** decisión de diseño (operación + modelo)

La columna marcaba “aviso WhatsApp de hoy” para no listar de nuevo el mismo crédito.
En operación no se usaba de forma confiable (chat `wa.me` manual) y sobrecargaba
`Credito` con telemetría de integración. Se elimina del legacy (`PrendarioLegacy`) y
del moderno; script `deploy/sql/2026-10-06-prendario-drop-fecha-notif-whatsapp.sql`.
Los deltas mínimos del bak 2026-09-22 **no** crean esa columna. Si más adelante Cloud
API exige idempotencia, irá a tabla auxiliar, no a `Credito`.

### 2026-10-07 — Morosos empresariales en Informes (ACL, no menú)

**Tipo:** paridad + endurecimiento

Módulo legado `MorosidadController` / pantallas bajo Cierre gerencial. El moderno
expone `/informes/morosos` + `/api/v1/morosidad/*` con `CREDITO.usp_MorosidadEmpresa`
(ya presente en bak 2026-09-22). ACL: `Morosidad:UsuarioConsultaIds` (default 3, 10);
`PermitirAdministradores=false` por paridad con el `_Layout` MVC. La ruta está en
`EXACT_MENU_ROUTES` para que el hub de reportes no la abra sin permisos. Detalle:
[PARIDAD-MOROSIDAD.md](PARIDAD-MOROSIDAD.md).

### 2026-10-08 — Deltas mínimos bak producción (geo + prendario + clave)

**Tipo:** operación de cutover

Sobre `CREDITO20260922` no se corre el cutover grande: solo
`2026-09-23-prod-bak-deltas-minimos.sql` (+ mora postergada si aplica) y
**obligatoriamente** `2026-09-03-usp-credito-ins-quoted-identifier.sql` tras crear
`IX_Credito_EsPrendario`. No hace falta reescribir el cuerpo de `usp_Credito_Ins`.
Ver [DEPLOY-AL-SUBIR.md](DEPLOY-AL-SUBIR.md).

### 2026-12-19 — Portal de Clientes: activación con código + PIN

**Tipo:** mejora de seguridad y experiencia (sin paridad legacy)

Se reemplaza "clave temporal + cambio obligatorio" por **código de activación de un solo uso (72 h) + PIN de 6
dígitos**. Se descartó "solo DNI en la primera entrada" por ser el DNI un dato no secreto (riesgo de toma de cuenta).
SQL: `2026-12-19-portal-clientes-activacion.sql` (#53 del manifiesto). `POST /portal-cliente/auth/activar` nuevo;
`/provisionar` ahora devuelve `codigoActivacion` y `expiraEn` en lugar de `claveTemporal`. Detalle y alternativas:
[SSD-21 §11](../ssd/SSD-21-portal-clientes.md).

