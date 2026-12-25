# Orden oficial de scripts SQL para pase a producción (`CREDITO`)

Este manifiesto lista **todos** los scripts SQL idempotentes necesarios para llevar una base de datos de producción recién restaurada (`.bak` / `.bacpac` legacy o snapshot previo) al estado exacto del código actual en `Credito/modern`.

> **Ejecución automatizada recomendada:**
> ```powershell
> # Simulación (sin ejecutar nada, verifica que todos los archivos existan):
> .\Credito\modern\deploy\scripts\apply-production-deltas.ps1 -DryRun
>
> # Aplicación real en BD destino (Azure SQL o SQL Server producción):
> .\Credito\modern\deploy\scripts\apply-production-deltas.ps1 -ConnectionString "Server=...;Database=CREDITO;User Id=...;Password=...;Encrypt=True;"
> ```

---

## Bloque A — Acumulado base moderno (hasta 02/11/2026)

1. `2026-11-02-prod-deltas.sql` — Consolidado de tablas, índices, SPs, Prendario, Comunicados/Agenda, PLA/UIF, Cuadre de bóveda y seguridad PBKDF2.
2. `2026-11-03-ufnFecha-peru-timezone.sql` — `dbo.ufnFecha()` en hora oficial `America/Lima` (UTC-5).
3. `2026-11-05-auditoria-usuario-persona.sql` — Auditoría de integridad usuario/persona.
4. `2026-11-05-drop-usp-calcular-mora-pendiente.sql` — Retiro del SP obsoleto de mora.
5. `2026-11-05-reparar-fk-usuario-persona.sql` — Reparación de FK `Usuario → Persona`.

---

## Bloque B — Multisucursal, Tesorería, Medios de Pago y Céntimos (06/11 → 30/11/2026)

6. `2026-11-06-oficina-responsable-opcional.sql`
7. `2026-11-06-caja-saldo-final-centimos.sql`
8. `2026-11-06-pago-libre-glosa-medio.sql`
9. `2026-11-06-yape-variantes-gerente-rene.sql`
10. `2026-11-06-central-billeteras-yape-interbank.sql`
11. `2026-11-06-asegurar-nombres-billeteras-central.sql`
12. `2026-11-06-boveda-medio-plin.sql`
13. `2026-11-06-completar-impagos-validacion-primer-pago.sql`
14. `2026-11-07-AZURE-multisucursal-batch.sql`
15. `2026-11-07-multisucursal-pago-oficina-guards.sql`
16. `2026-11-07-reprogramar-return-ids.sql`
17. `2026-11-07-rpt-creditos-activos-pagado-real.sql`
18. `2026-11-08-AZURE-tesoreria-batch.sql`
19. `2026-11-08-resumen-boveda-filtro-cero.sql`
20. `2026-11-11-usp-cerrar-cajas-diarios-centimos.sql`
21. `2026-11-12-usp-central-riesgo-generar-por-sede.sql`
22. `2026-11-13-usp-cerrar-boveda-temporal-centimos.sql`
23. `2026-11-25-completar-impagos-validacion-cuota-pendiente.sql`
24. `2026-11-25-oficina-medio-pago.sql`
25. `2026-11-25-menu-medios-pago.sql`
26. `2026-11-26-backfill-usuario-oficina.sql`
27. `2026-11-26-boveda-temporal-encargado-gerente.sql`
28. `2026-11-26-medios-oficina-filtro-reportes.sql`
29. `2026-11-26-roles-aprobador-gerente-sede.sql`
30. `2026-11-27-oficina-medio-pago-nest-billeteras-central.sql`
31. `2026-11-28-consolidar-caja-central-a-caja.sql`
32. `2026-11-28-drop-tarjeta-punto-det.sql`
33. `2026-11-28-purgar-roles-legacy.sql`
34. `2026-11-28-rolmenu-encargado-gerente-sede.sql`
35. `2026-11-29-prendario-menu-nombres.sql`
36. `2026-11-30-usp-rpt-movimiento-boveda-usuario-reg.sql`

---

## Bloque C — Nuevos módulos, Control Cobranza, Proyecciones, Portal, Contabilidad y Fondeo Libre (02/12 → 11/12/2026)

37. `2026-12-02-usuario-huella.sql` — Biometría / WebAuthn.
38. `2026-12-02-usp-morosidad-empresa-credito-id.sql` — Morosidad empresa con `CreditoId`.
39. `2026-12-02-menu-morosos-cierre-gerencial.sql` — Menús Morosos y Cierre Gerencial.
40. `2026-12-05-cobranza-alerta-fase2.sql` — Alertas Control Cobranza Diaria.
41. `2026-12-05-menu-control-cobranza-diaria.sql` — Menú Control Cobranza Diaria.
42. `2026-12-08-menu-control-cobranza-ruta.sql` — Ruta canónica Control Cobranza.
43. `2026-12-08-menu-cobranza-vs-control.sql` — Separación Cobranza Pagos vs Control Cobranza.
44. `2026-12-08-medios-pago-oficina-aislada.sql` — Aislamiento estricto de medios por oficina.
45. `2026-12-08-prendario-remate-indivisible.sql` — Remate prendario indivisible.
46. `2026-12-09-proyecciones-diarias.sql` — Módulo Proyecciones Diarias + Menú `#48 PROYECCIONES`.
47. `2026-12-09-portal-clientes.sql` — Tabla `CREDITO.ClientePortalAcceso` (Portal Clientes PWA).
48. `2026-12-10-modulo-contable-fase1.sql` — Esquema `CONTA` (10 tablas, PCGE, configs, roles `CONTADOR`/`AUDITOR`).
49. `2026-12-10-menu-contabilidad.sql` — Menú `#49 CONTABILIDAD` bajo `REPORTES` (`Referencia = 30.0`).
50. `2026-12-11-menu-contabilidad-referencia-fix.sql` — Correctivo idempotente de enlace `CONTABILIDAD → REPORTES`.
51. `2026-12-11-usp-transferir-boveda-libre-medio.sql` — `CREDITO.usp_TransferirBoveda` permitiendo cualquier par de medios activos entre oficinas (p. ej. Efectivo Central → Yape Huanta).
52. `2026-12-11-oficina-coordenadas-mapa.sql` — Lat/Lng operativos de sedes (ancla del mapa dashboard mientras no haya GPS de clientes).
53. `2026-12-19-portal-clientes-activacion.sql` — Portal Clientes: activación con código de un solo uso + PIN (`ClaveHash` nullable, columnas `CodigoActivacion*`, bitácora `ClientePortalAccesoLog`). Depende del #47.
54. `2026-12-25-indices-credito-informes.sql` — 6 índices no agrupados en `CREDITO.Credito`, `CREDITO.CajaDiario` y `CREDITO.MovimientoCaja` para informes/dashboard (idempotente; reversible con `DROP INDEX`).
55. `2026-12-25-usp-central-riesgo-sin-nulos.sql` — `CREDITO.usp_CentralRiesgoGenerar`: excluye créditos sin cuotas vencidas (antes NULL en `DiasAtrazo` → 503 al generar el reporte).
56. `2026-12-25-cuadre-concurrencia-boveda-cajas.sql` — `usp_CerrarCajasDiarios`, `usp_TransferirBoveda`, `usp_EntradaSalidaCajaDiario` y `usp_RegistrarTransferenciaBancos`: candado por oficina/bóveda/caja y validación de saldo bajo candado. Corrige el cierre de cajas que podía entrar dos veces a la bóveda y los débitos simultáneos que sobregiraban (reproducido: 6/25 y 7/20 rondas; tras el script 0). Verificar con `python deploy/scripts/test-cuadre-concurrencia.py todos` en la copia preprod.
57. `2026-12-25-cobro-libre-no-excede-saldo.sql` — `usp_PagarCuotaPagoLibre` rechaza (sin registrar nada) un cobro mayor al saldo pendiente del crédito o dirigido a una caja ya cerrada (S/ 5,20 quedó fuera de la bóveda así el 14-nov). Antes la caja recibía el exceso y ninguna cuota lo absorbía (15 créditos / S/ 418,34 en 2026). Cambio de comportamiento: la API responde 422; el cobro mixto y la planilla se abortan completos.

---

## Bloque D — Scripts operativos de Día 1 (ejecutar SOLO si corresponde en el arranque de producción)

- `2026-12-09-reasignar-cartera-vigente-por-sede.sql` — Reasigna créditos vigentes (`DES/CRE/REP`) a las oficinas activas según analista (`1` Central, `4` Huanta, `5` Pichari).
- `2026-12-09-apertura-limpia-dia1-boveda.sql` — Limpieza/apertura de bóvedas Día 1 *(solo si gerencia solicita arrancar bóvedas limpias)*.
- `2026-12-09-auditoria-boveda-cajas-oficinas.sql` — Consulta de auditoría (solo lectura).

---

## Scripts que NUNCA deben ejecutarse en producción

- `2026-11-02-reset-saldos-boveda-azure-prueba.sql` *(solo ambiente pruebas)*
- `2026-11-02-vaciar-registros-azure-prueba.sql` *(borra movimientos — solo pruebas)*
- `2026-11-05-vaciar-semilla-producto.sql` *(solo pruebas)*
