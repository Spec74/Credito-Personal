# Figuras del informe de prácticas

## Cuerpo (Cap. IV)

| Archivo | Figura | Tipo | Fuente / acción |
|---------|--------|------|-----------------|
| `figura-01-strangler.png` | 1 | Diagrama | **Redibujar profesional** · `ARCHITECTURE.md` + nginx |
| `figura-02-capas.png` | 2 | Diagrama | **Redibujar** · capas .NET |
| `figura-03-multisucursal.png` | 3 | Diagrama | **Redibujar** · OficinaId / JWT |
| `figura-04-cicd.png` | 4 | Diagrama | **Redibujar** · GH Actions + Azure |
| `figura-05-login-credix.png` | 5 | Captura | Piloto Cloudflare / local `:9080/app/login` |
| `figura-06-consulta-credito.png` | 6 | Esquema→captura | Preferir captura real `/app/credito/consulta` |
| `figura-07-caja-diario.png` | 7 | Esquema→captura | Preferir `/app/caja/diario` |
| `figura-08-boveda.png` | 8 | Esquema→captura | Preferir `/app/tesoreria/boveda` |
| `figura-09-apariencia-onboarding.png` | 9 | Esquema→captura | `/app/configuracion/apariencia` |
| `figura-10-despliegue-nube.png` | 10 | Diagrama | **Redibujar** · CF + Azure |

## Anexo F (sustentación)

| Archivo (generar) | Figura | Contenido |
|-------------------|--------|-----------|
| `figura-11-er-identidad.png` | 11 | ER identidad/oficinas/menú |
| `figura-12-er-credito-caja.png` | 12 | ER crédito/caja/bóveda |
| `figura-13-secuencia-jwt.png` | 13 | Secuencia login JWT |
| `figura-14-cobro-guards.png` | 14 | Cobro + CajaCreditoWriteGuards |
| `figura-15-fondeo-remesa.png` | 15 | usp_TransferirBoveda |

Mermaid fuente: `../ANEXO-SUSTENTACION-TECNICA.md`.

## Comparativo visual (nuevo)

Ver `../CAPTURAS-LADO-A-LADO.md` → `../capturas/16-*.png` … `20-*.png` → Figuras **16–20** en el Word.

## Regenerar esquemas viejos (no pisa capturas)

```powershell
python .\generar-diagramas.py
```
