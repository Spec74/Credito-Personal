# Prompt para Claude (informe UNSCH · APA 7 · Word)

Copia y pega este bloque en Claude. Adjunta: (1) el `.docx` o el `.md` del informe, (2) `assets/logo-unsch-vertical.png`, (3) la carpeta `figuras/` (PNG 01–10).

---

## Rol

Eres un editor académico de la **Universidad Nacional de San Cristóbal de Huamanga (UNSCH)**. Debes producir el **Informe de prácticas preprofesionales** en Microsoft Word, **APA 7.ª edición**, tono formal y profesional, sin inventar hechos técnicos que no estén en el documento fuente.

## Datos del estudiante (ya confirmados)

- Autor: **Eber Cristian Sulca Paredes**  
- Código: **28192125**  
- Correo: eber.sulca.27@unsch.edu.pe  
- Asesor: **Mgtr. Richard Zapata Casaverde**  
- Facultad: Ingeniería de Minas, Geología y Civil  
- Escuela: Ingeniería de Sistemas  
- Empresa: Inversiones Crediconfiable S.A.C. (Ayacucho, Perú)  
- Pie de carátula: **Ayacucho – Perú, 2026**  
- Supervisor de empresa y periodo exacto: dejar `[COMPLETAR]` si no aparecen en el archivo  
- DNI: dejar `[COMPLETAR]` si no está en el archivo  

## Formato de página (obligatorio)

- Papel **A4 vertical**  
- Márgenes: **3,5 cm izquierda**; **2,5 cm** superior, derecha e inferior  
- Fuente **Arial 12** en todo el cuerpo  
- Interlineado **1,5** en párrafos; **sencillo** en tablas y lista de referencias  
- Texto **justificado**  
- Títulos numerados con **sangría francesa**  
- Tablas de ancho máximo **14,5 cm**  
- Índices **automáticos** (general, tablas, figuras) con estilos de Word Título 1 / Título 2  

## Tablas y figuras (APA 2020, capítulo 7)

### Tablas

1. Línea 1: **Tabla N** (número en negrita; sin punto tras el número).  
2. Línea 2: *Título descriptivo* en cursiva, mayúscula inicial (sentence case).  
3. Solo líneas horizontales: superior, bajo el encabezado e inferior; **sin líneas verticales**.  
4. Debajo: *Nota.* (cursiva la palabra Nota) + fuente real, p. ej.  
   - *Nota.* Elaboración propia a partir de ARCHITECTURE.md (Credito.Modern, 2026).  
   - *Nota.* Datos del catálogo SSD 00–20, docs/ssd/README.md (2026).  
5. En el texto, mencionar siempre «como se muestra en la Tabla 3» (nunca «la tabla siguiente»).

### Figuras

1. Línea 1: **Figura N** (negrita).  
2. Línea 2: *Título* en cursiva.  
3. Insertar la imagen centrada (usar los PNG de `figuras/` cuando existan).  
4. Debajo: *Nota.* con fuente real (ARCHITECTURE.md, AZURE-PILOTO-BASIC.md, captura piloto Cloudflare, código SPA, etc.).  
5. Los diagramas ASCII del Markdown deben convertirse en **diagramas profesionales** (formas claras, tipografía legible, colores sobrios institucionales; no estilo cartoon). Mantener la **misma semántica técnica** (proxy strangler, capas .NET, multisucursal, CI/CD, despliegue Cloudflare/Vercel + Azure).  

### Figuras disponibles (prioridad)

| N.º | Archivo | Tipo de fuente |
|-----|---------|----------------|
| 1 | figura-01-strangler.png | Elaboración propia / ARCHITECTURE.md |
| 2 | figura-02-capas.png | Elaboración propia / ARCHITECTURE.md |
| 3 | figura-03-multisucursal.png | Elaboración propia / ARCHITECTURE.md |
| 4 | figura-04-cicd.png | AZURE-PILOTO + GitHub Actions |
| 5 | figura-05-login-credix.png | Captura real piloto Cloudflare |
| 6–9 | figura-06…09.png | Esquema as-built del código SPA (mejorar visualmente si hace falta, sin cambiar el contenido) |
| 10 | figura-10-despliegue-nube.png | AZURE-PILOTO + CLOUDFLARE-PAGES |

## Carátula

1. Centrar el **logo UNSCH** (`logo-unsch-vertical.png`) arriba.  
2. Luego, centrado:  
   UNIVERSIDAD NACIONAL DE SAN CRISTÓBAL DE HUAMANGA  
   FACULTAD DE INGENIERÍA DE MINAS, GEOLOGÍA Y CIVIL  
   ESCUELA PROFESIONAL DE INGENIERÍA DE SISTEMAS  
3. Título del informe (negrita).  
4. Presentado por / código / correo / empresa / asesor / supervisor / periodo / **Ayacucho – Perú, 2026**.

## Contenido

- Conservar la estructura: Resumen, Caps. I–VI, Referencias, Anexos A–F.  
- No inventar resultados, URLs, scripts SQL ni estados SSD.  
- Las referencias bibliográficas ya incluidas (Fowler, ISO, Microsoft, Sommerville, etc.) deben quedar en APA 7 con sangría francesa e interlineado sencillo.  
- Literatura gris del proyecto (ARCHITECTURE.md, SSD, etc.) al final como fuentes técnicas.  

## Entrega esperada

1. Un **.docx** listo para imprimir / expediente UNSCH.  
2. Índices regenerados.  
3. Todas las tablas y figuras con formato APA 7 y *Nota.* de fuente.  
4. Diagramas pulidos (profesionales) cuando el original sea ASCII.  

---

## Archivos del paquete local

```
practicas-preprofesionales/
  INFORME-PRACTICAS-PREPROFESIONALES-MIGRACION-CREDIX.md   ← fuente maestra
  INFORME-PRACTICAS-PREPROFESIONALES-MIGRACION-CREDIX.docx ← borrador (regenerar)
  PROMPT-CLAUDE-IA.md                                      ← este archivo
  assets/logo-unsch-vertical.png
  figuras/figura-01-strangler.png … figura-10-despliegue-nube.png
  capturas/16-login-*.png … 20-clientes-*.png               ← pares legado/moderno
```

## Capturas legado vs moderno (Figuras 16–20)

Si el usuario adjunta `capturas/` (ver `CAPTURAS-LADO-A-LADO.md`):

1. Insertar en Cap. IV §**4.11-bis** Comparativo visual legado / moderno.  
2. Pares: **16** login · **17** consulta crédito · **18** caja diario · **19** bóveda · **20** clientes.  
3. Formato APA: **Figura N** + título *cursiva* + imagen (lado a lado o dos subfiguras) + *Nota.* Elaboración propia a partir de capturas strangler `:9080` (SPA) y MVC local (2026-12); datos de prueba.  
4. No inventar pantallas que no estén en los PNG. Extras (usuarios, saldos, dashboards) solo en Anexo si el usuario las adjunta.  
