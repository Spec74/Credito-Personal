# SSD-06 — Crédito prendario y WhatsApp

**Estado:** as-built · 2026-11-29 (alcance analista + menú) · 2026-10-26 (ficha / remate / cobros 005) · originación 2026-10-16 · ver [SSD-12](SSD-12-validacion.md)  
**Código:** `/credito/prendario`, `/nuevo`, `/gestionar/:personaId` · `/credito/simulador` (producto prendario) · `/api/v1/prendario/*`  
**Fuente legacy:** `PrendarioController`, `PrendaBL`, `CrearSolicitudCreditoPrendario` (rama Prendario-Eber)  
**Doc de ingeniería:** [PARIDAD-PRENDARIO.md](../migration/PARIDAD-PRENDARIO.md) · [PLAN-MULTISUCURSAL-PRENDARIO.md](../migration/PLAN-MULTISUCURSAL-PRENDARIO.md)

## 1. Propósito y actores

Cartera prendaria: listado, alta de solicitud, bienes en custodia, contrato/acta y aviso a 3 días.

| Rol | Uso |
|-----|-----|
| Analista | Menú `Prendario` → **Cartera** / **Nuevo**; ve **solo su** cartera (`UsuarioRegId`) en la sede del JWT |
| Administrador | API `CreditoRolPrendario`; ve **toda** la cartera prendaria de **su** oficina |
| Gestor | El hub crédito **no** abre prendario |

## 2. Alcance

**Entra**

- Listado + resumen (tarjetas DES), nueva solicitud, gestión de prendas
- Contrato y acta PDF (QuestPDF + cláusulas embebidas)
- Chat `wa.me` puntual y plantilla Cloud API a 3 días
- Ficha de bien (observaciones + foto), renovar / abonar / liberar con caja, remate → stock

**No entra**

- Crédito personal (producto ≠ prendario) → SSD-02
- Desembolso en caja → SSD-03
- Ficha de persona (se reutiliza SSD-05)

## 3. Paridad MVC

| Legacy | SPA | Observación |
|--------|-----|-------------|
| `Prendario` (menú **Cartera**) | `/credito/prendario` | Exact menu; etiqueta ya no es `PRENDARIO - Listado` |
| `Prendario/Create` (menú **Nuevo**) | `/credito/prendario/nuevo` | Exact; no redirige a Mantener vacío: busca o `/clientes/nuevo` |
| `Prendario/Gestionar` | `/credito/prendario/gestionar/:personaId` | Listado habilita gestionar |
| Contrato / acta RDLC | `contrato-pdf`, `acta-entrega-pdf` | 409 si no hay bienes |
| WhatsApp IIS / clave de prueba | Hosted service 08:00 Lima + `POST avisos-vencimiento/enviar` | Token user-secrets |

Identificación: `EsPrendario = 1` **o** `ProductoId = 2`. Alta fija: ver tablas en PARIDAD-PRENDARIO (monto 500, cuotas 1, interés 8, etc.).

## 4. Contrato de datos

| Procedimiento / tabla | Uso |
|-----------------------|-----|
| `CREDITO.Credito` (`EsPrendario`, `ProductoId = 2`) | Cartera (listado: `EsPrendario = 1` **o** `ProductoId = 2`) |
| `CREDITO.Prenda` | Bienes (primera carga). `Estado` default `EN CUSTODIA`. |
| `CREDITO.usp_DevolverPrenda` | `EN CUSTODIA` → `DEVUELTO` (`FechaMod`, `UsuarioModId`). Bloquea crédito `DES`. |
| `CREDITO.usp_ProrrogarCredito` | Suma días al vencimiento (solo `DES`). No es renovación. |
| `CREDITO.usp_PrendarioActualizarFicha` | Observaciones (“cómo llegó”) sin tocar tasación. Foto: `FotoPath` + storage. |
| `CREDITO.usp_PrendarioRenovar` | Cobra `SUM(PlanPago.Interes)` PEN + prórroga. No inventa %. |
| `CREDITO.usp_PagarCuotaPagoLibre` | Abono a capital (mismo USP de caja). |
| `CREDITO.usp_PrendarioLiberar` | `usp_PagarCuotasCancelacion` + prendas `DEVUELTO`. |
| `CREDITO.usp_RematarPrenda` | Bien → artículo + lista precio + serie `EN_ALMACEN`. `FechaRemateEjecutado`. |
| LTV observado | `MontoCredito / MontoTasacion` en listado/canvas. Tope vigente 100%. |
| `GET .../creditos?categoria=` | Filtro servidor del CASE 0–5 (SinBienes…Vigente). Cola remate = `Rematado`. |
| Alta solicitud / generar | Mismos valores que `CrearSolicitudCreditoPrendario` / `CrearCredito` |
| Aviso 3 días (Cloud API / listado) | Sin columna en `Credito`; idempotencia no persistida en BD |
| Plantilla Meta `aviso_vencimiento_prendario` (es) | Cloud API v25.0 |

El C# no inventa tasación: suma solo prendas insertadas (el MVC sumaba también filas vacías).

## 5. API y SPA

Política `CreditoRolPrendario` (ANALISTA o administrador).

| Método y ruta | Pantalla |
|---------------|----------|
| `GET /api/v1/prendario/resumen`, `GET .../creditos` (`buscar`, `categoria`) | Listado + cola remate |
| `POST /api/v1/prendario/crear-solicitud` | Nuevo |
| `GET /api/v1/credito/prendas`, `POST /api/v1/credito/guardar-prendas` | Gestión |
| `GET .../contrato-pdf`, `GET .../acta-entrega-pdf` | Gestión |
| `POST .../devolver-prenda`, `GET .../devolucion-pdf` | Un bien → `DEVUELTO` solo si el crédito **no** está `DES`; comprobante PDF |
| `GET .../cobro-preview` | Importes de `PlanPago` (no inventa %) |
| `POST .../actualizar-ficha`, `POST/GET .../prenda-foto` | Cómo llegó + foto (`storage/{creditoId}/`) |
| `POST .../renovar`, `POST .../abonar` | Cobros con caja diario abierta |
| `POST .../liberar` | Cancelación total + **todas** las prendas `EN CUSTODIA` → `DEVUELTO` (garantía indivisible) |
| `POST .../rematar` | Remata **todos** los bienes `EN CUSTODIA` → `PRM{id}` + stock + `BienesRematados`. SPA: un botón Rematar a nivel crédito; **Vender ahora** → `/ventas/venta-rapida?codigo=` |
| `GET .../avisos-vencimiento`, `GET .../estado` | Listado / estado canal |
| `POST .../avisos-vencimiento/enviar` | Envío Cloud API (sin marca en BD) |
| `POST .../marcar` | Solo valida que el crédito exista; **no** escribe columna de notificación |

Chat WhatsApp de gestión no pasa por Cloud API (`prendarioWhatsapp.ts` → `wa.me`).

## 6. Seguridad

- `EXACT_MENU_ROUTES`: `/credito/prendario`, `/credito/prendario/nuevo`. Hub `/credito` no alcanza.
- Listado/resumen/avisos: **oficina JWT** (`ValidateJwtOficina`) + **analista** (`UsuarioRegId`); admin = toda la sede. El MVC no filtraba oficina ni analista.
- Sucursales independientes: no hay cruce de `OficinaId` aunque el usuario sea admin de Central.
- Token Meta nunca en Git ni en `GET .../estado`.

## 7. Criterios de aceptación

> **Documentación:** criterios redactados al 100%. Las casillas registran **evidencia de ejecución** (Development / preprod), no huecos de spec.

- [ ] ANALISTA con menú Cartera entra a `/credito/prendario`; sin menú, 403 de ruta.
- [ ] ANALISTA solo ve créditos con su `UsuarioRegId`; ADMIN ve toda la sede (mismo JWT oficina).
- [ ] Hub crédito no abre prendario ni gestionar.
- [ ] Nuevo no crea segunda solicitud CRE abierta (bitácora alta repetida).
- [ ] Guardar prendas reemplaza el detalle; `MontoTasacion` = suma insertada.
- [ ] Contrato/acta 409 sin bienes; con bienes anexan cláusulas.
- [ ] Aviso 3 días: DES, vencen en N días, oficina sesión (sin `FechaNotifWhatsapp3d` en BD).
- [ ] Número de prueba Meta solo entrega a testers de la consola.
- [ ] Originación: cliente + bienes + campos de crédito en un flujo continuo (plan P-02…P-03).
- [ ] Tras solicitar, la misma ventana ofrece PDF simulación, acta y contrato (listado solo reimpresión).

## 8. Desviaciones

Relato en [BITACORA-DESVIACIONES.md](../migration/BITACORA-DESVIACIONES.md):

- 2026-09-09 — script menú ANALISTA; `Prenda` vs `CreditoPrenda`; `MontoTasacion`; oficina JWT; categoría en SQL; alta repetida; CTE listado; WhatsApp hosted; `usp_Credito_Ins` + índice; contrato QuestPDF
- 2026-09-09 — prendario restringido al rol ANALISTA en la SPA
- 2026-10-06 — retirada `FechaNotifWhatsapp3d` (aviso wa.me / Cloud sin idempotencia en `Credito`)
- **2026-10-16 — Originación unificada (gerencia):** menos pasos; bienes + crédito juntos; PDFs en la misma ventana. Ver [PLAN-MULTISUCURSAL-PRENDARIO.md](../migration/PLAN-MULTISUCURSAL-PRENDARIO.md). Sin cambio de tablas.
- **2026-10-26 — Ciclo empeño (005):** ficha, remate ejecutado, renovar/abonar/liberar. Ver [BITACORA](../migration/BITACORA-DESVIACIONES.md). Script `deploy/sql/2026-10-26-prendario-ficha-remate-cobros.sql`.
- **2026-11-29 — Alcance analista + menú:** `UsuarioRegId` en listado; etiquetas Prendario/Cartera/Nuevo (`2026-11-29-prendario-menu-nombres.sql`).

## 9. Pruebas y evidencia

- API: `prendarioendpointtests`, `prendariodocumentotests`, `whatsappvencimientoprendariotests`, `whatsappwebhooktests`
- SPA: `menuRouteAccess.test.ts` (hub crédito vs prendario; listado vs nuevo), `prendarioWhatsapp.test.ts`, `resolvespapathfrommenuitem.test.ts`
- Smoke: analista abre listado; gestor no; enviar plantilla a un tester Meta

## 10. Go-live

Listo en Development (token de prueba en user-secrets). Producción: WABA y token propios (`WhatsApp__*`), no el número +1 555 de Meta.

## 11. Webhook Cloud API (Meta)

Endpoint anónimo en Modern API (sin JWT):

| Método | Ruta | Uso |
|--------|------|-----|
| `GET` | `/api/v1/integraciones/whatsapp/webhook` | Challenge Meta (`hub.verify_token` ↔ `WhatsApp__VerifyToken`) |
| `POST` | `/api/v1/integraciones/whatsapp/webhook` | Status / inbound; firma `X-Hub-Signature-256` si hay `WhatsApp__AppSecret` |

**Callback URL (prod Azure):**  
`https://crediconfiable-api-g3h7fja3dydsbbb7.centralus-01.azurewebsites.net/api/v1/integraciones/whatsapp/webhook`

En App Dashboard → Configurar webhooks: pegar URL + Verify Token; suscribir campo `messages`.  
Env vars host: `WhatsApp__VerifyToken`, `WhatsApp__AppSecret`, además de Token / PhoneNumberId / Enabled.
