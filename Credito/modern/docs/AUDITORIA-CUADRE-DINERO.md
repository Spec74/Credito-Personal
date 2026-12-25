# Auditoría del cuadre de dinero (cajas, caja chica, bóvedas, fondeo)

**Fecha:** 2026-12-25 · **Alcance:** todo lo que mueve efectivo o medios digitales entre caja diaria, caja chica, bóvedas y oficinas.
**Método:** lectura del código y de los SP + pruebas de carga con sesiones simultáneas + invariantes sobre toda la BD local (`CREDITO`, 26 377 cajas, 2 745 bóvedas).
Todo lo de abajo se midió; lo que no se pudo comprobar está en §5.

## 1. Veredicto

El diseño es correcto en lo central: los importes son `decimal(16,2)` (no hay `float` ni `money` en ninguna columna de importe), los saldos **se recalculan sumando movimientos** (no se acumulan con `+=`), cobros/desembolsos/cierres corren en transacción y la API rechaza más de 2 decimales.

**Pero no era «cero pérdida» bajo concurrencia.** Había dos defectos que creaban dinero en bóveda y otros dos puntos con el mismo patrón. Están corregidos y verificados (§3).

## 2. Defectos encontrados (reproducidos antes de corregir)

| # | Operación | Qué pasaba | Prueba (dos sesiones simultáneas) |
|---|-----------|------------|-----------------------------------|
| 1 | `usp_CerrarCajasDiarios` (cierre de cajas → bóveda) | Dos cierres de la misma oficina (doble clic, dos usuarios) leían `TransBoveda = 0` y ambos trasladaban la caja: **el ingreso a bóveda se duplicaba**. También el sobrante. | **6 de 25** rondas duplicadas (6 182,90 → 12 365,80) y 15 con deadlock |
| 2 | `usp_TransferirBoveda` (fondeo Central ↔ sucursal) | Validaba «saldo suficiente» y después debitaba, sin candado: dos fondeos de 800 sobre 1 000 pasaban ambos; **origen en −600** y destino con 1 600. | **7 de 20** rondas con sobregiro |
| 3 | `usp_EntradaSalidaCajaDiario` (ingreso/egreso de caja) | Sin candado: dos movimientos recalculaban el saldo con datos viejos (el último pisaba al otro) y la validación de saldo de la API era previa y sin candado. | Defecto de diseño (mismo patrón); verificado el arreglo |
| 4 | `usp_RegistrarTransferenciaBancos`, egreso/ingreso de bóveda, transferencia a caja chica, entrada/salida de caja chica | Validación de saldo fuera de la transacción o dentro pero sin candado. | Mismo patrón; arreglo verificado en lo que tiene prueba (§3) |

Menor: el cierre de caja diaria congelaba el `SaldoFinal` leído **antes** de la transacción, sin recalcular desde los movimientos.

## 3. Corrección y verificación

- **SQL:** `deploy/sql/2026-12-25-cuadre-concurrencia-boveda-cajas.sql` (#56 del manifiesto). Candado por oficina (`sp_getapplock`) en el cierre; candado de las bóvedas involucradas, **tomados en orden de id** (evita deadlock A↔B), en el fondeo; candado de la caja y validación de saldo ya bajo candado en ingreso/egreso (`-2` = saldo insuficiente, la API lo mapea a 422); transacción propia si el llamador no abre una. No cambia reglas de negocio. Un segundo cierre ya aplicado es un no-op (no repite ni el sobrante).
- **C#:** `LockBovedaAsync` único para los débitos de bóveda (egreso/ingreso y transferencia a caja chica; el traslado a caja ya lo tenía), candado en caja chica, cierre de caja diaria recalcula `SaldoFinal` bajo candado, y `SaldoInicial` (dotación) y `sobrante` ahora pasan por `MoneyRules` (antes solo «no negativo»: aceptaban 3 decimales).
- **Pruebas:** `python deploy/scripts/test-cuadre-concurrencia.py todos` (requiere `CREDITO_SQL_PASSWORD`; usa una BD de desarrollo o copia, **no producción**; deja la BD como la encontró).

| Escenario | Antes | Después |
|-----------|-------|---------|
| Cierre simultáneo | 6/25 duplicados, 15 deadlocks | **0/25, 0 errores** |
| Dos fondeos de 800 sobre 1 000 | 7/20 sobregiros | **0/20** |
| Dos salidas de 800 sobre 1 000 en caja | (patrón confirmado por lectura) | **15/15: pasa una, la otra −2** |
| 12 movimientos simultáneos (10,01 / 3,33) | — | saldo guardado **540,08** = suma de movimientos, al céntimo |

## 4. Invariantes sobre los datos existentes (BD local)

| Invariante | Resultado |
|------------|-----------|
| Ningún importe en `float`/`money` | Cumple |
| `CajaDiario.Entradas` y `Salidas` = suma de movimientos activos | Desde 2025 (9 337 cajas): cumple en todas **salvo una** (ver abajo). Antes de 2025 hay descuadres históricos del sistema anterior (2019: 47 de 57 cajas; 2020: 728; 2021: 236; 2022: 106; 2023: 50; 2024: 22) |
| `CajaDiario.SaldoFinal` = inicial + entradas − salidas | De las 9 337 cajas desde 2025: **2 226 difieren solo por redondeo (≤ 0,05)**, porque el sistema anterior redondeaba el `SaldoFinal` a décimos (4 357,55 → 4 357,60); la suma neta de esas diferencias es **+S/ 4,71 en dos años**. El cierre moderno redondea a 2 decimales y ahora recalcula desde los movimientos, así que esto no se genera hacia adelante |
| **Anomalía real: caja 29646** (2026-10-13, cerrada) | `Entradas` guardado 3 421,00 vs 2 816,00 de movimientos activos: **S/ 605,00 de más** en su saldo mostrado (1 721,00 en vez de 1 116,00). Se anularon dos movimientos (110 y 604) minutos antes de cerrar. **La bóveda recibió el monto correcto** (389 + 727 = 1 116), así que no hay pérdida de dinero, pero el saldo guardado de esa caja está mal. No pude determinar si fue el cierre o la anulación del sistema anterior; el flujo de anulación moderno (`usp_MovimientoCaja_Del`) sí recalcula la caja al final. Corregirla es `EXEC CREDITO.usp_RecalcularCajaDiario 29646` (idempotente; no lo ejecuté en datos reales) |
| `Boveda` = `SaldoInicial` + entradas − salidas | 2 744 de 2 745 cuadran. La excepción es la bóveda temporal ya cerrada 6764 (difiere exactamente en su `SaldoInicial`: 55 839,10) |
| La bóveda recibe el cierre calculado de los **movimientos**, no del `SaldoFinal` guardado | Sí (`usp_CerrarCajasDiarios`), por eso el redondeo a décimos histórico no entra a la bóveda |

## 5. Lo que NO se comprobó (decirlo claro)

1. **No se probó el cuadre global de la red** (que la suma de todas las oficinas se conserve): no hay una prueba que lo demuestre; solo cada operación por separado.
2. **Los SP de cobro** (`usp_PagarCuotas`, `usp_PagarCuotaPagoLibre`, `usp_CompletarImpagos`…) se auditaron solo por su envoltura en C# (transacción + candado por crédito), **no su SQL interno**.
3. **Redondeo a 0,10 (ya decidido antes, no es pregunta abierta):** en el trabajo previo con Cursor se decidió que el dinero va a 2 decimales y se quitó el `ROUND(Importe, 1)` de `usp_CerrarCajasDiarios` («fabrica céntimos»). Lo que se ve en los datos (2 226 cajas con diferencia ≤ 0,05 desde 2025) es el redondeo del sistema anterior, ya no se genera. Solo quedaría reabrirlo si el negocio exige cobrar efectivo físico en múltiplos de 0,10.
4. **Salida de caja por medio:** la validación compara contra el saldo **total** de la caja (efectivo + digital), no contra el medio. No lo verifiqué más allá de leer el código.
5. **Caja diaria ↔ bóveda, asignación de cajas, rendición de caja chica:** ya tenían candado; no los sometí a carga.
6. Pruebas solo en la BD local de desarrollo (datos hasta 2026-12-08), no con volumen real ni en Azure.

## 6. Qué hacer

1. Aplicar el #56 en la copia de Azure (junto con el resto del manifiesto) y correr `test-cuadre-concurrencia.py todos` contra esa copia.
2. Recalcular la caja 29646 (`EXEC CREDITO.usp_RecalcularCajaDiario 29646`) si quieres corregir su saldo mostrado.
3. Si se quiere la prueba del punto 1, crear un informe de conservación por oficina (entradas − salidas de bóveda + caja) y compararlo con el saldo real al cierre mensual.
