# SSD-22 — Proyecciones Diarias, Aislamiento de Bóveda y Go-Live Multisucursal

**Estado:** as-built · 2026-12-10 · aplicado en local y Azure SQL **Standard S1**  
**Código:** `/proyecciones` (`ProyeccionesPage.tsx`), `/mantenimiento/cajas` (`CajaMaestroPage.tsx`), `Credito.Modern.Api/proyecciones/`, `Credito.Modern.Api/credito/bovedaconsultaaccess.cs`  
**SQL:** `2026-12-09-apertura-limpia-dia1-boveda.sql` · `2026-12-09-auditoria-boveda-cajas-oficinas.sql` · `2026-12-09-reasignar-cartera-vigente-por-sede.sql`  
**Doc relacionada:** [SSD-03](SSD-03-caja.md) · [SSD-04](SSD-04-boveda.md) · [SSD-00](SSD-00-cutover.md) · [AZURE-PILOTO-BASIC.md](../AZURE-PILOTO-BASIC.md)

## 1. Propósito y actores

Consolidar las piezas operativas necesarias para la salida real multisucursal (Central Huamanga `1`, Huanta `4`, Pichari `5`): seguimiento diario de proyecciones de cobranza/colocación, tablero gerencial para `ENCARGADO` de sede, aislamiento estricto de bóvedas por oficina, control `Ver toda la red` en maestro de cajas y saneamiento de saldos y cartera vigente para el Día 1.

| Rol | Uso |
|-----|-----|
| `ADMINISTRADOR` en Central | Visión consolidada de red, check `Ver toda la red` en `/mantenimiento/cajas`, auditoría de bóvedas y fondeo inter-oficina |
| `ENCARGADO` de sede | Tablero gerencial filtrado a su `OficinaId`, proyecciones diarias de su sede, operación de bóveda propia sin visibilidad cruzada |
| Gestor / cajero | Operación exclusivamente en su sede asignada (`MAESTRO.UsuarioOficina`) |

## 2. Alcance

**Entra**

- **Proyecciones diarias (`/proyecciones`):** tabla `CREDITO.ProyeccionDiaria`, CRUD y seguimiento diario de metas vs. avance real por oficina y gestor.
- **Tablero gerencial para `ENCARGADO`:** habilitado para encargados de sede con alcance estricto a su `OficinaId`.
- **Aislamiento de bóveda por oficina:** `boveda-red-posicion` y `saldos-caja-diario-boveda` restringidos por `OficinaId` de sesión (solo `ADMINISTRADOR` en Central puede consultar otra sede o la red).
- **Maestro de cajas (`/mantenimiento/cajas`):** por defecto filtra por la oficina de sesión (`sedeId = oficinaSesionId`); check **`Ver toda la red`** visible únicamente para `ADMINISTRADOR` en Central.
- **Apertura limpia Día 1 (`2026-12-09-apertura-limpia-dia1-boveda.sql`):**
  - Preserva todo el histórico de bóvedas cerradas; marca variantes legacy `6, 7, 8` como `OBSOLETO`.
  - Oficinas activas listas: `1 OFICINA PRINCIPAL` (Bóveda `#9739`, efectivo real confirmado `S/ 112,503.00`, diferencia `0.00`, 10 medios activos), `4 HUANTA` (Bóveda `#9740`, `S/ 0.00`, 6 medios activos), `5 PICHARI` (Bóveda `#9741`, `S/ 0.00`, 6 medios activos); `0` cajas abiertas.
- **Reasignación de cartera vigente (`2026-12-09-reasignar-cartera-vigente-por-sede.sql`):**
  - Traslada únicamente créditos vigentes (`Estado IN ('DES','CRE','REP')`) a la sede **activa** (`MAESTRO.Oficina.Estado = 1`) de su gestor (`MAESTRO.UsuarioOficina`).
  - Los créditos cerrados (`PAG`, `ANU`) permanecen en Oficina Principal para preservar la coherencia contable histórica.
  - Devuelve a Central (`1`) cualquier crédito vigente que hubiera quedado en oficinas inactivas (ej. `3 SUCURSAL AYACUCCHO`, `Estado = 0`).

**No entra**

- Reasignación de cierres históricos de bóvedas o cajas pasadas.
- División física de bases de datos por sucursal (se mantiene una sola BD `CREDITO` con `OficinaId`).

## 3. Paridad MVC

Capacidades nuevas de gobierno multisucursal y go-live que no existían en el MVC legado.

## 4. Contrato de datos

| Objeto / Script SQL | Uso |
|---------------------|-----|
| `CREDITO.ProyeccionDiaria` | Metas y seguimiento diario por oficina/gestor |
| `2026-12-09-apertura-limpia-dia1-boveda.sql` | Limpieza y cuadre exacto Día 1 de bóvedas y medios de pago por oficina |
| `2026-12-09-auditoria-boveda-cajas-oficinas.sql` | Auditoría de integridad de bóvedas, cajas y oficinas (`MovimientoBovedaId`) |
| `2026-12-09-reasignar-cartera-vigente-por-sede.sql` | Reasignación idempotente de cartera vigente (`DES`/`CRE`/`REP`) por sede activa |

## 5. API y SPA

| Pieza | Detalle |
|-------|---------|
| `GET /api/v1/cajas/gestion?sedeId=...` | Acepta `sedeId` opcional (`allowRed: true` solo para admin en Central) |
| `CajaMaestroPage.tsx` | Check `Ver toda la red` condicionado a `esCentral && esAdmin` |
| `ProyeccionesPage.tsx` | Panel diario de metas vs. avance |
| `bovedaconsultaaccess.cs` | Aislamiento estricto por `OficinaId` en `boveda-red-posicion` y `saldos-caja-diario-boveda` |

## 6. Seguridad

- `ENCARGADO` y roles operativos nunca pueden consultar bóvedas ni cajas de otra sede.
- En `/mantenimiento/cajas`, el check `Ver toda la red` se oculta en UI si no es `ADMINISTRADOR` en Central y el backend valida igualmente `SesionOficina.OficinaLectura`.

## 7. Criterios de aceptación

- [x] Bóvedas Día 1 cuadradas a céntimo (`Diferencia = 0.00`): Central `#9739` (`S/ 112,503.00`), Huanta `#9740` (`S/ 0.00`), Pichari `#9741` (`S/ 0.00`).
- [x] Cartera vigente (`DES`/`CRE`/`REP`) distribuida a oficinas activas: Central `1,071`, Huanta `436`, Pichari `120`; oficina inactiva `3` con `0` vigentes y `0` desalineados.
- [x] Check `Ver toda la red` verificado en `CajaMaestroPage.tsx` (`tsc -b && vite build` sin errores).
- [x] Base `CREDITO` importada vía `.bacpac` en Azure SQL **Standard S1 (20 DTU)**.

## 8. Desviaciones

Ver [BITACORA-DESVIACIONES.md](../migration/BITACORA-DESVIACIONES.md).

## 9. Pruebas y evidencia

- Verificación SQL en local (`localhost,14330`) previa a `.bacpac`: 0 créditos vigentes desalineados, 0 cajas abiertas, 3 oficinas activas listas.
- Compilación SPA (`npm run build`) y API (`dotnet build`) en verde.

## 10. Estado de go-live

**Completado y en Azure SQL Standard S1 (2026-12-10).**
