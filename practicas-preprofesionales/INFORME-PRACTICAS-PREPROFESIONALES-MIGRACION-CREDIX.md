# INFORME DE PRÁCTICAS PREPROFESIONALES

> **Formato institucional + APA 7.ª ed. (Word):** papel **A4** vertical; márgenes **3,5 cm** izquierda y **2,5 cm** en los demás lados; fuente **Arial 12**; interlineado **1,5** en el cuerpo y **sencillo** en tablas y referencias; texto **justificado**; títulos numerados con **sangría francesa**; tablas ≤ **14,5 cm**.  
> **Tablas y figuras (APA 2020, cap. 7):** número en **negrita** (`Tabla 1` / `Figura 1`); título en *cursiva* en la línea siguiente (mayúscula inicial); en tablas solo líneas horizontales (superior, bajo encabezado e inferior), sin verticales; *Nota.* bajo la tabla/figura con fuente o abreviaturas. En el texto citar por número («como se muestra en la Tabla 3»), nunca «la tabla siguiente».  
> Logo: `assets/logo-unsch-vertical.png`. Figuras: `figuras/figura-01…10.png`. Prompt para Claude: `PROMPT-CLAUDE-IA.md`.

---

# CARÁTULA

![Logo UNSCH](assets/logo-unsch-vertical.png)

UNIVERSIDAD NACIONAL DE SAN CRISTÓBAL DE HUAMANGA  
FACULTAD DE INGENIERÍA DE MINAS, GEOLOGÍA Y CIVIL  
ESCUELA PROFESIONAL DE INGENIERÍA DE SISTEMAS  

**INFORME DE PRÁCTICAS PREPROFESIONALES**

**Migración incremental del sistema legado de créditos hacia Credix: arquitectura API–SPA multisucursal, especificación as-built y despliegue en la nube**

Presentado por:  
**Eber Cristian Sulca Paredes**  
Código de estudiante: **28192125**  
Correo institucional: eber.sulca.27@unsch.edu.pe  

Empresa / entidad receptora:  
**Inversiones Crediconfiable S.A.C.**  
Sistema: Credix (crédito personal / multisucursal)  
Ciudad: Ayacucho, Perú  

Asesor de la Escuela Profesional: **Mgtr. Richard Zapata Casaverde**  
Supervisor en la empresa: `[NOMBRE DEL SUPERVISOR]`  

Periodo de prácticas: `[DD/MM/AAAA]` – `[DD/MM/AAAA]`  
Lugar y fecha de presentación: **Ayacucho – Perú, 2026**  

---

# ÍNDICE GENERAL

*(En Word: Referencias → Tabla de contenido. Los números de página son orientativos hasta paginar el documento definitivo.)*

| Contenido | Pág. |
|-----------|------|
| Carátula | i |
| Índice general | ii |
| Índice de tablas | iv |
| Índice de figuras | v |
| Lista de abreviaturas | vi |
| Resumen | 1 |
| **CAPÍTULO I: INTRODUCCIÓN** | 3 |
| 1.1. Contexto de las prácticas | 3 |
| 1.2. Problema identificado | 5 |
| 1.3. Alcance | 8 |
| 1.4. Metodología de la práctica | 9 |
| **CAPÍTULO II: OBJETIVOS** | 11 |
| 2.1. Objetivo general | 11 |
| 2.2. Objetivos específicos | 11 |
| **CAPÍTULO III: MARCO TEÓRICO** | 12 |
| 3.1. Sistemas legados y modernización del software | 12 |
| 3.2. Patrón Strangler Fig | 13 |
| 3.3. Spec-Driven Development y especificaciones as-built (SSD) | 15 |
| 3.4. Arquitectura en capas y Clean Architecture | 16 |
| 3.5. ASP.NET MVC como plataforma legada | 17 |
| 3.6. .NET Minimal APIs, JWT y SQL Server | 18 |
| 3.7. React, TypeScript y Ant Design | 19 |
| 3.8. Multitenancy lógico y sistemas multisucursal | 20 |
| 3.9. Calidad del producto (ISO/IEC 25010) y usabilidad | 21 |
| 3.10. Ingeniería de requisitos (ISO/IEC/IEEE 29148) | 22 |
| 3.11. Despliegue en la nube: Azure y Cloudflare | 23 |
| 3.12. Contenedores Docker y CI/CD con GitHub | 24 |
| 3.13. Pruebas unitarias e integración | 25 |
| **CAPÍTULO IV: RESULTADOS DE LA PRÁCTICA** | 26 |
| 4.1. Análisis del sistema legado versus Credix moderno | 26 |
| 4.2. Cambio de stack tecnológico | 29 |
| 4.3. De lógica unisucursal a modelo multisucursal | 31 |
| 4.4. Evolución de la base de datos y contrato `usp_*` | 34 |
| 4.5. Estrategia Strangler Fig aplicada | 37 |
| 4.6. Catálogo SSD como fuente de verdad | 39 |
| 4.7. Arquitectura resultante Credito.Modern | 42 |
| 4.8. Product backlog y rebanadas migradas | 45 |
| 4.9. Despliegue: SPA en Cloudflare, API y BD en Azure | 47 |
| 4.10. Pruebas, calidad y endurecimiento | 49 |
| 4.11. Interfaz de usuario — capturas del sistema | 51 |
| 4.12. Arquitectura de despliegue y trazabilidad | 53 |
| **CAPÍTULO V: CONCLUSIONES** | 55 |
| **CAPÍTULO VI: RECOMENDACIONES** | 57 |
| 6.1. Recomendaciones | 57 |
| 6.2. Trabajos futuros | 58 |
| Referencias | 59 |
| Anexos | 63 |
| Anexo A. Comparativo legado / moderno por módulo | 63 |
| Anexo B. Mapa completo del catálogo SSD | 65 |
| Anexo C. Manual técnico (extracto) | 68 |
| Anexo D. Manual de usuario por rol (extracto) | 70 |
| Anexo E. Evidencias de repositorio, SQL y build | 72 |
| Anexo F. Declaración de originalidad | 74 |

---

# ÍNDICE DE TABLAS

| N.º | Título | Pág. |
|-----|--------|------|
| Tabla 1 | Comparativo legado versus Credix (visión general) | … |
| Tabla 2 | Stack tecnológico: antes y después | … |
| Tabla 3 | Modelo de datos y seguridad multisucursal | … |
| Tabla 4 | Scripts SQL versionados (muestra representativa) | … |
| Tabla 5 | Rebanadas Strangler y estado de migración | … |
| Tabla 6 | Catálogo SSD 00–20 (estado documental) | … |
| Tabla 7 | Capas de Credito.Modern y responsabilidades | … |
| Tabla 8 | Backlog por épica / módulo migrado | … |
| Tabla 9 | Recursos de despliegue (Cloudflare y Azure) | … |
| Tabla 10 | Problemas → objetivos → resultados | … |
| Tabla 11 | Comparativo detallado por módulo (Anexo A) | … |
| Tabla 12 | Catálogo completo SSD-00 a SSD-20 (Anexo B) | … |
| Tabla 13 | Perfiles de usuario y pantallas habituales (Anexo D) | … |

---

# ÍNDICE DE FIGURAS

| N.º | Título | Pág. |
|-----|--------|------|
| Figura 1 | Arquitectura Strangler (proxy, MVC, API, capas y SQL) | … |
| Figura 2 | Capas Credito.Modern (.NET) y dirección de dependencia | … |
| Figura 3 | Una base `CREDITO` y muchas oficinas (tenancy lógico) | … |
| Figura 4 | Pipeline CI/CD del piloto (GitHub Actions → GHCR / SPA) | … |
| Figura 5 | Pantalla de inicio de sesión Credix (captura piloto) | … |
| Figura 6 | Consulta de crédito — anatomía `/credito/consulta` | … |
| Figura 7 | Caja diario — anatomía `/caja/diario` | … |
| Figura 8 | Bóveda — anatomía `/tesoreria/boveda` | … |
| Figura 9 | Apariencia + Aprender CrediX (SSD-19 / SSD-20) | … |
| Figura 10 | Despliegue en la nube (Cloudflare / Vercel + Azure) | … |

*Archivos:* `practicas-preprofesionales/figuras/figura-01-…png` … `figura-10-….png`. La Figura 5 es captura real del piloto Cloudflare; las Figuras 1–4 y 10 son diagramas as-built alineados a `ARCHITECTURE.md` / Azure / Cloudflare; las Figuras 6–9 son esquemas estructurales del código SPA (complementar en Word con captura autenticada si el asesor lo pide).*

---

# LISTA DE ABREVIATURAS

| Sigla | Significado |
|-------|-------------|
| ACL | *Anti-Corruption Layer* (capa anticorruption) |
| API | *Application Programming Interface* |
| BL | *Business Logic* (capa de negocio del legado) |
| BRS / SRS | *Business / Software Requirements Specification* |
| CDN | *Content Delivery Network* |
| CI/CD | Integración y entrega continuas |
| CORS | *Cross-Origin Resource Sharing* |
| JWT | *JSON Web Token* |
| MVC | *Model–View–Controller* |
| OCR | *Optical Character Recognition* |
| OE | Objetivo específico |
| RDLC | Informes Report Definition Language Client (ReportViewer) |
| SPA | *Single-Page Application* |
| SQL | *Structured Query Language* |
| SSD | Spec as-built / catálogo Spec-Driven del proyecto Credix |
| UNSCH | Universidad Nacional de San Cristóbal de Huamanga |
| USP | Procedimiento almacenado (`usp_*`) |
| UX | *User Experience* |
| WCAG | *Web Content Accessibility Guidelines* |

---

# RESUMEN

El presente informe documenta las prácticas preprofesionales realizadas en **Inversiones Crediconfiable S.A.C.** (Ayacucho, Perú), orientadas a la **migración incremental** del sistema de créditos **Credix** desde una aplicación monolítica **ASP.NET MVC** hacia una plataforma moderna compuesta por: (a) una API en **.NET** con autenticación **JWT**; (b) una aplicación de página única (**SPA**) en **React**, **TypeScript** y **Ant Design**; (c) la misma base de datos transaccional **Microsoft SQL Server** (`CREDITO`); y (d) un esquema de despliegue con el frontend en **Cloudflare** y el backend junto a la base de datos en **Microsoft Azure**.

La estrategia metodológica central es el patrón ***Strangler Fig*** (Fowler, 2004/2024; Microsoft, 2024): un proxy intercepta las peticiones y las enruta hacia el sistema legado o hacia la plataforma nueva por **rebanadas funcionales**, evitando un reemplazo «big bang» que pondría en riesgo caja, desembolsos y cierres diarios. En paralelo se consolidó el modelo **multisucursal** —una sola base física, aislamiento lógico por `OficinaId` y claims JWT—, se versionaron cerca de **noventa scripts SQL** y se formalizó un catálogo de especificaciones **as-built (SSD 00–20)** como **fuente de verdad** del estado de migración, alineado a principios de ingeniería de requisitos (ISO/IEC/IEEE 29148:2018).

Los resultados incluyen la paridad operativa de autenticación, crédito, clientes, caja, bóveda/tesorería, informes y administración; mejoras de usabilidad (Apariencia, onboarding contextual con quince tips, consulta de crédito modernizada); endurecimiento de plataforma (CI, cabeceras, validación FE/BE); y un piloto reproducible en la nube (SPA en **Cloudflare Workers** y **Vercel**; API contenedor y Azure SQL en **Microsoft Azure**). Se concluye que la modernización incremental, gobernada por el contrato de datos (`usp_*`), reduce el riesgo operativo y eleva mantenibilidad y control multisucursal. El estado técnico documentado es de **candidato a go-live**, pendiente de smoke con datos reales de producción y de la firma de negocio para el retiro gradual del MVC.

*Palabras clave:* migración de software, Strangler Fig, sistemas legados, multisucursal, Spec-Driven Development, React, .NET, Azure, Cloudflare, crédito personal, ISO/IEC 25010.

---

# CAPÍTULO I: INTRODUCCIÓN

## 1.1. Contexto de las prácticas

Las organizaciones que dependen de software crítico de negocio enfrentan un dilema estructural: el sistema legado sostiene la operación cotidiana, pero su stack, su acoplamiento y su experiencia de usuario dificultan la evolución (Sommerville, 2016). En el sector de microfinanzas y crédito personal, ese dilema se agrava porque el software es, en la práctica, el **libro mayor operativo**: un error de un céntimo en un cobro o en una transferencia de bóveda no es un defecto cosmético, sino un incidente de caja.

**Inversiones Crediconfiable S.A.C.** opera el otorgamiento y la cobranza de créditos personales con una red de oficinas. La sede Central (Huamanga, marcada como oficina principal) fondea y consolida; las sucursales (por ejemplo Pichari, Huanta y Andahuaylas) operan su propia caja y bóveda. El núcleo histórico del producto —conocido operativamente como Credix / Credito— residía en una aplicación web **ASP.NET MVC**, con lógica repartida entre controladores, capa de negocio (BL) y un conjunto amplio de **procedimientos almacenados** en SQL Server.

Durante el periodo de prácticas preprofesionales, el practicante se insertó en el proyecto de modernización **Credito.Modern / Credix**, trabajando sobre la rama de desarrollo `Eber-migracion` del repositorio institucional. El mandato explícito de la empresa fue: **migrar sin detener la operación**; completar la visión **multisucursal**; renovar **frontend** y **backend**; preservar y fortalecer la **base de datos** como contrato de negocio; documentar el avance con especificaciones **SSD**; y dejar un **despliegue en la nube** reproducible (SPA en Cloudflare; API y SQL en Azure).

Este informe se elabora conforme a la estructura de prácticas de la Escuela Profesional de Ingeniería de Sistemas de la UNSCH y al formato tipográfico indicado (Arial 12, márgenes 3,5/2,5 cm, interlineado 1,5). La revisión teórica se apoya en fuentes académicas y normas internacionales verificables; los resultados se contrastan con la evidencia técnica del repositorio, el catálogo SSD y las entregas del periodo.

## 1.2. Problema identificado

A partir del diagnóstico del legado, de la operación multisucursal real y de las brechas de documentación, se identificaron los siguientes problemas:

**P1. Dependencia de un monolito MVC difícil de evolucionar.**  
La interfaz y parte de la orquestación estaban acopladas a patrones web de servidor (vistas Razor/CSHTML, postbacks, ReportViewer RDLC). Incorporar cambios de UX moderna, API pública o clientes móviles implicaba alto costo y riesgo de regresión (Sommerville, 2016; Bass et al., 2021).

**P2. Riesgo de un reemplazo total («big bang»).**  
Apagar el legado de un día para otro amenazaba cobros, desembolsos, cierres de caja y transferencias de bóveda. Se requería una estrategia de **coexistencia controlada** entre MVC y la nueva plataforma (Fowler, 2004/2024; Newman, 2015; Microsoft, 2024).

**P3. Lógica insuficientemente explicitada como multisucursal.**  
La empresa ya operaba en red, pero el software debía garantizar —de forma auditable— el aislamiento por oficina, roles por sede, fondeo Central→sucursal y remesa inversa, sin partir el ledger en una base por oficina.

**P4. Paridad frágil o incompleta en módulos críticos.**  
No bastaba «parecerse» al legado: saldos, cuotas, mora, permisos y transferencias debían respetar los mismos `usp_*`. Cualquier recálculo improvisado en C# o en el frontend era inaceptable para negocio y auditoría.

**P5. Experiencia de usuario por debajo de la operación actual.**  
Flujos sensibles (cobro, reprogramación, bóveda, consulta) carecían de densidad configurable, tema oscuro accesible, buscadores modernos u onboarding contextual; ello vulneraba heurísticas de usabilidad (Nielsen, 1994/2024) y atributos de calidad en uso (ISO/IEC 25010).

**P6. Déficit de especificación y de calidad de plataforma.**  
Sin un catálogo *as-built*, bitácora de desviaciones, CI y endurecimiento (headers, observabilidad, smoke), la migración no era trazable ni segura para cutover (ISO/IEC/IEEE 29148:2018; ISO/IEC/IEEE 14764:2022).

**P7. Despliegue en la nube pendiente de formalizar.**  
Se necesitaba un piloto con frontend estático en CDN/edge (Cloudflare) y backend contenedorizado con SQL administrado (Azure), documentado y reproducible.

## 1.3. Alcance

**Entra en el alcance de las prácticas y de este informe**

1. Migración por rebanadas de autenticación, menú, inicio, crédito, clientes, caja, bóveda/tesorería, informes, administración y maestros (ventas/almacén según menú vivo).  
2. Backend moderno: .NET Minimal APIs, capas Application / Infrastructure / Domain, JWT, validación transversal.  
3. Frontend SPA: React, TypeScript, Vite, Ant Design, design system Credix, Apariencia y onboarding contextual.  
4. Modelo multisucursal sobre una sola base `CREDITO`.  
5. Versionado de scripts SQL (`deploy/sql/`) y constitución «la BD es el contrato».  
6. Catálogo SSD 00–20, bitácora de desviaciones, hardening y CI.  
7. Despliegue documentado: SPA en Cloudflare; API (contenedor) y Azure SQL en Azure.  
8. Elaboración del presente informe académico-profesional.

**No entra**

1. El retiro total firmado del MVC en producción (pendiente de smoke con datos reales y decisión de negocio).  
2. La reescritura de la lógica monetaria fuera de los `usp_*` existentes.  
3. Una tesis experimental o un estudio empírico controlado; el documento es **informe de prácticas preprofesionales**.  
4. La clonación pixel a pixel de informes RDLC (se adoptó PDF tabular Credix con los mismos datos de negocio).

## 1.4. Metodología de la práctica

La práctica combinó ingeniería de software aplicada y documentación as-built, en este orden de trabajo:

1. **Diagnóstico del legado.** Revisión de controladores MVC, menú SQL, procedimientos `usp_*` y flujos de caja/crédito/bóveda.  
2. **Migración por rebanadas (Strangler Fig).** Cada módulo se implementó en API + SPA, se contrastó con el legado y se dejó el MVC vivo hasta smoke + OK de negocio (Fowler, 2004/2024; Microsoft, 2024).  
3. **Constitución de datos.** Ningún cálculo de cuota, mora o saldo se reinventó en C#; la API orquesta y valida; SQL permanece como contrato.  
4. **Especificación as-built (SSD).** Tras (o junto a) el código, se redactó el spec del módulo con alcance, API, seguridad, criterios y evidencia (ISO/IEC/IEEE 29148:2018).  
5. **Calidad continua.** Compilación, tests .NET, Vitest, scripts de smoke y endurecimiento de plataforma.  
6. **Piloto en la nube.** Publicación de la SPA en Cloudflare y de la API contenedorizada + Azure SQL en Azure, con variables fuera de Git.  
7. **Síntesis académica.** El presente informe articula problemas, marco teórico, resultados y recomendaciones.

Esta metodología es **iterativa e incremental**, no en cascada: cada rebanada cierra un ciclo análisis → implementación → verificación → documentación.

---

# CAPÍTULO II: OBJETIVOS

## 2.1. Objetivo general

Diseñar, implementar, documentar y desplegar la **migración incremental** del sistema Credix desde el monolito ASP.NET MVC hacia una arquitectura **API–SPA multisucursal**, preservando la paridad de negocio con el legado y elevando la calidad operativa, mediante el patrón **Strangler Fig** y un catálogo de especificaciones **SSD** como fuente de verdad.

## 2.2. Objetivos específicos

1. **OE1.** Analizar y contrastar el sistema legado y Credix moderno en arquitectura, stack, seguridad, UX y operación.  
2. **OE2.** Consolidar el modelo **multisucursal** (datos, JWT, menú, fondeo/remesa) sobre una sola base `CREDITO`.  
3. **OE3.** Implementar y estabilizar el **backend .NET** y el **frontend React/TypeScript**, con paridad monetaria vía `usp_*` y mejoras de usabilidad.  
4. **OE4.** Aplicar el patrón **Strangler Fig** (proxy, rebanadas, criterios de retiro del MVC).  
5. **OE5.** Formalizar el **catálogo SSD** y la bitácora de desviaciones como gobierno documental del avance.  
6. **OE6.** Documentar y operar el **despliegue en la nube**: SPA en Cloudflare; API y base de datos en Azure.  
7. **OE7.** Elaborar el presente informe conforme al formato institucional de la UNSCH.

---

# CAPÍTULO III: MARCO TEÓRICO

## 3.1. Sistemas legados y modernización del software

Sommerville (2016) define los *legacy systems* como sistemas de software antiguos que continúan siendo esenciales para el negocio, frecuentemente construidos con tecnologías obsoletas y degradados por años de mantenimiento correctivo y adaptativo. Las estrategias típicas frente a un legado son: desecharlo, continuar manteniéndolo, reingeniería o reemplazo. La elección depende del **valor de negocio** y de la **calidad técnica**.

Pressman y Maxim (2019) enfatizan que la evolución del software es inevitable: cambian requisitos, infraestructura, regulaciones y expectativas de usabilidad. En ese marco, modernizar un núcleo de créditos no es un proyecto cosmético, sino un proceso de ingeniería con gestión de riesgo, configuración y calidad. ISO/IEC/IEEE 14764:2022 detalla el proceso de mantenimiento del software —planificación, análisis de modificaciones, implementación, aceptación y disposición—, e incluye la migración a nuevos entornos como actividad que exige plan documentado, verificación y participación de usuarios (ISO/IEC/IEEE, 2022).

## 3.2. Patrón Strangler Fig

Fowler (2004; consolidado en 2024) introduce la metáfora de la *strangler fig* (higuera estranguladora): una enredadera que crece alrededor de un árbol huésped hasta sustituirlo. Aplicada al software, la idea es construir lo nuevo **alrededor** del legado, trasladar comportamiento por partes y retirar el sistema antiguo cuando ya no aporte valor. Frente al reemplazo total, el strangler reduce riesgo, entrega valor temprano y permite aprender durante la migración.

Microsoft (2024), en el Azure Architecture Center, formaliza el patrón: una **fachada o proxy** intercepta peticiones; inicialmente la mayoría van al legado; con cada iteración se desvía más tráfico al sistema nuevo; al final se decommissiona el legado y, opcionalmente, se elimina la fachada. Newman (2015) sitúa el *Strangler Pattern* en la descomposición de monolitos; AWS Prescriptive Guidance resume el ciclo en transformar, coexistir y eliminar. Estas fuentes convergen: **modernizar sin big bang**.

## 3.3. Spec-Driven Development y especificaciones as-built (SSD)

La ingeniería de requisitos exige artefactos especificados, verificables y trazables (ISO/IEC/IEEE 29148:2018; Nuseibeh y Easterbrook, 2000). En la práctica reciente, el *Spec-Driven Development* (SDD) trata la especificación como **contrato versionado** junto al código: los cambios no triviales originan o actualizan una especificación; cuando especificación y artefacto divergen, se resuelve explicitando el contrato.

En Credix, el catálogo **SSD** adopta un enfoque **as-built**: las especificaciones se redactan a partir del avance real (no se inventan fechas previas al código), con propósito, actores, contrato de datos, API, seguridad, criterios de aceptación y evidencia. El índice `docs/ssd/` y `DOCUMENTACION.md` convierten ese catálogo en la **única fuente de verdad** operativa del estado de migración, complementada por la bitácora de desviaciones. Los cambios posteriores se abren con Spec Kit (constitución → spec → plan → tasks) sin fingir que el as-built fue escrito «antes» del código.

## 3.4. Arquitectura en capas y Clean Architecture

Bass, Clements y Kazman (2021) sostienen que la arquitectura es el vehículo para razonar sobre atributos de calidad (modificabilidad, seguridad, testabilidad, usabilidad) bajo restricciones del negocio. Robert C. Martin (2017) populariza *Clean Architecture*: las dependencias apuntan hacia el dominio; la infraestructura es reemplazable; los detalles (UI, BD, frameworks) no dictan las reglas de negocio.

Credito.Modern organiza **Domain → Application → Infrastructure → Api**, con la SPA como cliente HTTP. La decisión deliberada de mantener la lógica monetaria en SQL (`usp_*`) protege el ledger: el código moderno **orquesta y valida**, pero no inventa cuotas ni saldos. Ello se combina con una *Anti-Corruption Layer* (Evans, 2003; Microsoft, n.d.): la API traduce errores a `ProblemDetails`, aplica guards de oficina/JWT y evita que el frontend consuma semánticas crudas del legado.

## 3.5. ASP.NET MVC como plataforma legada

El patrón *Model–View–Controller* separa datos, presentación y control de flujo en aplicaciones web. La plataforma **ASP.NET MVC** de Microsoft materializó ese patrón con controladores C#, vistas Razor (`.cshtml`), filtros de autorización y un pipeline de servidor que renderiza HTML en cada petición. El sistema legado Credito/Credix utiliza ese enfoque, más informes **RDLC** vía ReportViewer.

Sus fortalezas históricas —rapidez de desarrollo de formularios, integración natural con IIS y cercanía a SQL— sostuvieron años de operación. Sus límites actuales son estructurales: (a) acoplamiento UI–servidor que dificulta una API estable para múltiples clientes; (b) fricción para UX responsive y densidades configurables; (c) costo alto de evolución concurrente (móvil, OCR, temas). Por ello el legado se trata como **sistema a estrangular**, no como plataforma a extender indefinidamente (Sommerville, 2016; Fowler, 2004/2024).

## 3.6. .NET Minimal APIs, JWT y SQL Server

La API moderna se implementa con **.NET** Minimal APIs: endpoints ligeros, inyección de dependencias, middlewares y políticas de autorización. La autenticación se basa en **JWT** (*JSON Web Token*): un *access token* de corta vida y un *refresh token* para renovación, con claims de usuario, oficina activa y roles. El acceso a datos emplea **Dapper** / SqlClient sobre **Microsoft SQL Server**, invocando procedimientos `usp_*` en lugar de ORM que reescriban reglas de negocio.

El reloj de negocio permanece en `CREDITO.usp_FechaBD`, preservando la paridad temporal con el legado (cierres, mora y reportes usan la misma «fecha del sistema»). Los errores se exponen como `ProblemDetails` (RFC 7807), facilitando mensajes consistentes en la SPA. Esta combinación —Minimal APIs + JWT + SQL contract— es el corazón técnico de Credito.Modern.

## 3.7. React, TypeScript y Ant Design

**React** es una biblioteca de interfaz basada en componentes y estado declarativo; permite componer pantallas densas (consulta de crédito, caja, bóveda) sin recargar el documento completo. **TypeScript** añade tipado estático a JavaScript, reduciendo errores en contratos FE/BE y en formularios. **Ant Design** aporta un design system empresarial (tablas, formularios, layouts, temas) adecuado a software de operaciones.

Credix construye la SPA con **Vite** (herramienta de build rápida), **React Query** para datos asíncronos y caché, y tokens CSS `--credix-*` para tema claro/oscuro. La accesibilidad de contraste se alinea a **WCAG 2.2** nivel AA (W3C, 2023), en particular en el modo oscuro (SSD-19). El onboarding contextual (SSD-20) usa revelaciones bajo demanda (*pull*), no mascaras que bloqueen la pantalla.

## 3.8. Multitenancy lógico y sistemas multisucursal

El *multitenancy* puede implementarse con aislamiento físico (una BD por inquilino) o lógico (filas/esquemas compartidos con filtros de seguridad). Credix eligió **tenancy lógico**: una sola base `CREDITO`; la sucursal es una fila de `MAESTRO.Oficina`; el aislamiento operativo usa `OficinaId`, `UsuarioOficina` y claims JWT. Central (`IndPrincipal`) fondea y ve la red; las sucursales operan su caja/bóveda sin fragmentar el ledger.

Esta decisión evita reconciliaciones nocturnas entre bases y mantiene un único libro mayor, coherente con la constitución del proyecto (ARCHITECTURE.md). El riesgo —fugas de datos entre oficinas— se mitiga con guards en Application, menú SQL por rol/oficina y denegación explícita (p. ej. 403 a sucursal en consolidado de red).

## 3.9. Calidad del producto (ISO/IEC 25010) y usabilidad

ISO/IEC 25010 (2011; edición de producto 2023) define un modelo de calidad del producto (idoneidad funcional, eficiencia, compatibilidad, capacidad de interacción/usabilidad, fiabilidad, seguridad, mantenibilidad, flexibilidad, entre otras). En la migración Credix, la **idoneidad funcional** se traduce en paridad de reglas; la **seguridad**, en JWT y guards; la **mantenibilidad**, en capas y tests; la **usabilidad**, en Apariencia, consulta modernizada y onboarding contextual (SSD-19, SSD-20).

Nielsen (1994/2024) propone diez heurísticas; resultan especialmente relevantes: visibilidad del estado del sistema, prevención de errores, consistencia y estándares, y reconocimiento antes que recuerdo. El checklist «Aprender CrediX» y los tips por módulo operativizan esas heurísticas sin sobrecargar al usuario experto.

## 3.10. Ingeniería de requisitos (ISO/IEC/IEEE 29148)

ISO/IEC/IEEE 29148:2018 especifica procesos e ítems de información de requisitos (BRS, StRS, SyRS, SRS), características de requisitos bien formados (completos, consistentes, verificables, trazables) y guías de contenido. Aunque el SSD Credix no es un SRS formal de proyecto *greenfield*, **adapta** la disciplina de especificación verificable al contexto de migración: cada módulo declara alcance, contrato, API, seguridad, criterios y evidencia, evitando que el conocimiento viva solo en la cabeza del desarrollador.

## 3.11. Despliegue en la nube: Azure y Cloudflare

**Microsoft Azure** ofrece App Service (hospedaje de API, inclusive contenedores Linux) y Azure SQL Database (instancia administrada con respaldos y escalado por DTU/vCore). **Cloudflare** ofrece Workers con assets (y Pages) para SPA; en el piloto Credix también se usa **Vercel** como origen SPA paralelo. Ambos frontends apuntan a la misma API Azure vía `VITE_API_BASE_URL`.

Separar el frontend (edge/CDN) del backend (región cercana a SQL) es un patrón habitual de aplicaciones web modernas: los assets se sirven desde el borde; las mutaciones de negocio pasan por la API con CORS controlado. El piloto documenta recursos reales (`AZURE-PILOTO-BASIC.md`; `CLOUDFLARE-PAGES.md`), con secretos solo en App Settings.

## 3.12. Contenedores Docker y CI/CD con GitHub

**Docker** empaqueta la API con el runtime .NET y dependencias del sistema operativo (por ejemplo Tesseract para OCR de vouchers de medios digitales). La imagen se publica en **GHCR** (GitHub Container Registry). **GitHub Actions** automatiza calidad (build/test) y publicación de imagen, reduciendo el «funciona en mi máquina».

El control de versiones en GitHub sostiene trazabilidad de commits, revisiones y despliegues, requisito implícito de un strangler auditable y alineado al proceso de mantenimiento (ISO/IEC/IEEE 14764:2022). Los secretos de producción no viven en el repositorio: se inyectan en Azure App Service / Cloudflare.

## 3.13. Pruebas unitarias e integración

Sommerville (2016) distingue pruebas unitarias, de componentes, de sistema y de aceptación. En Credix: batería .NET (`Credito.Modern.Tests`) orientada a endpoints y contratos; pruebas **Vitest** en la SPA (validación de login, permisos, guía contextual, apariencia); y scripts PowerShell de smoke (`smoke-local-api.ps1`, `smoke-strangler-proxy.ps1`) que ejercitan la API local y el enrutamiento del proxy.

Las pruebas automatizadas **no sustituyen** el smoke de negocio con datos reales (caja, remesa, consulta), pero reducen regresiones en cada rebanada y documentan criterios de aceptación ejecutables, coherentes con la calidad del producto (ISO/IEC 25010).

---

# CAPÍTULO IV: RESULTADOS DE LA PRÁCTICA

## 4.1. Análisis del sistema legado versus Credix moderno

El contraste entre el sistema legado y Credix moderno no es solo tecnológico: cambia la forma de entregar valor (rebanadas), de aislar sedes (multisucursal explícito), de documentar (SSD) y de operar (nube).

**Tabla 1.** Comparativo legado versus Credix (visión general)

| Dimensión | Sistema legado | Credix moderno |
|-----------|----------------|----------------|
| Presentación | ASP.NET MVC (vistas servidor) | SPA React + TypeScript + Ant Design |
| Informes | ReportViewer RDLC | PDF/CSV/JSON tabular Credix (QuestPDF) |
| API | Acoplada a controladores/vistas | Minimal APIs `/api/v1/*` |
| Autenticación | Sesión MVC | JWT access/refresh; WebAuthn opcional |
| Autorización | Roles + menú SQL | Roles + `ruta` SPA + `EXACT_MENU_ROUTES` |
| Multisucursal | Implícita / parcial | Explícita: `OficinaId` + JWT + guards |
| UX | Densidad fija | Apariencia, tema AA, onboarding SSD-20 |
| Hosting típico | IIS / on-prem | Cloudflare (SPA) + Azure (API/SQL) |
| Documentación | Dispersa | SSD 00–20 + bitácora + manuales |
| Estrategia de cambio | Parches en monolito | Strangler Fig por rebanadas |

*Nota.* Elaboración propia a partir del as-built Credito.Modern y docs/ARCHITECTURE.md (2026).

**Figura 1.** Arquitectura Strangler (proxy, MVC, API, capas y SQL).  
*Nota.* Elaboración propia a partir de `docs/ARCHITECTURE.md` (as-built 2026-11-18). Archivo: `figuras/figura-01-strangler.png`.

```
┌─────────────────────────────────────────────────────────────┐
│  Usuario (navegador)                                        │
│  Credito.Modern.Web  (React + Vite + Ant Design)            │
│  base /app/  · JWT en memoria/storage                       │
└───────────────┬─────────────────────────────▲───────────────┘
                │ HTTPS /api/v1/*               │ (opcional RDLC)
                ▼                               │
┌───────────────────────────────┐   ┌──────────┴──────────────┐
│  Proxy strangler (nginx/IIS)  │   │  MVC legado Credito/Web │
│  /api/v1,/health → API        │   │  hasta cutover firmado  │
│  /app/ → SPA                  │   └─────────────────────────┘
│  resto → MVC                  │
└───────────────┬───────────────┘
                ▼
┌─────────────────────────────────────────────────────────────┐
│  Credito.Modern.Api  (.NET Minimal APIs + JWT)              │
│  Policies: CreditoUser, roles MAESTRO                       │
└───────────────┬─────────────────────────────────────────────┘
                │
    ┌───────────┼───────────┬────────────────┐
    ▼           ▼           ▼                ▼
 Application  Infra      Domain         SQL Server CREDITO
 Validation   Dapper     (contratos)    usp_* / tablas
 services     SqlClient                 usp_FechaBD
```

## 4.2. Cambio de stack tecnológico

**Tabla 2.** Stack tecnológico: antes y después

| Capa | Antes (legado) | Después (Credix) |
|------|----------------|------------------|
| UI | Razor/CSHTML, postbacks | React 18+, Vite, Ant Design |
| Estado cliente | ViewState / sesión | React Query (TanStack) + estado local |
| Backend | ASP.NET MVC + BL | .NET Minimal APIs + Application / Infrastructure / Domain |
| Contratos HTTP | Acciones MVC | REST `/api/v1/*` + JWT |
| Datos | SQL Server + `usp_*` | **Misma** SQL Server + `usp_*` (+ scripts versionados) |
| Informes | RDLC | QuestPDF / CSV / JSON (+ RDLC opcional) |
| Auth | Forms/session | JWT; huella WebAuthn opcional |
| FE hosting | IIS | Cloudflare Workers/Assets y/o Vercel |
| BE/BD hosting | On-prem / IIS | Azure App Service (contenedor) + Azure SQL |

*Nota.* Elaboración propia a partir de ARCHITECTURE.md y el stack documentado del repositorio (2026).

**Figura 2.** Capas Credito.Modern (.NET) y dirección de dependencia.  
*Nota.* Elaboración propia a partir de `ARCHITECTURE.md` §2. Archivo: `figuras/figura-02-capas.png`.

```
Credito.Modern.Web (SPA)  ──HTTPS+JWT──►  Credito.Modern.Api
                                              │
                     Api → Application → Domain
                              ▲
                     Infrastructure (Dapper / usp_*)
                              │
                       SQL Server CREDITO
```

Dependencias: **Api → Application → Domain**; Infrastructure **implementa** Application; la Web es cliente HTTP, no una capa del proceso .NET. Cumple **OE1** y **OE3**.

## 4.3. De lógica unisucursal a modelo multisucursal

La decisión arquitectónica documentada (2026-10-24) es inequívoca: **una sola base `CREDITO`**. La sucursal no es un servidor ni un esquema aislado que se reconcilia de noche.

**Tabla 3.** Modelo de datos y seguridad multisucursal

| Elemento | Función |
|----------|---------|
| `MAESTRO.Oficina` | Catálogo de sedes; `IndPrincipal` = Central (Huamanga) |
| `UsuarioOficina` | Asignación usuario ↔ sede |
| `UsuarioRol` / `RolMenu` | Capacidades y menú por oficina (`usp_MenuLst`) |
| `OficinaId` en crédito, caja, bóveda | Aislamiento de filas operativas |
| Claims JWT `vendix:oficina_id` (+ `vendix:usuario_id`, `vendix:usuario_oficina_id`) | Verdad de sesión en API |
| `CajaCreditoWriteGuards` | Escritura: oficina del cuerpo = claim JWT |
| Fondeo / remesa | Liquidez Central ↔ sucursal (`usp_TransferirBoveda`) |
| Tablero Red / consolidado | Solo Central; sucursal recibe **403** |

*Nota.* Elaboración propia a partir de ARCHITECTURE.md §3 (OficinaId, JWT, guards) (2026).

**Figura 3.** Una base `CREDITO` y muchas oficinas (tenancy lógico).  
*Nota.* Elaboración propia a partir de `ARCHITECTURE.md` §3.1. Archivo: `figuras/figura-03-multisucursal.png`.

```
                    ┌──────────────────────────┐
                    │ SQL Server · base CREDITO│
                    │ (un solo ledger físico)  │
                    └────────────┬─────────────┘
         ┌───────────┬───────────┼───────────┬───────────┐
         ▼           ▼           ▼           ▼
  Central Huamanga  Huanta     Pichari   Andahuaylas
  (IndPrincipal)   caja/bóveda caja/bóveda caja/bóveda
  Tablero Red      JWT sede    JWT sede   JWT sede
  fondea red       menú acot.  menú acot. menú acot.
```

Perfiles operativos (síntesis del manual por rol): gestor/analista, cajero, aprobador, encargado de sede y administrador de red. Cada uno ve menú y datos acotados a su alcance; el dinero se calcula por suma de cuotas (céntimo a céntimo) en SQL. Cumple **OE2**.

## 4.4. Evolución de la base de datos y contrato `usp_*`

Constitución no negociable del proyecto: **el C# no inventa cuota, mora ni saldo**. La API valida entradas, traduce errores y aplica seguridad; el cálculo vive en procedimientos almacenados.

Se versionaron **87 scripts** en `deploy/sql/` (mora postergada, prendario, condonación, huella WebAuthn, claves PBKDF2, índices de consulta, menú SQL, mapeos de bóveda, etc.). Existe snapshot de esquema en `db/schema/`. Toda desviación relevante se registra en `BITACORA-DESVIACIONES.md`.

**Tabla 4.** Scripts SQL versionados (muestra representativa)

| Script (ejemplo) | Propósito |
|------------------|-----------|
| `2026-06-credito-mora-postergada.sql` | Mora postergada |
| `2026-09-01-prendario-modulo.sql` | Módulo prendario |
| `2026-09-10-credito-condonacion.sql` | Condonación |
| `2026-09-10-usuario-clave-pbkdf2.sql` | Hash de claves |
| `2026-10-07-usp-morosidad-empresa.sql` | Morosos empresa |
| `2026-12-02-usuario-huella.sql` | WebAuthn (huella) |
| Scripts de menú / roles 2026-11 | Multisucursal y RolMenu |

*Nota.* Elaboración propia a partir de scripts en Credito/modern/sql/ (muestra 2026).

## 4.5. Estrategia Strangler Fig aplicada

**Tabla 5.** Rebanadas Strangler y estado de migración

| Rebanada | Rutas modernas | Estado |
|----------|----------------|--------|
| Auth / menú / inicio | `/login`, `/inicio`, `/api/v1/auth/*` | Hecho (candidato go-live) |
| Crédito | `/credito/*` | Hecho |
| Clientes | `/clientes` | Hecho |
| Caja | `/caja/*` | Hecho |
| Bóveda | `/tesoreria/boveda` | Hecho |
| Informes / reportes | `/informes/*`, `/reportes/*` | Hecho (RDLC opcional) |
| Admin / maestros | `/admin/*`, `/maestros/*` | Hecho |
| Ventas / almacén | `/ventas/*`, `/almacen/*` | SPA hecha; menú según oficina |
| Cutover productivo | SSD-00 | Parcial: no firmado |

*Nota.* Elaboración propia a partir de ARCHITECTURE.md §4 y el catálogo SSD (2026).

Regla de retiro: una ruta MVC solo se apaga cuando la rebanada moderna pasa smoke funcional, seguridad y validación de negocio (`STRANGLER-MIGRATION.md`, SSD-00). Cumple **OE4**.

## 4.6. Catálogo SSD como fuente de verdad

**Tabla 6.** Catálogo SSD 00–20 (estado documental)

| Id | Tema | Estado |
|----|------|--------|
| SSD-00 | Cutover y strangler | Parcial (corte no ejecutado) |
| SSD-01 | Auth, menú, inicio | As-built / código hecho |
| SSD-02 | Crédito | As-built / código hecho |
| SSD-03 | Caja | As-built / código hecho |
| SSD-04 | Bóveda | As-built / código hecho |
| SSD-05 | Clientes | As-built / código hecho |
| SSD-06 | Prendario + WhatsApp | As-built / código hecho |
| SSD-07 | Informes y reportes | As-built / código hecho |
| SSD-08 | Admin / seguridad | As-built / código hecho |
| SSD-09 | Maestros | As-built / código hecho |
| SSD-10 | Ventas | As-built (SPA; menú según sede) |
| SSD-11 | Almacén | As-built (SPA; menú según sede) |
| SSD-12 | Validación FE/BE | As-built / código hecho |
| SSD-13 | Experiencia operativa + red | Spec de cambio |
| SSD-14 | Comunicados y agenda | As-built |
| SSD-15 | Shell móvil | As-built |
| SSD-16 | Lecciones Facturador Smart | Spec de cambio |
| SSD-17 | Estructura contemporánea | Change / Spec Kit |
| SSD-18 | Flujos por módulo | As-built |
| SSD-19 | Color / Apariencia | As-built |
| SSD-20 | Onboarding contextual (15 tips) | As-built |

*Nota.* Elaboración propia a partir de docs/ssd/README.md (catálogo SSD 00–20, 2026).

El índice navegable está en `docs/DOCUMENTACION.md` y el mapa detallado en el Anexo B. Cada SSD incluye criterios de aceptación; las casillas `[ ]` representan evidencia de smoke, no huecos de especificación. Cumple **OE5**.

## 4.7. Arquitectura resultante Credito.Modern

**Tabla 7.** Capas de Credito.Modern y responsabilidades

| Proyecto | Responsabilidad |
|----------|-----------------|
| `Credito.Modern.Web` | SPA React/TS (Vite, Ant Design, design system Credix) |
| `Credito.Modern.Api` | Minimal APIs, JWT, ProblemDetails, CORS, rate limit |
| `Credito.Modern.Application` | Casos de uso, DTOs, Validation (SSD-12) |
| `Credito.Modern.Infrastructure` | Dapper, SQL, OCR, integraciones |
| `Credito.Modern.Domain` | Contratos e invariantes de dominio |
| `Credito.Modern.Tests` | Pruebas de endpoints y contratos |

*Nota.* Elaboración propia a partir de la solución Credito.Modern (.sln) y ARCHITECTURE.md (2026).

La Figura 2 (§4.2) detalla la dirección de dependencia. Infrastructure y Api son detalles reemplazables respecto del dominio (Martin, 2017; Bass et al., 2021); la constitución monetaria permanece en SQL.

## 4.8. Product backlog y rebanadas migradas

**Tabla 8.** Backlog por épica / módulo migrado

| Épica | Entregables principales |
|-------|-------------------------|
| Auth / inicio | Login JWT, huella, menú, tableros, Tablero Red |
| Crédito | Consulta, nuevo, simulador, aprobar, tareas, gestión, PDF |
| Caja | Diario, cobro campo, saldos, chica, verificar |
| Bóveda | Medios, transferencias, fondeo/remesa, cierre |
| Clientes | Búsqueda, ficha, geolocalización, estados |
| Informes | Hub, morosos, cierre gerencial, exportaciones |
| UX plataforma | Apariencia, SSD-20, consulta sin legacy, login autofill |
| Nube | Cloudflare SPA, Azure API contenedor, Azure SQL |

*Nota.* Elaboración propia a partir del backlog/módulos migrados documentados en SSD y bitácora (2026).

La priorización siguió el valor operativo (caja/crédito/bóveda primero) y el strangler (coexistencia antes que retiro).

## 4.9. Despliegue: SPA en Cloudflare, API y BD en Azure

**Tabla 9.** Recursos de despliegue (piloto documentado 2026-11)

| Recurso | Plataforma | Identificador / nota |
|---------|------------|----------------------|
| SPA (Cloudflare) | Workers + Assets | `https://credito-personal.sulcaparedescristian.workers.dev` |
| SPA (Vercel) | Vercel | `https://credito-personal.vercel.app` (canónico paralelo) |
| API | Azure App Service (Linux B1, contenedor) | `api-credito-ocr` · `…westcentralus-01.azurewebsites.net` |
| Imagen | GHCR | `ghcr.io/spec74/credito-api:basic` (Tesseract OCR) |
| BD | Azure SQL | `sql-credito-basic.database.windows.net` / DB `CREDITO` (DTU Basic) |
| CI | GitHub Actions | `credito-modern-quality.yml` · `publish-api-container.yml` |
| Grupo recursos | Azure | `rg-credito-basic` (West Central US / SQL Central US) |

*Nota.* Elaboración propia a partir de AZURE-PILOTO-BASIC.md y CLOUDFLARE-PAGES.md (piloto 2026-11).

**Figura 4.** Pipeline CI/CD del piloto Credix.  
*Nota.* Elaboración propia a partir de `AZURE-PILOTO-BASIC.md` y workflows `.github/workflows/`. Archivo: `figuras/figura-04-cicd.png`.

```
GitHub (Eber-migracion)
   │
   ├─► Actions quality ──► build/test .NET + Vite/Vitest
   │
   ├─► publish-api-container ──► GHCR :basic ──► Azure App Service api-credito-ocr
   │                                                    │
   │                                                    └─► Azure SQL CREDITO
   │
   └─► Build SPA (VITE_API_BASE_URL=/api/v1)
            ├─► Cloudflare Workers+Assets
            └─► Vercel
```

Variables críticas (App Settings, nunca en Git): `CreditoDatabase__ConnectionString`, `Jwt__SigningKey`, `BrowserCors__AllowedOrigins__*` (ambos orígenes SPA), `Hosting__AllowDevToken=false`, `WEBSITES_PORT=8080`. Cumple **OE6**.

## 4.10. Pruebas, calidad y endurecimiento

1. Compilación de solución .NET y build Vite de la SPA.  
2. Suite `Credito.Modern.Tests` (**1083/1083** OK el 2026-12-03; ≈920 `[Fact]`/`[Theory]` + teorías expandidas). Vitest SPA: **345/345** OK (tras alinear 5 tests al as-built).  
3. Vitest: login, permisos, guía contextual, apariencia.  
4. Smoke: `smoke-local-api.ps1`, `smoke-strangler-proxy.ps1`.  
5. Hardening: rate limit de login, mensajes 401 genéricos, headers de seguridad, ACL de menú, WCAG 2.2 AA en oscuro (SSD-19).  
6. Validación transversal FE/BE (SSD-12): reglas en Application y `formRules.ts` antes de invocar `usp_*`.

Estos controles reducen regresiones por rebanada; el go-live sigue exigiendo smoke con datos reales de producción (SSD-00).

## 4.11. Interfaz de usuario — figuras del sistema

Insertar en Word los PNG de `practicas-preprofesionales/figuras/`.

**Figura 5.** Pantalla de inicio de sesión Credix (piloto Cloudflare): marca CrediConfiable, usuario/contraseña, selector de oficina, «Recordarme», tema claro/oscuro.  
*Nota.* Captura real de `https://credito-personal.sulcaparedescristian.workers.dev/login` (2026-12-02). Archivo: `figuras/figura-05-login-credix.png`.

**Figura 6.** Consulta de crédito — anatomía de `/credito/consulta`: barra de cliente, panel del crédito, toolbar de acciones/impresos, pestañas **Plan de pago / Gestión / Movimientos** (código `ConsultaCreditoPage.tsx`).  
*Nota.* Esquema estructural as-built a partir del código SPA. Archivo: `figuras/figura-06-consulta-credito.png`.

**Figura 7.** Caja diario — anatomía de `/caja/diario`: sesión de caja, stats de saldos y pestañas **Cobranzas / Desembolsos / Egreso·Ingreso / Arqueo** (`CajaDiarioPage.tsx`).  
*Nota.* Esquema estructural as-built a partir del código SPA. Archivo: `figuras/figura-07-caja-diario.png`.

**Figura 8.** Bóveda — anatomía de `/tesoreria/boveda`: stats de liquidez, panel de efectivo/medios, operaciones e historial (`BovedaPage.tsx`).  
*Nota.* Esquema estructural as-built a partir del código SPA. Archivo: `figuras/figura-08-boveda.png`.

**Figura 9.** Apariencia + Aprender CrediX: menú, tema, densidad, vista de inicio, ancho y checklist de 15 tips (SSD-19 / SSD-20; `AparienciaPage.tsx`).  
*Nota.* Esquema estructural as-built a partir del código SPA. Archivo: `figuras/figura-09-apariencia-onboarding.png`.

Estas figuras acreditan usabilidad y el contraste con el legado MVC (Nielsen, 1994/2024; ISO/IEC 25010). Si el asesor exige capturas autenticadas de 6–9, sustituir los esquemas por pantallazos de la misma sesión piloto (misma URL y menú vivo).

## 4.12. Arquitectura de despliegue y trazabilidad

**Figura 10.** Despliegue en la nube (piloto documentado).  
*Nota.* Elaboración propia a partir de `AZURE-PILOTO-BASIC.md` y `CLOUDFLARE-PAGES.md`. Archivo: `figuras/figura-10-despliegue-nube.png`.

```
[Usuarios]
    │
    ├─► SPA Cloudflare  …… workers.dev
    ├─► SPA Vercel     …… vercel.app
    │         │  HTTPS + VITE_API_BASE_URL
    │         └─► Azure App Service api-credito-ocr (GHCR + OCR)
    │                    │
    │                    └─► Azure SQL sql-credito-basic / CREDITO
    │
    └─► (hasta cutover) Proxy strangler → MVC legado / RDLC
```

**Tabla 10.** Problemas → objetivos → resultados

| Problema | Objetivo | Resultado principal |
|----------|----------|---------------------|
| P1 Monolito | OE3 | API + SPA en capas (Fig. 1–2) |
| P2 Big bang | OE4 | Proxy strangler y rebanadas |
| P3 Unisucursal | OE2 | JWT + OficinaId + fondeo/remesa (Fig. 3) |
| P4 Paridad | OE3 | Constitución `usp_*` (87 scripts) |
| P5 UX | OE3 | Apariencia + SSD-20 + consulta (Fig. 5–9) |
| P6 Specs | OE5 | SSD 00–20 + bitácora |
| P7 Nube | OE6 | Cloudflare/Vercel + Azure (Fig. 4, 10) |

*Nota.* Elaboración propia a partir de los objetivos del informe y resultados as-built (2026).

La elaboración del informe cumple **OE7**.

---

# CAPÍTULO V: CONCLUSIONES

1. Se ejecutó una migración incremental del núcleo Credix desde ASP.NET MVC hacia una arquitectura **API–SPA**, sin abandonar el contrato transaccional SQL Server.  
2. El patrón **Strangler Fig** permitió coexistencia controlada con el legado y redujo el riesgo frente a un reemplazo big bang.  
3. El modelo **multisucursal** quedó explicitado en datos, seguridad JWT y operación Central↔sucursal sobre **una** base `CREDITO`.  
4. El cambio de **stack** (React/TypeScript/.NET; SPA en Cloudflare/Vercel; API/SQL en Azure) modernizó la entrega de UI y el hospedaje, manteniendo paridad de negocio.  
5. El catálogo **SSD 00–20** funciona como fuente de verdad as-built, alineada a la disciplina de especificación (ISO/IEC/IEEE 29148).  
6. El despliegue piloto (**Cloudflare Workers + Vercel** para SPA; **Azure** App Service contenedor + Azure SQL) es reproducible y documentado.  
7. Persisten pendientes propios de un strangler vivo: **smoke con datos reales de producción** y **firma de negocio** para retirar el MVC por rebanadas (SSD-00).

En conjunto, los objetivos específicos OE1–OE7 se cumplen en el ámbito técnico del repositorio y del piloto; el go-live productivo permanece como decisión formal de la empresa.

---

# CAPÍTULO VI: RECOMENDACIONES

## 6.1. Recomendaciones

1. Ejecutar el checklist de cutover (SSD-00) con oficina piloto, smoke de login/caja/crédito/bóveda/informe y plan de rollback.  
2. Aplicar en Azure todos los scripts `deploy/sql/` aún no desplegados antes de confiar plenamente en producción.  
3. Retirar el MVC solo módulo por módulo, con firma explícita de negocio.  
4. Capacitar a cajeros, encargados y aprobadores con el manual por rol.  
5. Mantener SSD y bitácora actualizados en cada entrega (evitar documentación zombie).  
6. Ampliar pruebas E2E (p. ej. Playwright) a cobro, remesa y consulta.  
7. Medir calidad en uso post go-live: tiempo de cobro, incidencias de descuadre, tickets de medios digitales (ISO/IEC 25010).

## 6.2. Trabajos futuros

1. Cutover Corte A (API+proxy) y Corte B (SPA) en preprod/producción.  
2. Fortalecer escenarios offline / cola de cobros en sedes con enlace inestable.  
3. Evaluar BFF / cookies httpOnly para tokens cuando el visor de PDF lo permita.  
4. Extender onboarding contextual a más flujos según roles.  
5. Continuar la modernización UX de módulos aún con deuda visual, sin romper paridad.  
6. Implementar o archivar los specs de cambio SSD-13 y SSD-16 según prioridad de negocio.

---

# REFERENCIAS

*(En Word: interlineado sencillo y sangría francesa.)*

Amazon Web Services. (n.d.). *Strangler fig pattern*. AWS Prescriptive Guidance. https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html

Bass, L., Clements, P., & Kazman, R. (2021). *Software architecture in practice* (4.ª ed.). Addison-Wesley Professional.

Evans, E. (2003). *Domain-driven design: Tackling complexity in the heart of software*. Addison-Wesley Professional.

Fowler, M. (2004/2024). *Strangler Fig Application*. https://martinfowler.com/bliki/StranglerFigApplication.html

ISO/IEC. (2011). *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — System and software quality models* (ISO/IEC 25010:2011). International Organization for Standardization.

ISO/IEC. (2023). *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model* (ISO/IEC 25010:2023). International Organization for Standardization. https://www.iso.org/standard/78176.html

ISO/IEC/IEEE. (2018). *Systems and software engineering — Life cycle processes — Requirements engineering* (ISO/IEC/IEEE 29148:2018). International Organization for Standardization. https://www.iso.org/standard/72089.html

ISO/IEC/IEEE. (2022). *Software engineering — Software life cycle processes — Maintenance* (ISO/IEC/IEEE 14764:2022). International Organization for Standardization. https://www.iso.org/standard/80710.html

Martin, R. C. (2017). *Clean architecture: A craftsman’s guide to software structure and design*. Prentice Hall.

Microsoft. (n.d.). *Anti-corruption layer pattern*. Azure Architecture Center. https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer

Microsoft. (2024). *Strangler Fig pattern*. Azure Architecture Center. https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig

Newman, S. (2015). *Building microservices*. O’Reilly Media.

Nielsen, J. (1994). Enhancing the explanatory power of usability heuristics. En *Proceedings of the SIGCHI Conference on Human Factors in Computing Systems* (pp. 152–158). ACM. https://doi.org/10.1145/191666.191729

Nielsen, J. (2024, 30 de enero). *10 usability heuristics for user interface design*. Nielsen Norman Group. https://www.nngroup.com/articles/ten-usability-heuristics/

Nuseibeh, B., & Easterbrook, S. (2000). Requirements engineering: A roadmap. En *Proceedings of the Conference on the Future of Software Engineering* (pp. 35–46). ACM. https://doi.org/10.1145/336512.336523

Pressman, R. S., & Maxim, B. R. (2019). *Software engineering: A practitioner’s approach* (9.ª ed.). McGraw-Hill Education.

Sommerville, I. (2016). *Software engineering* (10.ª ed.). Pearson.

World Wide Web Consortium. (2023). *Web Content Accessibility Guidelines (WCAG) 2.2*. https://www.w3.org/TR/WCAG22/

### Fuentes técnicas del proyecto (literatura gris)

Inversiones Crediconfiable S.A.C. / Spec74. (2026). *ARCHITECTURE.md*; *DOCUMENTACION.md*; *STRANGLER-MIGRATION.md*; *AZURE-PILOTO-BASIC.md*; *CLOUDFLARE-PAGES.md*; *MANUAL-USUARIO-POR-ROL.md*; *BITACORA-DESVIACIONES.md*; catálogo *SSD-00* a *SSD-20* [Documentación as-built]. Repositorio Credito-Personal / Credito.Modern.

---

# ANEXOS

## Anexo A. Comparativo legado / moderno por módulo

**Tabla 11.** Comparativo detallado por módulo

| Módulo | Legado (MVC) | Moderno (Credix) | Observación |
|--------|--------------|------------------|-------------|
| Auth | `/Home/Login`, sesión | `/login`, JWT, huella opcional | SSD-01 |
| Inicio | Dashboard en layout | `/inicio` por rol + Tablero Red | SSD-01 |
| Crédito | `Credito/Creditos`, etc. | `/credito/consulta`, nuevo, aprobar, tareas | SSD-02 |
| Clientes | Mantenimiento MVC | `/clientes` SPA | SSD-05 |
| Caja | `CajaDiario`, etc. | `/caja/diario`, cobro, saldos, chica | SSD-03 |
| Bóveda | Tesorería MVC | `/tesoreria/boveda` | SSD-04 |
| Prendario | Módulo MVC | `/credito/prendario*` + WhatsApp | SSD-06 |
| Informes | RDLC / menú REPORTES | `/informes/*`, PDF Credix | SSD-07 |
| Admin | Seguridad MVC | `/admin/*` | SSD-08 |
| Maestros | Catálogos MVC | `/maestros/*` | SSD-09 |
| Ventas | Módulo MVC | `/ventas/*` (menú según sede) | SSD-10 |
| Almacén | Módulo MVC | `/almacen/*` (menú según sede) | SSD-11 |
| UX transversal | Limitada | Apariencia + onboarding | SSD-19/20 |

*Nota.* Elaboración propia a partir del mapeo legado→moderno y SSD 01–08 (2026).

## Anexo B. Mapa completo del catálogo SSD

**Tabla 12.** Catálogo completo SSD-00 a SSD-20

| Id | Módulo | Código / doc | Estado SSD |
|----|--------|--------------|------------|
| SSD-00 | Cutover y strangler | Docs de corte listos; smoke prod pendiente | Parcial |
| SSD-01 | Auth, menú, inicio | Código hecho | As-built |
| SSD-02 | Crédito | Código hecho | As-built |
| SSD-03 | Caja | Código hecho | As-built |
| SSD-04 | Bóveda | Código hecho | As-built |
| SSD-05 | Clientes | Código hecho | As-built |
| SSD-06 | Prendario + WhatsApp | Código hecho | As-built |
| SSD-07 | Informes y reportes | Código hecho | As-built |
| SSD-08 | Admin / seguridad / oficinas | Código hecho | As-built |
| SSD-09 | Maestros | Código hecho | As-built |
| SSD-10 | Ventas | SPA hecha; menú según oficina | As-built |
| SSD-11 | Almacén | SPA hecha; menú según oficina | As-built |
| SSD-12 | Validación FE/BE transversal | Application + `formRules.ts` | As-built |
| SSD-13 | Experiencia operativa + red de sedes | Spec Kit `001` | Spec de cambio |
| SSD-14 | Comunicados y agenda | Spec Kit `002` | As-built |
| SSD-15 | Shell móvil | Spec Kit `003` | As-built |
| SSD-16 | Lecciones Facturador Smart | Spec Kit `005` | Spec de cambio |
| SSD-17 | Estructura contemporánea | Spec Kit `006` | Change |
| SSD-18 | Flujos de cada módulo + alcance red | Diagramas | As-built |
| SSD-19 | Esquema de color (claro/oscuro) | Tokens `--credix-*` | As-built |
| SSD-20 | Copy + onboarding contextual (15 tips) | Guía progresiva | As-built |

*Nota.* Elaboración propia a partir de docs/ssd/README.md (catálogo completo, 2026).

## Anexo C. Manual técnico (extracto)

**Reglas de constitución técnica**

1. La lógica monetaria vive en SQL (`usp_*`). El C# moderno no recalcula cuotas, mora ni saldos.  
2. El JWT define la oficina activa; las escrituras validan oficina del cuerpo = claim.  
3. El menú proviene de `usp_MenuLst`; la SPA navega por `ruta`. Los padres de menú (CREDITO, REPORTES, …) no otorgan hubs completos.  
4. Entradas inválidas se rechazan en Application/SPA **antes** del SP (SSD-12).  
5. Strangler: el MVC sigue vivo hasta smoke + OK de negocio.  
6. Secretos fuera de Git (user-secrets / variables de entorno).  
7. PDFs modernos son tabulares Credix, no copia píxel a píxel de ReportViewer.  
8. Toda desviación financiera o de paridad se registra en `BITACORA-DESVIACIONES.md`.

**Diagrama de capas:** ver Figura 2 / `ARCHITECTURE.md`.

## Anexo D. Manual de usuario por rol (extracto)

**Tabla 13.** Perfiles y pantallas habituales

| Perfil | Roles típicos | Pantallas clave |
|--------|---------------|-----------------|
| Gestor / analista | `ANALISTA` (+ `CAJA`) | Clientes, nuevo crédito, consulta, prendario |
| Cajero | `CAJA` | Caja diario, cobros, tickets |
| Aprobador | `APROBADOR` | `/credito/aprobar` |
| Encargado de sede | `ENCARGADO` | Operación completa de **su** oficina |
| Admin de red | `ADMINISTRADOR` en Central | Red, cierre gerencial, morosos, soporte |

*Nota.* Elaboración propia a partir de MANUAL-USUARIO-POR-ROL.md (2026-11-28).

## Anexo E. Evidencias de repositorio, SQL y build

1. Rama `Eber-migracion` y commits de migración / UX / SSD / despliegue (**449** commits del autor, 2026-05-26 a 2026-12-02).  
2. Carpeta `deploy/sql/` (**87** scripts `.sql` versionados); verificación Azure con `practicas-preprofesionales/verificar-sql-azure.sql`.  
3. Catálogo `docs/ssd/` (**21** archivos `SSD-*.md`, de SSD-00 a SSD-20) + flujos Mermaid en SSD-18.  
4. Build/test 2026-12-03: `dotnet build` API **0 errores**; `dotnet test` **1083/1083** OK (tras corregir snapshot huella en `db/schema/`); `npm run build` SPA **OK** (PWA 255 entradas). Detalle en `ANEXO-SUSTENTACION-TECNICA.md`.  
5. URLs piloto: SPA Cloudflare y API Azure (`api-credito-ocr`); costo documentado ≈ US$18–20/mes (B1 + SQL Basic).  
6. Carpeta `practicas-preprofesionales/figuras/` (Figuras 1–10 en PNG) + ER/Mermaid/mapeo menú en `ANEXO-SUSTENTACION-TECNICA.md`.  
7. Constancia de prácticas y evaluación del supervisor (expediente físico).

## Anexo F. Declaración de originalidad

El suscrito declara que el presente informe es producto de las prácticas preprofesionales realizadas en **Inversiones Crediconfiable S.A.C.** y de la documentación técnica del proyecto **Credix / Credito.Modern**, citando las fuentes teóricas utilizadas. Los datos personales entre corchetes serán completados antes de la presentación oficial ante la Escuela Profesional de Ingeniería de Sistemas de la UNSCH.

_______________________________  
Eber Cristian Sulca Paredes  
Código: **28192125**  
DNI: `[COMPLETAR]`  
Correo: eber.sulca.27@unsch.edu.pe  

Ayacucho – Perú, 2026  

---

## Lista de verificación final (antes de imprimir)

- [x] Código de estudiante y asesor (Mgtr. Richard Zapata Casaverde).  
- [x] Logo UNSCH en `assets/` + Figuras 1–10 en `figuras/`.  
- [x] Paquete Claude: `PROMPT-CLAUDE-IA.md` + borrador `.docx` (Arial 12, márgenes 3,5/2,5, logo).  
- [x] Anexo de sustentación: ER, Mermaid, mapeo menú, build/test (`ANEXO-SUSTENTACION-TECNICA.md`).  
- [ ] Supervisor en la empresa, periodo exacto y DNI.  
- [x] Azure SQL checklist 2026-12-05: **13/13 APLICADO** (`verificar-sql-azure-PORTAL.sql` en CREDITO).  
- [ ] En Claude/Word: índices automáticos + tablas APA 7 (solo líneas horizontales).  
- [ ] Revisar citas APA frente a la lista de referencias.  
- [ ] Adjuntar anexos y evidencias al expediente.  

---

*Fin del informe. Fuente maestra: `practicas-preprofesionales/` (raíz del repositorio).*
