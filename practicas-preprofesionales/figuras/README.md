# Figuras del informe de prácticas

| Archivo | Figura | Tipo | Fuente |
|---------|--------|------|--------|
| `figura-01-strangler.png` | 1 | Diagrama as-built | `Credito/modern/docs/ARCHITECTURE.md` |
| `figura-02-capas.png` | 2 | Diagrama as-built | `ARCHITECTURE.md` §2 |
| `figura-03-multisucursal.png` | 3 | Diagrama as-built | `ARCHITECTURE.md` §3.1 |
| `figura-04-cicd.png` | 4 | Diagrama as-built | Azure piloto + GitHub Actions |
| `figura-05-login-credix.png` | 5 | **Captura real** | Piloto Cloudflare `/login` (2026-12-02) |
| `figura-06-consulta-credito.png` | 6 | Esquema UI código | `ConsultaCreditoPage.tsx` |
| `figura-07-caja-diario.png` | 7 | Esquema UI código | `CajaDiarioPage.tsx` |
| `figura-08-boveda.png` | 8 | Esquema UI código | `bovedapage.tsx` |
| `figura-09-apariencia-onboarding.png` | 9 | Esquema UI código | `AparienciaPage.tsx` |
| `figura-10-despliegue-nube.png` | 10 | Diagrama as-built | `AZURE-PILOTO-BASIC.md` / `CLOUDFLARE-PAGES.md` |

Regenerar diagramas (no pisa la captura 05):

```powershell
python .\generar-diagramas.py
```
