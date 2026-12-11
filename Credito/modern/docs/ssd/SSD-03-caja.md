# SSD-03 — Caja (diario, chica, saldos, verificar)

**Estado:** as-built · 2026-09-11 · Cobro campo 2026-10-12 · tickets 2026-11-09 · conteo billetes 2026-11-11 · cobro digital 2026-11-29 · buscador dock 2026-12-02 ([SSD-12](SSD-12-validacion.md))  
**Código:** `/caja/*` · `/api/v1/credito/*` (caja) + venta rápida de mostrador  
**Fuente legacy:** `CajaDiarioController`, `CajaChicaController`, `SaldosController`, `VerificarPagosController`, `CajaController` (maestro), vista `Credito/CajaDiario.cshtml`  
**Doc de ingeniería:** [caja_diario_migracion.md](../caja_diario_migracion.md), [caja_saldos_migracion.md](../caja_saldos_migracion.md), [caja_chica_verificar_migracion.md](../caja_chica_verificar_migracion.md), [tickets_comprobantes.md](../tickets_comprobantes.md) · guía [SSD-20](SSD-20-contextual-onboarding.md)

## 1. Propósito y actores

Operación de efectivo del día: cobrar, desembolsar, arqueo, cierre, caja chica y verificación de transferencias.

| Rol | Uso |
|-----|-----|
| Gestor / cajero | Caja diario de su sesión (cobros, desembolso APR, E/S, arqueo) |
| Encargado | Saldos, asignar, cierre masivo, conciliar (caja central) |
| Administrador | Maestro de cajas, anular movimiento, mismos cierres |
| `LECTURA_SALDO` | Solo consulta de saldos; sin asignar ni cerrar |

## 2. Alcance

**Entra**

- `/caja/diario`, `/caja/chica`, `/caja/saldos`, `/caja/asignar`, `/caja/verificar-pagos`, `/caja/maestro` (`/mantenimiento/cajas`)
- En `/mantenimiento/cajas` (2026-12-09): filtrado por oficina de sesión por defecto (`sedeId = oficinaSesionId`) y check **`Ver toda la red`** visible únicamente para `ADMINISTRADOR` en Central (`GET /api/v1/cajas/gestion?sedeId=...`).
- `/caja/cobro` — Cobro campo del gestor (cola Cartera / Por enviar / Enviados, offline, GPS). Alias legacy `/caja/cobro-bloque` → redirect
- Mora postergada al cobrar; solicitar condonación desde diario (bandeja en SSD-02)
- Tickets PDF de movimiento cuando el SP devuelve `MovimientoCajaId` (Arqueo, Movimientos, Cobro Enviados, Consulta crédito). Campos: oficina, usuario, **medio tipado**, cliente, glosa, desglose CUO / E·S — ver [tickets_comprobantes.md](../tickets_comprobantes.md)
- UX 2026-12-02: buscador cobranzas/desembolsos en dock Credix (`credix-search-dock`, sticky solo móvil); tips `caja-diario` / `caja-cobrar` (SSD-20)

**No entra**

- Ficha completa de cliente / corrección GPS en oficina → SSD-05
- Tesorería / bóveda / transferencia entre bancos → SSD-04
- Informes cobro diario, cajas asignadas, caja diario → SSD-07
- Venta rápida de mostrador como módulo → SSD-10 (el diario puede enlazar el endpoint de venta)

## 3. Paridad MVC

| Legacy | SPA | Observación |
|--------|-----|-------------|
| `/Credito/CajaDiario` | `/caja/diario` | Tabs vs pestañas jQuery; mismos `usp_*` |
| `/CajaChica` | `/caja/chica` | Gastos, rendición, arqueo, transferir bóveda |
| `/Saldos` | `/caja/saldos` | Asignadas, saldos, cierre masivo, conteo billetes |
| Asignar (modal Saldos) | Modal en `/caja/saldos` + ruta `/caja/asignar` | SI = efectivo (o 0) + dotación digital opcional 1:1; menú exacto `/caja/asignar` |
| `/VerificarPagos` | `/caja/verificar-pagos` | Exact menu |
| `/Caja` (mantenimiento) | `/mantenimiento/cajas` | Ítem CAJA módulo MANTENIMIENTO |
| Impresos RDLC cajas / saldo / bóveda desde Saldos | PDF API (`downloadCajasAsignadasPdf`, `downloadRptSaldosCajaPdf`, movimiento bóveda) | Ya no se abre MVC |

Menú vivo: CAJA DIARIO `Credito/CajaDiario`, CAJACHICA `CajaChica`, SALDOS CAJA `Saldos`, VERIFICAR PAGOS `VerificarPagos`, CAJA `Caja` (mantenimiento).

## 4. Contrato de datos

| Procedimiento / tabla | Uso |
|-----------------------|-----|
| `usp_PagarCuotas`, `usp_PagarCuotaPagoLibre`, `usp_PagarCuotasCancelacion` | Cobro |
| `usp_CompletarImpagos` / `usp_CompletarImpagosValidacion` | Impagos 0 del día |
| `usp_CreditoMora_Registrar` / `_Liquidar` | Mora al pagar / última cuota |
| Desembolso, E/S, anular movimiento | Mismos `usp_*` que `CajaDiarioController` |
| `usp_ReconciliarCajaDiario`, `usp_RecalcularCajaDiario`, `usp_CerrarCajaDiario` | Arqueo y cierre |
| `usp_SolicitarCondonacion` | Pedido desde diario; cierre bloquea si hay pendientes de esa caja |
| `usp_PagosNoVerificados` | Verificar Yape/Plin/transferencia |
| Caja chica: E/S, rendición, cierre, transferir bóveda | `usp_*` de `CajaChica` |
| Validar cierre + conteo billetes + cerrar cajas | Secuencia Saldos MVC |

El C# no recalcula `TotalPago` ni saldos de cuota.

## 5. API y SPA

| Método y ruta | Política | Pantalla |
|---------------|----------|----------|
| `GET caja-diario-sesion` | `CreditoUser` | `/caja/diario` |
| `POST pagar-cuotas`, `pagar-cuota-importe-libre`, `pagar-cuotas-cancelacion` | Operador | Cobranzas |
| `POST completar-impagos`, `GET completar-impagos-validacion` | Operador | Cobranzas |
| `POST realizar-desembolso` | Operador | Desembolsos |
| `POST entrada-salida-caja-diario`, `POST confirmar-clave-caja-diario` | Operador | Egreso (clave) |
| `POST anular-movimiento-caja` | `CreditoRolAnularMovimientoCaja` | Arqueo |
| `POST transferir-saldos-caja-diario`, `POST reconciliar-caja-diario`, `POST cerrar-caja-diario` | Operador | Arqueo / cierre |
| `GET pagos-no-verificados` | CreditoUser (+ menú) | `/caja/verificar-pagos` (listado) |
| `POST verificar-pago-transferencia` | Encargado/Admin | Verificar transferencia |
| `GET monto-boveda-asignacion` | CreditoUser | Efectivo + `medios[]` para asignar |
| `POST asignar-caja` | `CreditoNoLecturaSaldo` | Abre caja; SI efectivo; dotación digital en SPA vía `transferir-boveda-caja` |
| `POST pagar-cuenta-por-cobrar` | Operador | GAD/CxC con `tipoPagoId` + fecha digital |
| `POST entrada-salida-caja-diario` | Operador | E/S tipado; digital → extensión / verificar |
| `POST …/conciliar-pagos-yape`, `POST …/conciliar-pagos-plin` | Encargado/Admin | Verificar: Excel Yape (TE PAGÓ) / capturas Plin OCR |
| `GET saldos-caja-diario*`, cierre masivo / asignar | Según rol / `LECTURA_SALDO` | `/caja/saldos`, `/caja/asignar` |
| Caja chica E/S, rendición, `cerrar-caja-chica-diario`, transferir bóveda | Operador | `/caja/chica` |
| `POST solicitar-condonacion` | Operador | Diario → bandeja SSD-02 |
| `GET creditos-gestor-desembolsados` | CreditoUser | `/caja/cobro` (incluye `latitud`/`longitud` de Cliente) |
| `POST cobrar-planilla-bloque` | Operador | Cobro Cartera → Cobrar/Registrar (`CompletarImpagos: false`). Impagos solo vía `POST completar-impagos` en Diario |
| `POST pagar-cuota-importe-libre` | Operador | Diario cobranzas (pago libre) |
| `POST /api/v1/clientes/{id}/ubicacion` | CreditoUser | Cobro móvil si el cliente **aún no** tiene GPS (SPA); API siempre puede actualizar |

### Cobro campo — Cartera → Enviados (coordinado con Diario)

| Concepto | Comportamiento |
|----------|----------------|
| Cartera | Tipar monto/método + **Cobrar** (uno) o **Registrar** (varios tipados) |
| Registrar | `POST cobrar-planilla-bloque` con `CompletarImpagos: false` → Enviados + `MovimientoCajaId` |
| Diario → Enviados | Pago en Cobranzas marca el crédito en Enviados (`origen: diario`) y limpia tipado/offline |
| Caches | Tras cobro (Diario o Cobro) se invalidan sesión, movimientos, cartera gestor |
| Tickets | Solo en **Enviados** (Imprimir bajo demanda). PDF con medio tipado (Gerente/René) |
| Offline | Tipados en Cartera; sync omite ya enviados / sin deuda; errores por crédito |
| Completar impagos | Solo Caja Diario → Cobranzas |

### Cobro digital (Yape / transferencia / QR)

| Concepto | Comportamiento |
|----------|----------------|
| Instrucciones | `CobroMedioInstrucciones`: QR dinámico (monto), celular, cuenta, CCI |
| Constancia | **No** hay cámara/galería ni OCR en el cobro; tipificar fecha/hora del voucher |
| Verificar | Encargado en `/caja/verificar-pagos` (Excel Yape / capturas Plin OCR en contenedor) |

### Cobro campo — GPS (producto)

| Regla | Comportamiento |
|-------|----------------|
| Etiqueta del enlace | Siempre la **dirección** textual (o «Ver ubicación GPS» si solo hay coords) |
| Destino del enlace | Con GPS → `maps?q=lat,lng`; sin GPS → búsqueda por dirección |
| Botón «Registrar mi ubicación» | Solo **vista móvil** (`fieldMode`) y solo si **faltan** lat/lng |
| Confirmación | Modal: confirmar que está en el negocio del cliente |
| Offline | Tipado sí; **no** registra GPS sin red (mensaje claro). Caché `credix.cobroBloqueCartera.v3` (lat/lng); al cargar migra v1/v2 → v3 sin perder planilla |
| Precisión baja | Si el dispositivo reporta &gt; ~80 m, avisa pero guarda (mejor al aire libre) |
| Tras guardar GPS | Actualiza planilla en memoria + caché local; el botón desaparece |
| Corregir GPS malo | Ficha cliente → Ubicación (SSD-05), no reaparece el botón en campo |

## 6. Seguridad

- Sesión de caja y `oficinaId` del JWT; no se opera la caja de otra oficina.
- `EXACT_MENU_ROUTES`: `/caja/asignar`, `/caja/saldos`, `/caja/verificar-pagos`, `/caja/maestro`, `/mantenimiento/cajas`. El hub `/caja` no las habilita.
- Egreso pide confirmación de clave (SPA + `UsuarioPasswordHasherCompat` en MVC).
- Anular movimiento: rol anulación o administrador.
- Importes / glosas: `TesoreriaValidacion` + `formRules` ([SSD-12](SSD-12-validacion.md)).

## 7. Criterios de aceptación

> **Documentación:** criterios redactados al 100%. Las casillas registran **evidencia de ejecución** (Development / preprod), no huecos de spec.

- [x] Ítem CAJA DIARIO abre sesión del día; cobro de cuota llama `usp_PagarCuotas` y emite ticket si hay `MovimientoCajaId`. — [SMOKE-SIGN-OFF](../SMOKE-SIGN-OFF.md) `JVILLALOBOS` mov. 2287634 / ticket ~36 KB 2026-10-10
- [ ] Completar impagos confirma y registra CUO 0; el cierre usa la validación GET, no bloquea el POST.
- [ ] Última cuota con mora liquida `usp_CreditoMora_Liquidar` (producto con `IndMora`).
- [ ] Cierre de caja falla con mensaje de condonaciones pendientes de esa caja.
- [ ] Verificar pagos confirma transferencia y actualiza el movimiento.
- [ ] `LECTURA_SALDO` ve `/caja/saldos` sin asignar ni cierre masivo.
- [ ] PDF de cajas asignadas / saldo caja / movimiento bóveda desde Saldos usa JWT, no RDLC MVC.
- [ ] Hub `/caja` no abre asignar / saldos / verificar.
- [x] Cobro móvil (`/caja/cobro`): sin GPS muestra «Registrar mi ubicación»; con GPS solo enlace dirección → coords. — SMOKE G2 2026-10-12 + `clienteMapaNavegacion` / `cobroCampoSmokeParity`
- [x] PC (tabla): columna **Ubicación** con enlace mapa; **sin** botón de captura GPS. — SMOKE G1 2026-10-12 + parity
- [x] Cartera Cobrar/Registrar con `CompletarImpagos: false`; tickets solo Enviados; sin day-lock duro. *(parity C1–C3 — `cobroCampoSmokeParity`)*

## 8. Desviaciones

- 2026-09-14 — cierre auditoría: Extension en cuotas digitales; mora última cuota server-side; arqueo anulados; detalle OV; fecha transferencia legacy ([BITACORA](../migration/BITACORA-DESVIACIONES.md))
- 2026-09-14 — anular INI+PAG: bloqueo real (no “confirmación”); observación obligatoria; E/S usa ValorTabla 13; cierre valida antes de confirmar ([BITACORA](../migration/BITACORA-DESVIACIONES.md))
- 2026-09-10 — condonación: listado/alta por oficina JWT; bloqueo de cierre como `ValidarCierreCajaDiario` ([BITACORA](../migration/BITACORA-DESVIACIONES.md))
- **2026-10-24 — maestro de cajas por sede:** sucursal no lista ni crea cajas ajenas ([004-alcance-red](../speckit/004-alcance-red/spec.md)).
- 2026-09-09 — mora postergada y `SCOPE_IDENTITY` en liquidación
- **2026-11-11 — céntimos ROUND 2:** conteo de billetes solo efectivo tipado, moneda 0.05, cierre masivo valida 409 y sobrante ≥ 0. Saldo final sin perder céntimos: SQL `usp_RecalcularCajaDiario` / `usp_CerrarCajasDiarios` con `ROUND(,2)` y C# `CajaDiarioCierreService` (`SaldoFinal` ROUND 2, antes 1 decimal). Detalle en [caja_saldos_migracion](../caja_saldos_migracion.md); deploy en `deploy/sql/2026-11-06-caja-saldo-final-centimos.sql` y `2026-11-11-usp-cerrar-cajas-diarios-centimos.sql` ([orden](../migration/DEPLOY-AL-SUBIR.md), [README Azure](../../deploy/sql/README-2026-11-08-AZURE.md); [BITACORA](../migration/BITACORA-DESVIACIONES.md))
- **2026-11-29 — cobro digital sin OCR de constancia:** QR/cuenta/CCI + tipado de hora; verificar Plin/Yape intacto ([BITACORA](../migration/BITACORA-DESVIACIONES.md)).

Aceptadas de producto: grilla de desembolsos APR (el MVC era un formulario); modal de movimientos de toda la caja; tickets auto cuando el SP devuelve id; rendiciones de caja chica en línea (no pixel-perfect de modales legacy); Saldos Anular aplica bloqueo INI+PAG aunque el MVC lo tenía comentado; cobro de cuota admite tipo pago digital (legacy solo efectivo) **con** Extension/Verificar.

## 9. Pruebas y evidencia

- API: `pagarcuotasendpointtests`, `pagarcuotascancelacionendpointtests`, `completarimpagosvalidacionendpointtests`, `cerrarcajadiarioendpointtests`, `validarcierrecajadiarioendpointtests`, `reconciliarcajadiarioendpointtests`, `transferirsaldoscajadiarioendpointtests`, `saldoscierreendpointtests`, `asignarcajaendpointtests`, `cajachicaoperacionendpointtests`, `creditocondonacionendpointtests`, `clienteendpointstests` (ubicacion 401/400)
- SPA: `menuRouteAccess.test.ts`; `clienteMapaNavegacion.test.ts`; `creditoGestorPendiente.test.ts` (lat/lng); `cobroBloqueOffline.test.ts` (v3 + migrate v2); `deviceGeolocation.test.ts`
- Smoke: abrir diario, cobrar cuota efectivo + Yape (aparece en Verificar), verificar pago, intentar cierre con pendiente digital (bloquea), anular, cierre limpio; encargado en saldos; **GPS campo/ficha → [SMOKE-SIGN-OFF § GPS](../SMOKE-SIGN-OFF.md)**

## 10. Go-live

**Caja Diario listo** en Development (auditoría 2026-09-14). Desplegar `CREDITO.usp_PagarCuotas.sql` en BD (API ya tiene safety-net Extension). Cutover: humo cajero + encargado (asignar, cierre masivo, caja chica) en preprod.
