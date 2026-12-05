# Orden final para Cursor — cerrar el informe Word (APA 7 · UNSCH)

**Entrada:** `INFORME-PRACTICAS-PREPROFESIONALES-MIGRACION-CREDIX (1).docx` (avance Claude, ~427 párrafos, 17 tablas, 16 imágenes).  
**Repo:** `d:\Ebers\GitHub` · carpeta `practicas-preprofesionales/` · evidencia en `ANEXO-SUSTENTACION-TECNICA.md`, `EVIDENCIAS-PARA-INFORME.md`, `RESPUESTAS-VERIFICACION-CLAUDE.md`.  
**Regla:** no inventar hechos; cifras y rutas solo del repo/evidencias. No secretos.

---

## 0. Estado del avance (revisión)

| Área | Estado | Qué falta |
|------|--------|-----------|
| Estructura Caps. I–VI + anexos A–G | Casi lista | Pulir formato APA / tipografía |
| Tablas 1–16 | Presentes | Solo líneas horizontales; *Nota.* con fuente; ≤14,5 cm |
| Figuras 1–10 | Insertadas (mezcla diagrama/captura/esquema) | Redibujar 1–4 y 10 como **diagramas profesionales**; 6–9 preferir **captura real** si hay; 5 ya es captura |
| Figuras 11–15 (Anexo F) | Leyendas APA | Generar PNG profesionales desde Mermaid del anexo/sustentación e insertar |
| Tabla 16 mapeo menú | En Anexo F | Verificar vs `MenuSpaPathResolver` |
| Azure SQL 13/13 | Verificado 2026-12-05 | Mencionar en Anexo E / Cap. 4.10 |
| Tests 1083 + Vitest 345 | Verificados | Ya en texto; no contradecir |
| Carátula | Código/asesor OK | Supervisor, periodo, DNI `[COMPLETAR]` (usuario) |
| Capturas legado vs moderno | **No** | Figuras nuevas 16–20 (o sustituir 5–8) lado a lado |

---

## 1. Formato institucional (obligatorio)

- Papel A4; márgenes **3,5 cm izq.** · **2,5 cm** resto  
- Fuente **Arial 12**; cuerpo interlineado **1,5**; tablas/referencias **sencillo**  
- Texto **justificado**; títulos numerados con **sangría francesa**  
- Índices (general, tablas, figuras) **automáticos** y regenerados al final  
- APA 7 tablas/figuras: **Tabla N** / **Figura N** negrita; título *cursiva* línea siguiente; *Nota.* debajo  
- En texto: «como se muestra en la Figura 3» (nunca «la figura siguiente»)

---

## 2. Orden final del documento (no reordenar capítulos)

1. Carátula (logo UNSCH centrado)  
2. Índice general  
3. Índice de tablas  
4. Índice de figuras  
5. Lista de abreviaturas  
6. Resumen  
7. Capítulo I – Introducción  
8. Capítulo II – Objetivos  
9. Capítulo III – Marco teórico  
10. Capítulo IV – Resultados (4.1 … 4.13)  
11. Capítulo V – Conclusiones  
12. Capítulo VI – Recomendaciones  
13. Referencias (APA 7 + literatura gris)  
14. Anexos A → G  

**Insertar en Cap. IV (tras 4.11 o nuevo 4.11-bis)** sección breve:

### 4.11-bis. Comparativo visual legado / moderno

| Nueva figura | Contenido | Archivos sugeridos |
|--------------|-----------|-------------------|
| **Figura 16** | Login lado a lado | `capturas/16-login-legado.png` + `16-login-moderno.png` *o* collage |
| **Figura 17** | Consulta de crédito | idem |
| **Figura 18** | Caja diario | idem |
| **Figura 19** | Bóveda / tesorería | idem |
| **Figura 20** | Clientes (opcional) | idem |

*Nota.* Cada una: «Elaboración propia a partir de capturas locales strangler `:9080` (SPA) y MVC IIS Express (2026-12). Datos de prueba anonimizados.»

Si el espacio aprieta: una sola figura “mosaico” de 4 pares y el resto en Anexo H.

---

## 3. Especificación de diagramas (profesionales)

Reemplazar cualquier aspecto “ASCII / wireframe pobre”. Estilo: formas claras, tipografía Arial/Calibri legible, colores sobrios (azul UNSCH/gris; **sin** morado glow). Ancho ≤ **14,5 cm**. Exportar PNG 150–200 dpi a `practicas-preprofesionales/figuras/`.

| Fig. | Título APA | Contenido obligatorio (semántica real) | Fuente |
|------|------------|----------------------------------------|--------|
| **1** | Arquitectura Strangler… | Usuario → nginx: `/api/v1`+`/health`→API; `/app/`→SPA; resto→MVC; API→capas→SQL `CREDITO` | `ARCHITECTURE.md`, `deploy/nginx/default.conf` |
| **2** | Capas Credito.Modern… | Web → Api → Application → Domain ← Infrastructure; flechas de dependencia | `ARCHITECTURE.md` §2 |
| **3** | Una base CREDITO… | Central (`IndPrincipal`) + sucursales; JWT `vendix:oficina_id`; sin BD por sede | `ARCHITECTURE.md` §3.1 |
| **4** | Pipeline CI/CD… | push → `credito-modern-quality` / publish container → GHCR → Azure App Service; SPA → Cloudflare/Vercel | workflows + `AZURE-PILOTO-BASIC.md` |
| **10** | Despliegue en la nube… | Browser → CF/Vercel SPA → API `api-credito-ocr` (B1) → Azure SQL Basic | mismos docs |
| **11** | ER núcleo 1/2 | Persona, Usuario, UsuarioOficina, Oficina, Rol, RolMenu, Menu (+ UsuarioHuella) | comentarios FK `db/schema/tables` (**no** DDL FK en repo) |
| **12** | ER núcleo 2/2 | Credito, PlanPago, Caja, CajaDiario, MovimientoCaja, Boveda, BovedaMov | idem |
| **13** | Secuencia JWT | Login → validar → `usp_MenuLst` → JWT+refresh → me/menu → `usp_FechaBD` | SSD-01 / auth |
| **14** | Cobro + guards | SPA → API → `CajaCreditoWriteGuards` → `usp_PagarCuotas*` → 403 si oficina ≠ JWT | SSD-03 |
| **15** | Fondeo/remesa | Central ↔ sucursal vía `usp_TransferirBoveda` | SSD-04 / script 2026-11-30 |

Mermaid de referencia: `ANEXO-SUSTENTACION-TECNICA.md` §1–2 y `docs/ssd/SSD-18-flujos-modulos.md`.

**Figuras 6–9:** si existen capturas reales de las rutas SPA, **sustituir** los esquemas anatómicos; si no, mantener esquema pero redibujar limpio (misma anatomía del código).

---

## 4. Capturas lado a lado (legado + moderno)

### URLs locales (strangler ya documentado)

| Lado | URL |
|------|-----|
| Moderno (proxy) | `http://localhost:9080/app/login` · luego rutas SPA sin repetir `/app` en React (`/credito/consulta`, `/caja/diario`, `/tesoreria/boveda`, `/clientes`) → en navegador: `http://localhost:9080/app/credito/consulta` etc. |
| API directa | `http://localhost:5080/health` |
| Legado MVC | IIS Express / VS: puerto del `Web.csproj` (típ. **4779** o **52099**) → `http://localhost:4779/Home/Login` (o el que responda) |
| Alternativa legado vía proxy | Rutas MVC no redirigidas detrás de `http://localhost:9080/` |

### Pares obligatorios

1. `/Home/Login` ↔ `/app/login`  
2. Consulta créditos MVC ↔ `/app/credito/consulta`  
3. Caja diario MVC ↔ `/app/caja/diario`  
4. Bóveda MVC ↔ `/app/tesoreria/boveda`  
5. (Opcional) Clientes MVC ↔ `/app/clientes`

### Reglas de captura

- Misma oficina/rol de prueba en ambos lados cuando sea posible.  
- **Anonimizar** nombres/DNI/montos (recorte o blur).  
- Guardar en `practicas-preprofesionales/capturas/` con nombres `16-login-legado.png`, `16-login-moderno.png`, …  
- En Word: preferir **una figura por par** (dos capturas en una fila) con *Nota.* APA.

### Cómo levantar (Cursor / local)

```powershell
# 1) Build SPA (dist montado en nginx)
cd d:\Ebers\GitHub\Credito\modern\Credito.Modern.Web
npm run build

# 2) Strangler (API + nginx :9080) — desde modern/
cd d:\Ebers\GitHub\Credito\modern
docker compose -f deploy/docker-compose.strangler.yml --env-file deploy/.env up -d --build

# 3) MVC legado: abrir Credito/Web en Visual Studio → F5 (IIS Express)
#    Alinear puerto MVC en nginx si hace falta:
#    .\deploy\scripts\set-mvc-upstream-port.ps1 -Port <puerto>
```

Estado reciente: contenedores `strangler-proxy` **:9080** y API **:5080** healthy; hace falta **MVC en VS** para el lado legado.

---

## 5. Textos a incorporar / no contradecir

- Tests API: **1083/1083** Release (2026-12-03); Vitest **345/345**.  
- Azure checklist: **13/13 APLICADO** (2026-12-05) — Anexo E.  
- Commits Eber: hueco **jul–ago 2026** (semanas ISO 27–35 = 0).  
- RDLC fuente: **37** (no 42 con `bin`); **35** referenciados en controladores.  
- Acciones MVC: **300** `ActionResult`; `[HttpGet]` 7 / `[HttpPost]` 61.  
- ER: relaciones según **comentarios** FK del snapshot, no DDL en repo.  
- Cutover SSD-00: docs listos; **corte no firmado**.  
- Snapshot huella en `db/schema/`: puede estar untracked hasta commit.

---

## 6. Checklist de entrega Cursor (orden de trabajo)

1. Copiar el `.docx` de avance a `practicas-preprofesionales/` como base de trabajo.  
2. Regenerar/redibujar Figuras **1–4, 10–15** → PNG en `figuras/`.  
3. Insertar/reemplazar imágenes en Word; leyendas APA + *Nota.*  
4. Tomar o insertar **capturas 16–20** (legado+moderno); si MVC no está up, dejar marcos `[CAPTURA PENDIENTE]` y rutas exactas.  
5. Actualizar Anexo E con Azure 13/13 + tests.  
6. Tablas: solo horizontales APA; ancho ≤14,5 cm.  
7. Regenerar TOC / índice tablas / índice figuras.  
8. Dejar `[COMPLETAR]` solo en supervisor, periodo, DNI.  
9. Guardar: `INFORME-PRACTICAS-PREPROFESIONALES-MIGRACION-CREDIX.docx` (final) + actualizar `figuras/README.md`.

---

## 7. Prompt listo para pegar en Cursor

```
Trabaja en d:\Ebers\GitHub\practicas-preprofesionales\.

OBJETIVO: terminar el informe Word UNSCH APA 7 según ORDEN-FINAL-PARA-CURSOR.md
(base: el docx de avance en Downloads o el de esta carpeta).

ORDEN DE TRABAJO (obligatorio):
1) Lee ORDEN-FINAL-PARA-CURSOR.md, ANEXO-SUSTENTACION-TECNICA.md y figuras/README.md.
2) Redibuja en PNG profesional (≤14,5 cm, sobrio) las Figuras 1–4 y 10–15 con la semántica
   de ARCHITECTURE.md / SSD / Mermaid del anexo. No inventes componentes.
3) Inserta/reemplaza en el .docx con leyenda APA 7 (*Figura N* + título cursiva + Nota.).
4) Capturas lado a lado legado vs moderno (Fig. 16–20):
   - Moderno: http://localhost:9080/app/... (docker strangler; rebuild SPA si hace falta)
   - Legado: MVC IIS Express (levantar Credito/Web en VS; alinear puerto nginx)
   Guarda en capturas/ y monta pares en el Cap. IV. Anonimiza datos.
5) Actualiza Anexo E: Azure 13/13 APLICADO (2026-12-05); tests 1083 y Vitest 345.
6) Formato: Arial 12; márgenes 3,5/2,5; interlineado 1,5; tablas solo líneas horizontales;
   regenera índices automáticos.
7) No borres [COMPLETAR] de supervisor/periodo/DNI.

Entrega: docx final + PNG nuevos + capturas/ + README de figuras actualizado.
```
