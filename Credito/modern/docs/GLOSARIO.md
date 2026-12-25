# Glosario — Credito.Modern

Términos usados en SSD, arquitectura y runbooks. Índice: [DOCUMENTACION.md](DOCUMENTACION.md).

| Término | Significado |
|---------|-------------|
| **SSD** | Spec-Driven Development / especificación as-built del sistema (`docs/ssd/`) |
| **As-built** | Spec redactado **después** de implementar; no finge fecha previa al código |
| **Strangler** | Convivencia MVC + API/SPA detrás de un proxy; el legado se retira por rebanadas |
| **Cutover** | Corte operativo (Corte A API+proxy, Corte B SPA) documentado en SSD-00 |
| **Corte A / Corte B** | Checklist `preprod-cutover-checklist.ps1`: A = API+proxy; B = SPA `/app/` |
| **Menú vivo** | Resultado de `MAESTRO.usp_MenuLst` para la oficina/usuario de sesión |
| **Oficina 1 CREDITO** | Oficina piloto del menú crédito/caja; ventas/almacén pueden no estar en ese menú |
| **IndPrincipal** | Oficina Central (Huamanga). Ve la red, fondea. El resto son sucursales |
| **Sede** | Una fila `MAESTRO.Oficina`. No es un servidor ni una base distinta |
| **UsuarioOficina** | Asignación usuario ↔ sede. Un login puede operar en varias; roles van por `UsuarioRol.OficinaId` |
| **AlcanceRed** | Admin de red: `ADMINISTRADOR` + sesión Central (`IndPrincipal`). Lectura/escritura de apoyo sobre otras sedes |
| **Gerente de sede** | Rol `ENCARGADO`: independencia operativa de su oficina (usuarios, cajas, medios, bóveda). No asigna `ADMINISTRADOR` |
| **APROBADOR** | Rol unificado de bandeja (legacy `APROBADOR 1` / `2`). Aprueba en un paso PEN→APR |
| **`usp_*`** | Procedimiento almacenado SQL; contrato de negocio (el C# no inventa cuotas/mora) |
| **JWT / Bearer** | Access token; claims `vendix:usuario_id`, `vendix:oficina_id`, `vendix:usuario_oficina_id` |
| **`$pbk2$`** | Prefijo de clave hasheada PBKDF2; el legado podía guardar clave en claro |
| **Huella / WebAuthn** | Ingreso con la huella o el rostro del equipo. La llave privada no sale del dispositivo; `MAESTRO.UsuarioHuella` guarda la pública |
| **MigracionClavePerezosa** | Al login exitoso en claro, reescribe hash `$pbk2$` (Staging/piloto) |
| **Credix / CrediConfiable** | Marca UI y PDFs tabulares modernos (no ReportViewer) |
| **`data-theme`** | `light` / `dark` en `html`. Tokens `--credix-*`. No es `filter: invert` (SSD-19) |
| **Apariencia** | Preferencias FE: tema, menú, densidad, startup, ancho de contenido (`credix-appearance` + `/configuracion/apariencia`) |
| **Onboarding contextual / pull revelation** | Tip al llegar al módulo (SSD-20); no tour modal al login. Progreso en `credix-guide-progress` |
| **`data-guide`** | Ancla DOM para el Tour de Aprender CrediX |
| **WCAG 2.2 AA** | Contraste texto 4.5:1, UI 3:1, foco visible, target ≥24 px |
| **RDLC** | Informes ReportViewer del MVC; reemplazados por PDF/CSV de la API (la SPA ya no enlaza al MVC) |
| **ProblemDetails** | Respuesta de error RFC 7807 (`title`, `detail`, status) |
| **formRules** | Reglas Ant Design FE (`Web/src/validation/formRules.ts`) |
| **TesoreriaValidacion** | Validador BE de importes/glosas de caja y bóveda |
| **EXACT_MENU_ROUTES** | Rutas SPA que exigen ítem de menú exacto (no basta el padre del módulo) |
| **Hub** | Pantalla índice (`/caja`, `/credito`, …) que **no** sustituye permisos de ítems hijos |
| **Rebanada** | Módulo o flujo migrado al strangler de forma independiente |
| **Bitácora** | `BITACORA-DESVIACIONES.md` — única fuente de desviaciones financieras aceptadas |
