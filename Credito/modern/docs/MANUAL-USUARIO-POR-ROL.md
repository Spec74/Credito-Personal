# Manual de usuario por rol — Credix / CrediConfiable

**Alcance:** operación diaria en la SPA moderna (multisucursal).  
**Fecha:** 2026-11-28  
**Complementa:** `E2E-ROLE-MODULE-MATRIX.md` (pruebas ACL) y `GUIA-PRUEBAS-GO-LIVE.md` (go-live técnico).

---

## 1. Cómo leer este manual

En la práctica casi nadie tiene **un solo** rol. El sistema combina **capacidad** (`MAESTRO.Rol`) con **alcance** (oficina de sesión / `IndPrincipal`).

| Perfil de trabajo | Roles típicos en BD | Para quién |
|-------------------|---------------------|------------|
| **Gestor / Analista** | `ANALISTA` (+ a veces `CAJA`) | Originación, clientes, consulta, prendario, tareas de su sede |
| **Cajero** | `CAJA` (+ a veces `ANALISTA`) | Caja diario, cobros, tickets. La caja física «CAJA CENTRAL» es del maestro, no un rol |
| **Aprobador** | `APROBADOR` (legacy `APROBADOR 1` / `2` migrados) | Aprueba / rechaza en un paso (PEN→APR); mismo poder que ENCARGADO en su sede |
| **Encargado de sede** | `ENCARGADO` (plantilla menús de sede) | Todos los módulos operativos de **su** oficina: usuarios, cajas, medios, bóveda, crédito, cobros, informes de sede. **No** edita Roles globales ni alta sucursales; **no** asigna `ADMINISTRADOR` |
| **Administrador de red** | `ADMINISTRADOR` en Central (`IndPrincipal`) | Control de la red (Central + sucursales): dashboard, cierre gerencial, morosidad, reportes y soporte R/W. En Central puede ir junto a `ENCARGADO` si también opera bóveda |
| **Solo lectura / reportes** | `LECTURA`, `REPORTE`, `REPORTEPARCIAL`, `LECTURA_SALDO` | Consultar e imprimir, sin mutar |

**No confundir / sin duplicidad:** códigos estables; etiquetas en UI. `CAJA` = único rol cajero (`CAJA CENTRAL`/`CAJERO` legacy → consolidar). Caja física «CAJA CENTRAL …» = maestro. `LECTURA` ≠ `LECTURA_SALDO` ≠ `SALDOS CAJA`. Sin `ADMIN_RED`/`ADMIN_SEDE`. Preferir `APROBADOR` (no 1/2).

Si al entrar ve **«Sin permiso»**, el menú de su usuario no incluye esa ruta: pida al administrador que revise **Admin → Roles / Usuarios**, no es un error de la pantalla.

**Regla de dinero (todos los roles):** montos y mora se muestran y cobran por **suma de cuotas** (céntimo a céntimo). No hay “mora consolidada” aparte.

---

## 2. Arranque común (todos)

1. Abrir la URL de la SPA (Vercel / intranet).
2. Iniciar sesión con usuario y clave de la **oficina correcta** (logo CrediX arriba del formulario; puede alternar claro/oscuro).
3. En **Inicio** aparecen atajos según su rol (“Hoy”).
4. El menú lateral es el catálogo autorizado para ese usuario.
5. Comunicados y agenda están disponibles con sesión activa.

**Buenas prácticas multisucursal**

- Trabaje siempre en la oficina del token (la que eligió / le asignaron).
- No comparta sesión entre cajeros.
- Al terminar el turno: cerrar caja si corresponde y cerrar sesión.

---

## 3. Gestor / Analista

### Qué hace

Originación de créditos personales y prendarios, atención de cliente, seguimiento y consulta.

### Pantallas habituales

| Pantalla | Ruta | Para qué |
|----------|------|----------|
| Clientes | `/clientes` | Alta / búsqueda / ficha |
| Nueva solicitud | `/credito/nuevo` | Crédito personal |
| Simulador | `/credito/simulador` | Armar plan antes de solicitar |
| Consulta crédito | `/credito/consulta` | Plan, movimientos, mora, PDF |
| Prendario → Cartera / Nuevo | `/credito/prendario`, `/credito/prendario/nuevo` | Solo **su** cartera en la sede del login; admin ve toda la sede. Bienes, contrato, desembolso |
| Tareas | `/credito/tareas` | Seguimiento de la **sede** del login (`Credito.OficinaId`). Elevado (admin / encargado / aprobador) ve todas las de la sede; gestor solo las de sus créditos. Alta solo elevado. Admin de red puede `verRed` |

### Flujo típico — crédito personal

1. **Clientes** → buscar o registrar persona (DNI).
2. **Simulador** o **Nueva solicitud** → monto, producto, cuotas, TEM dentro de min/máx.
3. Enviar solicitud → estado **PEN**.
4. Esperar **Aprobador**.
5. Tras **APR**, si también opera caja: desembolso en **Caja diario** (o coordinar con cajero).
6. **Consulta** → imprimir plan / estado / notificación de vencimiento si aplica.

### Flujo típico — prendario

1. **Prendario → Nuevo** → cliente + tasación de bienes (queda en **su** cartera).
2. Completar bienes (descripción y valor). El monto del crédito **no puede superar** la tasación.
3. Solicitar → aprobar → desembolsar según permisos de caja.
4. **Cartera** muestra solo sus créditos de la sede; otro analista de la misma oficina no los ve.
5. Imprimir contrato / acta según botones de la ficha.

### Mora (consulta)

- Abrir crédito → **Mora**.
- **Mora en cuotas** = lo que se cobra (suma de la grilla).
- **Postergada** = solo si el producto aplica mora postergada y hay saldo registrado.
- **Mora total** = cuotas + postergada.
- Cobrar desde **Caja diario** (preparar cobro / seleccionar cuotas), no desde el cuadro informativo.

### Qué no debe hacer (salvo que también tenga el rol)

- Aprobar créditos (falta `APROBADOR` o `ENCARGADO` de la sede).
- Cerrar caja / asignar cajas (falta `ENCARGADO` / saldos).
- Administrar usuarios y roles.

---

## 4. Cajero

### Qué hace

Abrir sesión de caja, cobrar cuotas, pagos libres, desembolsos autorizados, emitir tickets.

### Pantallas habituales

| Pantalla | Ruta | Para qué |
|----------|------|----------|
| Caja diario | `/caja/diario` | Sesión del día, cobranzas, operaciones |
| Cobro / cobro en bloque | `/caja/cobro`, `/caja/cobro-bloque` | Cobro en campo / planilla |
| Consulta | `/credito/consulta` | Apoyo al cliente |

### Flujo típico — día de caja

1. Verificar que el **encargado** asignó y fondeó su caja.
2. Abrir **Caja diario** → estado **ABIERTO**.
3. Buscar cliente / crédito.
4. Seleccionar cuotas → importe recibido → tipo de pago (efectivo / digital).
5. Si paga con **varios medios**: marque **Dividir en varios medios**. En **Central** use **Yape Gerente / Yape René** e **Interbank Gerente / Interbank René** (el total de cada marca es la suma de ambas billeteras). En **sucursal** use Yape / Interbank genéricos. Plin, BCP, Nación y efectivo aplican en todas las sedes.
6. Confirmar → ticket PDF (oficina, usuario, **medio de pago**, importe y glosa).
7. Al cierre: entregar cuadre al encargado (conteo de billetes si aplica).

**Adelanto el mismo día del desembolso:** si el cliente paga antes de su **1.er pago** (incluso el día que se desembolsó), regístrelo como pago libre / cobro normal (o cobro mixto). **No** use «Completar impagos» para eso: esa opción solo aplica a créditos cuyo 1.er pago ya llegó y hoy tenían cuota por cobrar sin movimiento.

### Cobro en bloque / campo

1. Cargar cartera del día.
2. Tipar montos o marcar cuotas.
3. Si el cliente paga con **varios medios**: **Dividir** (Central: billeteras Gerente/René de Yape e Interbank; sucursal: medios genéricos) + efectivo. La suma debe cuadrar al céntimo.
4. Enviar planilla (online u offline según cobertura).
5. Revisar **Enviados** y tickets.

### Mora al cobrar

- El total a cobrar incluye la mora de las cuotas seleccionadas (misma base que la grilla).
- Si el producto posterga mora, el sistema la registra al pagar cuotas con atraso y la liquida en el momento definido por negocio (última cuota / movimiento MOR).

### Qué no debe hacer

- Cambiar roles o oficinas.
- Condonar sin proceso (solo `ADMINISTRADOR` / flujos autorizados).
- Operar bóveda de red (admin / encargado según menú).

---

## 5. Aprobador (`APROBADOR`; legacy 1 / 2)

### Qué hace

Revisar solicitudes en **PEN** (o **AP1** residual) y **aprobar** o rechazar en un paso (personales y prendarios de **su** oficina). El **ENCARGADO** de sede también puede (misma bandeja).

### Pantallas habituales

| Pantalla | Ruta | Para qué |
|----------|------|----------|
| Aprobar créditos | `/credito/aprobar` | Bandeja principal |
| Verificar pagos | `/caja/verificar-pagos` | Si el menú lo incluye |
| Reportes cobranza | menú Cobranza | Seguimiento |

### Flujo típico

1. **Inicio** → atajo **Aprobar** (si es perfil solo bandeja, ese es su hub).
2. Abrir solicitud → revisar cliente, monto, producto, plan.
3. **Aprobar** o **Rechazar** con observación si el sistema lo pide.
4. El gestor/cajero continúa con desembolso.

### Notas

- `APROBADOR` sin roles operativos → solo bandeja (no caja ni originación completa).
- Anular / prorrogar / cambiar analista / tope: según combinación con `ADMINISTRADOR` (ver permisos de consulta).

---

## 6. Encargado de sede

### Qué hace

Control de efectivo de la oficina: bóveda local / saldos, asignación de cajas, verificación de transferencias, apoyo a cierre. También **aprueba / rechaza** solicitudes de crédito (personal y prendario) de **su** sede (Central o sucursal).

### Pantallas habituales

| Pantalla | Ruta | Para qué |
|----------|------|----------|
| Aprobar créditos | `/credito/aprobar` | Aprobar (PEN/AP1→APR) / rechazo |
| Saldos caja | `/caja/saldos` | Cierre, conteo, asignar caja |
| Verificar pagos | `/caja/verificar-pagos` | Conciliar digitales |
| Bóveda | `/tesoreria/boveda` | Movimientos locales; **Fondeo** (Central) o **A Central** (sucursal); **Ticket** por movimiento (oficina, medio, glosa) |
| Fondear sedes / Red | `/tesoreria/fondear-sucursales`, `/tesoreria/red` | Solo Central: fondear varias sedes |
| Reportes crédito | menú Reportes | Control |

### Flujo típico — inicio de día

1. Revisar **bóveda / saldos** (desglose por medio: efectivo, BCP, Yape…).
2. **Asignar caja** al cajero: el **saldo inicial es solo efectivo** (puede ser **0** si el fondeo llegó en BCP u otro medio). Opcionalmente agregue **dotación digital** (elige medio → entra el mismo medio en la caja, sin convertir a efectivo). Si ya abrió la caja, use **Bóveda → A caja** con el medio.
3. Confirmar que el cajero abre **Caja diario**.

### Red de efectivo (fondeo / remesa)

- **Central → sucursal (Fondeo):** elija el medio de Central (Yape/Interbank Gerente·René, BCP…). Si sale una billetera, la sucursal recibe el **genérico** de esa familia.
- **Sucursal → Central (A Central) y Central → Sucursal (Fondeo):** elija libremente el **medio de origen** (activo en su oficina) y el **medio de destino** (activo en la oficina destino), incluso con cruce de medios (por ejemplo, **Efectivo** en Central → **Yape** en sucursal, o **Yape** en sucursal → **Efectivo** / **Yape Gerente** en Central). Central siempre tipa billeteras Gerente/René (no genéricos); no hay envíos directos entre sucursales.

### Flujo típico — fin de día

1. Cajero entrega cuadre.
2. **Saldos** → validar cierre / conteo de billetes.
3. Verificar pagos digitales pendientes.
4. Cerrar según política de la sede (no cerrar si hay créditos/caja bloqueantes).
5. Si sobra saldo de red: **Bóveda → A Central** y elegir la billetera destino.

---

## 7. Administrador

### Qué hace

Configuración de la red, seguridad y operación completa de respaldo.

### Pantallas adicionales

| Pantalla | Ruta | Para qué |
|----------|------|----------|
| Usuarios / Roles | `/admin/usuarios`, `/admin/roles` | ACL |
| Oficinas / Cajas | mantenimiento | Catálogo multisucursal |
| Bóveda | `/tesoreria/boveda` | Movimientos de bóveda |
| Condonaciones | `/credito/condonaciones` | Mora a condonar |
| Dashboard admin | `/inicio` | Central: **Toda la red** (consolidado + semáforo); elija sede para detalle. Sucursal: solo su oficina |
| Informes | `/informes` | Catálogo amplio |

### Responsabilidades críticas

1. Asignar roles correctos (un usuario puede tener varios).
2. No mezclar oficina de prueba con producción.
3. Tras cambios de menú, validar con el usuario que ve las rutas esperadas.
4. Aplicar scripts SQL de despliegue en **cada** BD de sucursal / Azure (ej. drop de procs retirados).

---

## 8. Lectura y reportes

### Roles

- `LECTURA` — consulta de créditos / reportes.
- `REPORTE` / `REPORTEPARCIAL` — informes de crédito.
- `SALDOS CAJA` / `LECTURA_SALDO` — ver saldos sin operar caja completa.
- `ANULACION_MOV` — capacidad puntual de anulación (según menú).

### Uso

1. Entrar a **Informes** o **Reportes** del menú.
2. Filtrar por oficina / fechas / gestor.
3. Exportar PDF/CSV cuando el botón exista.
4. No modificar créditos ni caja.

---

## 9. Matriz rápida “¿quién hace qué?”

| Acción | Analista | Cajero | Aprobador | Encargado | Admin |
|--------|:--------:|:------:|:---------:|:---------:|:-----:|
| Alta cliente / solicitud | ✓ | ◐ | | | ✓ |
| Simular crédito | ✓ | ◐ | | | ✓ |
| Aprobar / rechazar | | | ✓ | | ✓ |
| Desembolsar / cobrar | ◐ | ✓ | | | ✓ |
| Ver mora / PDF notificación | ✓ | ✓ | ◐ | ◐ | ✓ |
| Asignar / cerrar caja | | | | ✓ | ✓ |
| Bóveda / red | | | | ◐ | ✓ |
| Condonar | | | | | ✓ |
| Usuarios y roles | | | | | ✓ |

◐ = solo si además tiene el rol/menú correspondiente.

---

## 10. Problemas frecuentes

| Síntoma | Qué revisar |
|---------|-------------|
| Sin permiso en una pantalla | Menú del rol en Admin → Roles |
| Caja no abre | Asignación y fondeo del encargado |
| Remesa no muestra Gerente/René | Desplegar API + aplicar `2026-11-06-usp-transferir-boveda-map-billeteras.sql` |
| No puede enviar a otra sucursal | Correcto: solo Central ↔ sucursal |
| Mora “distinta” entre pantallas | Debe coincidir la **suma de cuotas**; recargar (Ctrl+F5) |
| Ticket / PDF viejo o sin medio | Reiniciar API tras despliegue; el ticket debe mostrar oficina + medio tipado |
| Pantalla clara en modo oscuro (saldos/avisos) | Alternar sol/luna; si persiste, hard refresh tras deploy |
| Oficina incorrecta | Usuario ligado a otra sede; no inventar oficina en URL |
| Pago digital no cuadra | Encargado → Verificar pagos |

---

## 11. Capacitación sugerida (por sede)

| Día | Perfil | Práctica |
|-----|--------|----------|
| 1 | Todos | Login, inicio, menú, comunicados |
| 1 | Analista | Cliente → simulador → solicitud PEN |
| 1 | Aprobador | Aprobar / rechazar esa solicitud |
| 2 | Cajero + Encargado | Asignar caja → desembolso → cobro 1 cuota → ticket |
| 2 | Analista | Consulta, mora, PDF notificación vencimiento |
| 3 | Encargado | Verificar pagos, saldos, ensayo de cierre (sin cerrar prod a la ligera) |
| 3 | Admin | Usuarios/roles, un informe gerencial, bóveda demo |

Checklist técnico de go-live: `GUIA-PRUEBAS-GO-LIVE.md`.  
Evidencia ACL automatizada: `E2E-ROLE-MODULE-MATRIX.md`.

---

## 12. Estado de roles (referencia)

Roles **activos** en catálogo (`MAESTRO.Rol.Estado = 1`):  
Canónicos activos: `ADMINISTRADOR`, `ENCARGADO`, `CAJA`, `ANALISTA`, `APROBADOR`, `LECTURA`, `LECTURA_SALDO`, `REPORTE`, `REPORTEPARCIAL`, `ANULACION_MOV`, `SALDOS CAJA`. Legacy (no asignar): `CAJA CENTRAL`, `CAJERO`, `APROBADOR 1/2` — script `2026-11-28-consolidar-caja-central-a-caja.sql`.

Roles **legacy / migrar:** `APROBADOR 1`, `APROBADOR 2` → `APROBADOR` (`deploy/sql/2026-11-26-roles-aprobador-gerente-sede.sql`).

Roles **inactivos** (catálogo histórico, no usar en alta nueva):  
`VENDEDOR`, `ALMACEN`, `PROMOTOR`.

**Políticas API (escritura):** `CreditoRolOperador` acepta `CAJA` (y alias legacy `CAJERO`/`CAJA CENTRAL` por compat) además de admin, encargado, analista y gestor. Aprobar/rechazar: `CreditoRolAprobarCredito` (`APROBADOR`, `ENCARGADO` o admin) acotado a oficina JWT. Usuarios/cajas/medios de sede: `CreditoRolEncargadoOAdministrador`.

La asignación real de menús se administra en **Admin → Roles**; este manual describe la operación esperada, no sustituye el ACL de cada usuario.
