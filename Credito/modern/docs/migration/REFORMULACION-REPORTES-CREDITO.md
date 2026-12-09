# Reformulación — Reportes / Crédito

**Fecha:** 2026-12-02 · Hub `/reportes/credito` · SSD-07  
**Objetivo:** filtros correctos multisucursal, sin duplicidad, datos de valor, gráficos estándar y pack gerencial de sede.

## Principios

1. **Una sede, un alcance.** Central elige sede una sola vez; gestores/clientes/créditos = solo esa oficina. Sucursal = JWT.
2. **Un filtro, un sitio.** No repetir `OficinaSelect` en cada tarjeta. Bloques comparten gestor/rango en toolbar.
3. **Un reporte, una pregunta.** Si dos pantallas responden lo mismo, se fusionan o se retira la ruidosa.
4. **Precisión verificable.** Misma `usp_Rpt*` / API; columnas y KPIs que gerencia use para decidir.
5. **Gráfico donde aporta.** Mix de cartera, buckets de mora, cobrado vs meta, ranking sedes — no adorno.
6. **Gerencial de sede ≠ cierre empresa.** ENCARGADO / `REPORTE` ven control de oficina; `ADMINISTRADOR` red ve cierre/morosos empresa.

## Roles

| Rol | Alcance reportes crédito |
|-----|--------------------------|
| `ADMINISTRADOR` / `ADMIN` (Central) | Toda la red; elige sede; pack gerencial red + sede |
| `ENCARGADO` / `REPORTE` (sede) | Solo su oficina; pack **gerencial sede** |
| `REPORTEPARCIAL` / `APROBADOR*` | Índice crédito operativo (sin admin caja/regulatorio salvo menú) |
| Gestor | Cobro diario / mora de su cartera |

> No existe el literal «REPORTE GERENCIAL» en `MAESTRO.Rol`. Se interpreta como **ENCARGADO o REPORTE** con menú de informes de sede. El rol `REPORTE` se incluye en el gate del hub (antes faltaba).

## Catálogo reformulado

### A. Operativos (sede / gestor) — mantener, limpiar

| Nombre | Ruta | Decisión | Valor |
|--------|------|----------|-------|
| Morosidad por días de atraso | `/informes/credito-morosidad` | **Mantener** | Buckets PAR; gráfico barras por tramo |
| Créditos aprobados | `/informes/credito-aprobacion` | **Mantener** | Pipeline del día/periodo |
| Cartera del gestor (ruta) | `/informes/cobro-diario` | **Mantener** | Ruta diaria; un solo entry |
| Solo atraso (mismo SP) | `cobro-diario?soloMora=1` | **Mantener como toggle**, no tarjeta gemela | |
| Créditos observados | `/informes/creditos-observados` | **Mantener** | Excepciones origen |
| Clientes bloqueados | `/informes/clientes-bloqueados` | **Mantener** | Control operativo |
| Tope de crédito | `/informes/clientes-tope-credito` | **Mantener** | Riesgo cliente |
| Reporte créditos (por estado) | `/informes/reporte-creditos` | **Mantener** | Listado estado; rango propio |
| Intereses y mora cobrados | `/informes/credito-rentabilidad` | **Mantener** | Cobrado financiero; rango **independiente** |
| Clientes nuevos | `/informes/clientes-nuevos-mes` | **Mantener** | Crecimiento |
| Clientes inactivos | `/informes/clientes-inactivos` | **Mantener** | Reactivación |
| Informe caja diario | `/informes/caja-diario` | **Mantener** | Cuadre diario |

### B. Admin sede / auditoría — mantener

| Nombre | Decisión |
|--------|----------|
| Condonados | Mantener (admin) |
| Cartera desembolsada (activos) | Mantener; hint claro vs «reporte créditos» |
| Primer pago en periodo (cierres) | Mantener |
| Pagados tras vencimiento | Mantener |
| Movimientos anulados | Mantener |
| Saldo cartera caja diario | Mantener (evolución mensual sede) |
| Central de riesgos | Mantener (regulatorio) |

### C. Fusionar / retirar ruido

| Ítem | Acción |
|------|--------|
| `/informes/morosidad-gestor` | Ya redirige a cobro-diario; **no mostrar** como producto aparte en hubs |
| Duplicado «saldo cartera» vs «saldo cartera caja diario» en hub informes | Un solo nombre: **Saldo cartera (mensual)** |
| KPIs / columnas duplicadas en PDF morosidad (subfilas contacto) | Aplanar / opcional detalle |
| Textos ruidosos en tarjetas | Un hint corto por reporte; sin copy de prueba |

### D. Agregar — estándar microfinanzas / multisucursal

**Pack gerencial sede** (ENCARGADO / REPORTE; Central al elegir sede):

1. **Resumen sede** — cartera viva, PAR30/60/90, cobrado del mes, desembolsado, #clientes activos (gráficos).
2. **Rendimiento por asesor** — cobrado, meta, % cumplimiento, #en mora, saldo en riesgo.
3. **Origen vs cobranza** — desembolsos vs recuperaciones (serie mensual).
4. **Concentración** — top clientes / productos / distritos por saldo.
5. **Caja vs cartera** — cuadre operativo del día/mes (enlace a caja diario + saldo).

**Pack red (solo Central ADMINISTRADOR):**

6. **Comparativo sedes** — mismos KPIs lado a lado + ranking.
7. Cierre gerencial / morosos empresa (ya existen; fuera del hub genérico).

## Fases de implementación

| Fase | Entrega |
|------|---------|
| **P0** | `reporte-gestores?oficinaId=` + `GestorSelect` acotado; una sola sede en hub; rangos créditos ≠ rentabilidad; rol `REPORTE` en gate |
| **P1** | Limpiar columnas/KPIs por pantalla; gráficos en morosidad + resumen; consolidar entry mora |
| **P2** | Pack gerencial sede (APIs + pantallas + menú RolMenu ENCARGADO/REPORTE) |
| **P3** | Comparativo sedes Central; docs SSD-07 / manual |

## Criterios de aceptación (P0)

- [ ] Central elige sede Pichari → combo gestor solo usuarios de Pichari; exports con esa `oficinaId`.
- [ ] Cambiar sede limpia gestor seleccionado.
- [ ] Hub sin `OficinaSelect` repetido por tarjeta.
- [ ] Cambiar fechas de «Reporte créditos» no mueve «Intereses y mora».
- [ ] Usuario con rol `REPORTE` entra al hub si el menú lo concede.

## Extensión operativa (2026-12-08)

El mismo contrato P0 aplica fuera del hub: **Tareas**, **Control cobranza diaria** y **Morosos empresa** usan `GestorSelect` / `useGestoresSedeCatalogo` (misma `queryKey` + `reporte-gestores`). No se admite combo armado solo desde filas del listado.
