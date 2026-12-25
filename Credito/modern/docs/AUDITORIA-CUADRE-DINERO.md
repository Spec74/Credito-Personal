# Auditoría del cuadre de dinero (cajas, caja chica, bóvedas, fondeo)

**Fecha:** 2026-12-25 · **Alcance:** todo lo que mueve efectivo o medios digitales entre caja diaria, caja chica, bóvedas y oficinas.
**Método:** lectura del código y de los SP + pruebas de carga con sesiones simultáneas + invariantes sobre toda la BD local (`CREDITO`, 26 377 cajas, 2 745 bóvedas).
Todo lo de abajo se midió; lo que no se pudo comprobar está en §5.

## 1. Veredicto

El diseño es correcto en lo central: los importes son `decimal(16,2)` (no hay `float` ni `money` en ninguna columna de importe), los saldos **se recalculan sumando movimientos** (no se acumulan con `+=`), cobros/desembolsos/cierres corren en transacción y la API rechaza más de 2 decimales.

**Pero no era «cero pérdida» bajo concurrencia.** Había dos defectos que creaban dinero en bóveda (cierre duplicado, fondeo sobregirado), otros con el mismo patrón y tres rutas por las que un cobro quedaba fuera de la bóveda o sin aplicarse a la cartera (§2). Están corregidos y verificados (§3); lo que depende del negocio está en §5-6.

## 2. Defectos encontrados (reproducidos antes de corregir)

| # | Operación | Qué pasaba | Prueba (dos sesiones simultáneas) |
|---|-----------|------------|-----------------------------------|
| 1 | `usp_CerrarCajasDiarios` (cierre de cajas → bóveda) | Dos cierres de la misma oficina (doble clic, dos usuarios) leían `TransBoveda = 0` y ambos trasladaban la caja: **el ingreso a bóveda se duplicaba**. También el sobrante. | **6 de 25** rondas duplicadas (6 182,90 → 12 365,80) y 15 con deadlock |
| 2 | `usp_TransferirBoveda` (fondeo Central ↔ sucursal) | Validaba «saldo suficiente» y después debitaba, sin candado: dos fondeos de 800 sobre 1 000 pasaban ambos; **origen en −600** y destino con 1 600. | **7 de 20** rondas con sobregiro |
| 3 | `usp_EntradaSalidaCajaDiario` (ingreso/egreso de caja) | Sin candado: dos movimientos recalculaban el saldo con datos viejos (el último pisaba al otro) y la validación de saldo de la API era previa y sin candado. | Defecto de diseño (mismo patrón); verificado el arreglo |
| 4 | `usp_RegistrarTransferenciaBancos`, egreso/ingreso de bóveda, transferencia a caja chica, entrada/salida de caja chica | Validación de saldo fuera de la transacción o dentro pero sin candado. | Mismo patrón; arreglo verificado en lo que tiene prueba (§3) |
| 5 | `usp_PagarCuotaPagoLibre` (cobro libre) | Aceptaba un importe **mayor al saldo pendiente**: la caja recibía todo y ninguna cuota absorbía el exceso (caja y cartera descuadradas). También aceptaba cobrar en una caja **ya cerrada**: ese dinero nunca llegaba a la bóveda. | Datos 2026: **15 créditos / S/ 418,34** cobrados sin aplicar; **S/ 5,20** (14-nov) en caja cerrada |
| 6 | Condonación (solicitud, cierre de caja y aprobación) | La regla del negocio —heredada del sistema anterior y presente en el moderno— es: el cobro de la condonación se asienta en **la caja donde se solicitó** y **esa caja no puede cerrarse con condonaciones pendientes**. Esa regla se comprobaba al validar, no al cerrar ni al registrar la solicitud: el sistema anterior validaba y cerraba en dos llamadas separadas, y el moderno validaba y cerraba sin candado. | **S/ 250,00** (caja 30273): solicitud 25-nov 16:55, caja cerrada 19:26, aprobada 26-nov; el dinero entró a una caja ya cerrada y no llegó a la bóveda |
| 7 | Desembolso | Leía «caja cerrada» y recalculaba el saldo sin candado de la caja. | Mismo patrón que 3 |
| 8 | Salidas de caja: egreso, ingreso/egreso y desembolso | Validaban contra el saldo **total** (efectivo + digital). Las demás rutas del sistema moderno (asignar caja, traslado caja→caja/bóveda, conteo de billetes) ya validaban **por medio**. | 13 de 4 595 cajas con efectivo negativo en 2026 (peor −S/ 333,60) |

Menor: el cierre de caja diaria congelaba el `SaldoFinal` leído **antes** de la transacción, sin recalcular desde los movimientos.

## 3. Corrección y verificación

- **SQL:** `deploy/sql/2026-12-25-cuadre-concurrencia-boveda-cajas.sql` (#56 del manifiesto). Candado por oficina (`sp_getapplock`) en el cierre; candado de las bóvedas involucradas, **tomados en orden de id** (evita deadlock A↔B), en el fondeo; candado de la caja y validación de saldo ya bajo candado en ingreso/egreso (`-2` = saldo insuficiente, la API lo mapea a 422); transacción propia si el llamador no abre una. No cambia reglas de negocio. Un segundo cierre ya aplicado es un no-op (no repite ni el sobrante).
- **C#:** `LockBovedaAsync` único para los débitos de bóveda (egreso/ingreso y transferencia a caja chica; el traslado a caja ya lo tenía), candado en caja chica, cierre de caja diaria recalcula `SaldoFinal` bajo candado, y `SaldoInicial` (dotación) y `sobrante` ahora pasan por `MoneyRules` (antes solo «no negativo»: aceptaban 3 decimales).
- **#57** `deploy/sql/2026-12-25-cobro-libre-no-excede-saldo.sql`: `usp_PagarCuotaPagoLibre` no registra nada si el importe supera la deuda (`SUM(PagoCuota)` de `usp_CuotasPendientes`: cuota + mora − descuento + cargo − pago libre previo) o si la caja está cerrada (con candado, así también se serializa contra el cierre). Probado en transacción revertida: importe = deuda + 0,01 → 0 movimientos; importe = deuda → crédito `PAG`, caja +216,00; caja cerrada → 0 movimientos. **Cambio de comportamiento:** la API responde 422 con mensaje claro; en cobro mixto y planilla, un importe inválido aborta todo el lote (ya era su regla ante un resultado nulo).
- **C# (sin script nuevo):** `CajaSaldoMedio` (una sola definición del disponible por medio; la usan traslado, egreso y desembolso, y el pre-chequeo de pantalla). Desembolso y egreso validan contra el efectivo/medio bajo el candado de la caja; la API responde 409 «Saldo insuficiente en el medio de pago elegido». Equivalencia con la regla ya vigente del traslado comprobada: 5 712 comparaciones, 0 diferencias. Probado con la BD real (egreso 300 con 100 en efectivo y 500 en Yape → rechazado; desembolso con 20 → rechazado con mensaje y sin cambios; con 200 → desembolsa y el saldo queda en 50,00). **Condonación (la regla ya existía; faltaba hacerla atómica):** el cierre vuelve a comprobar «condonaciones pendientes» dentro de su transacción, con el candado de la caja, y la solicitud comprueba «caja abierta» y se registra bajo ese mismo candado. Así, o se registra la solicitud y el cierre se rechaza, o la caja ya cerró y la solicitud se rechaza. No se cambió el flujo de aprobación ni se eligió otra caja: se probó que esa salida habría contradicho la regla del negocio. Probado contra la BD: solicitud normal OK; cierre con pendiente → rechazado y caja abierta; solicitud contra caja cerrada → rechazada sin insertar nada. La API ahora devuelve el motivo real del cierre rechazado (antes decía «configuración incompleta»).
- **Verificación repetible:** `deploy/scripts/verificar-cuadre.sql` (solo lectura, 6 invariantes, cada uno con su resultado esperado) para correr también en Azure.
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
| Cierre: lo devuelto a la bóveda (TRE) = saldo real de la caja (2026) | De 4 710 cajas cerradas, **3 634 exactas; 1 076 difieren, 1 074 por ≤ 0,05 (neto +S/ 9,40)** y 1 017 de ellas coinciden con el `SaldoFinal` redondeado a décimos: el cierre anterior a `2026-11-11` (ROUND a 1 decimal) **sí llevó ese redondeo a la bóveda**. Persisten casos en diciembre porque esta copia de la BD no tenía aplicada esa corrección. Las 2 restantes: caja 28801 (−0,06) y caja 30273 (−250,00, ver defecto 6) |
| Caja ↔ cartera por crédito (2026, 16 001 créditos con cobros) | **14 824 exactos; 1 162 difieren exactamente por la mora** (la caja cobra cuota + mora y la cartera guarda la mora aparte: correcto); **15 con S/ 418,34 cobrados de más** sin cuota donde aplicarse (defecto 5, ya prevenido) |
| Efectivo por caja | 13 de 4 595 cajas con efectivo negativo en 2026 (peor −S/ 333,60), por desembolsos/traslados en efectivo cubiertos con cobros digitales del día. Desde esta versión egreso y desembolso validan por medio, como ya hacían asignar caja y traslados |

## 5. Lo que NO se comprobó (decirlo claro)

1. **Conservación global entre oficinas:** se comprobó por tramos (caja↔movimientos, caja↔bóveda al cierre, caja↔cartera, bóveda↔movimientos), no con un único balance de toda la red. Los tramos cubren las rutas de dinero, pero no hay una prueba que sume oficina por oficina.
2. **SQL interno de los SP de cobro:** revisé `usp_PagarCuotas` y `usp_PagarCuotaPagoLibre` completos y `usp_PagarCuentaxCobrar` / `usp_MovimientoCaja_Del` en lo que mueve caja. `usp_PagarCuotas` (cobro por lista de cuotas) registra el importe recibido completo aunque exceda lo aplicado en su modo de importe libre; **no lo toqué** porque el flujo moderno usa `usp_PagarCuotaPagoLibre`.
3. **Redondeo a 0,10 (ya decidido antes, no es pregunta abierta):** en el trabajo previo con Cursor se decidió que el dinero va a 2 decimales y se quitó el `ROUND(Importe, 1)` de `usp_CerrarCajasDiarios` («fabrica céntimos»). Lo que se ve en los datos (2 226 cajas con diferencia ≤ 0,05 desde 2025) es el redondeo del sistema anterior, ya no se genera. Solo quedaría reabrirlo si el negocio exige cobrar efectivo físico en múltiplos de 0,10.
4. **Salida de caja por medio:** resuelto (defecto 8). Lo histórico (13 cajas) queda como está.
5. **Caja diaria ↔ bóveda, asignación de cajas, rendición de caja chica:** ya tenían candado; no los sometí a carga.
6. **Caja 29646** (S/ 605,00 de saldo mostrado inflado; la bóveda recibió lo correcto): sigue sin corregir en datos. `EXEC CREDITO.usp_RecalcularCajaDiario 29646` es idempotente; elegí no tocar datos reales.
7. Pruebas solo en la BD local de desarrollo (datos hasta 2026-12-08), no con volumen real ni en Azure.

## 6. Qué hacer

1. Aplicar **#56 y #57** en la copia de Azure; después `python deploy/scripts/test-cuadre-concurrencia.py todos` y `sqlcmd -I -i deploy/scripts/verificar-cuadre.sql` (los bloques 3 y 5 deben quedar en 0 filas hacia adelante).
2. Nada pendiente de decisión de negocio: la condonación sigue la regla vigente (caja de la solicitud, sin cierre con pendientes).
3. Si se quiere corregir lo histórico: recalcular la caja 29646 y decidir cómo regularizar los S/ 250,00 y S/ 5,20 asentados tras el cierre.
