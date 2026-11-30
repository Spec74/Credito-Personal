# Módulo Bóveda — Legacy → Modern

Spec SSD (actores, aceptación, go-live): [docs/ssd/SSD-04-boveda.md](ssd/SSD-04-boveda.md). Este archivo conserva el mapa fino de pantallas y fases.

Paridad con `Web/Controllers/BovedaController.cs` y `Views/Boveda/Index.cshtml`.

## Mapa

| Legacy | Modern | API |
|--------|--------|-----|
| `/Boveda/Index` | `/tesoreria/boveda` | Varios bajo `/api/v1/credito/*` |
| Bloque «ESTADO DE DINERO» | `BovedaEstadoDineroPanel` | `GET /credito/boveda-estado-dinero` |
| Grilla cierres bóveda | `BovedaHistorialGrillas` (tabla 1) | `GET /credito/boveda-listar` |
| Grilla movimientos | Historial (tabla 2) | `GET /credito/rpt-movimiento-boveda` |
| Grilla saldos caja | Historial (tabla 3) | `GET /credito/saldos-caja-diario-boveda` |
| Operaciones (tabs) | `BovedaOperacionesPanel` | ingreso/egreso, transferencias, cierre |
| Informe movimientos | `/tesoreria/movimiento-boveda` | PDF/CSV existentes |
| Menú Crédito → Clientes / Bóveda | Hub `/credito` + enlace Bóveda | `MenuSpaPathResolver` → `/tesoreria/boveda` |

## Pantalla principal

1. **Cabecera / liquidez** — KPIs de página + panel liquidez (principal · temporal · cajas · total). Una sola fuente de verdad de montos; el historial no repite dashboard.
2. **Medios de pago** — resumen por medio (`boveda-medios-red`); Central agrupa familias Yape/Interbank.
3. **Operaciones** — ingreso/egreso, a caja, a analista (embudo→efectivo), entre medios, temporal, fondeo/remesa (origen+destino), pendientes (anular), cierre. Títulos sin blurbs duplicados.
4. **Historial** — Sesiones / Movimientos / Cajas del día. Admin Central: selector de sede. Filtro «quien registró». Export PDF/CSV + enlace Informe.

## Checklist de paridad (2026-11-13)

| Funcionalidad legacy | Estado modern |
|---------------------|---------------|
| KPIs estado de dinero | Completo |
| Saldos bóveda (ini/ent/sal/fin) | Completo |
| Resumen cuenta / medios | Completo (`boveda-medios-red`) |
| Ingreso / egreso | Completo |
| Transferir a caja (mismo medio) | Completo |
| Transferir a analista (embudo → efectivo) | Completo |
| Transferir a caja chica | Completo (tab visible) |
| Transferir entre bancos / medios | Completo (tabla 13) |
| Bóveda temporal (asignar / transferir / cerrar) | Completo (`UsuarioId` + retorno a temporal) |
| Transferir bóveda inter-oficina | Completo (inmediato; ID bóveda destino; dual medio origen/destino) |
| Pendientes leftover | Solo **anular** (`flagAceptar=2`); no hay aceptar/rechazar |
| Cierre principal + validación | Completo (cuadre Σ medios) |
| Cierre temporal | Completo (validación acotada a temporal) |
| Grillas historial + ticket PDF | Completo (`UsuarioReg` / quien registró) |
| Informe movimientos | Completo |
| Historial Admin Central (otra sede) | Completo (`BovedaConsultaAccess`) |

## Diferencias conocidas

- Transferencia inter-oficina: legacy combo de oficina destino; moderno usa **ID bóveda destino** + medios origen/destino.
- Pendientes: solo anula leftovers (`flag 2`). El USP no acepta (no hay flag 1).
- Entre bancos: MVC hardcodeaba IDs Huanta; moderno lista `ValorTabla` 13 + `usp_ActualizarSaldosBoveda`.
- A caja: mismo medio bóveda→caja. A analista: embudo a efectivo (paridad MVC).
- Con temporal abierta, retorno de cajas va a **temporal** (`BovedaOperativaSql` = `usp_CerrarCajasDiarios`).
- Informe: `Agente` prioriza `UsuarioReg` (quien registró); `AgenteCaja` queda como cajero vinculado.

## Ciclo temporal (cero céntimos)

1. Principal → temporal  
2. Temporal → caja (si ENCARGADO)  
3. Retorno / cierre cajas → temporal  
4. Cerrar temporal → principal  

Deploy: `2026-11-13-usp-cerrar-boveda-temporal-centimos.sql` (+ scripts caja ROUND 2).

## Red / fondeo (2026-11-30)

| Caso | Origen | Destino | Regla |
|------|--------|---------|-------|
| Fondeo Central→sucursal | Billetera o medio Central | Genérico familia o mismo medio | Dual `@TipoPagoOrigenId`/`@TipoPagoDestinoId` |
| Remesa sucursal→Central | Genérico familia o 1:1 | Billetera Central o mismo medio | Igual; saldo solo ledger bóveda (no caja pendiente) |
| Legado | Un `@TipoPagoId` | Mapeo billetera↔familia en USP | Compat API antigua |

Deploy: `2026-11-30-usp-transferir-boveda-dual-medio.sql`, `2026-11-30-usp-rpt-movimiento-boveda-usuario-reg.sql`.

## Pruebas

- `BovedaEndpointTests`, `BovedaMovEndpointTests`, `BovedaTemporalEndpointTests`
- SPA: `menuRouteAccess.test.ts` (bóveda vs caja diario)
- Smoke: KPIs solo en cabecera; historial sin strip duplicado; fondeo con saldo del medio origen; filtro «quien registró»
