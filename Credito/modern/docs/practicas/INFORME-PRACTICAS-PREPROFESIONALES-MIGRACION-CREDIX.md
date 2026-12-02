# INFORME DE PRÁCTICAS PREPROFESIONALES

> **Instrucciones tipográficas (Word):** papel A4 vertical; márgenes 3,5 cm izquierda y 2,5 cm en los demás lados; fuente **Arial 12**; interlineado **1,5** en el cuerpo y **sencillo** en tablas y referencias; texto justificado; títulos numerados con sangría francesa; tablas de hasta **14,5 cm** de ancho; índices generados automáticamente (Referencias → Tabla de contenido / Índice de tablas / Índice de ilustraciones). Los corchetes `[…]` deben completarse antes de la impresión.

---

## CARÁTULA

UNIVERSIDAD NACIONAL DE SAN CRISTÓBAL DE HUAMANGA  
FACULTAD DE INGENIERÍA DE MINAS, GEOLOGÍA Y CIVIL  
ESCUELA PROFESIONAL DE INGENIERÍA DE SISTEMAS  

**INFORME DE PRÁCTICAS PREPROFESIONALES**

**Migración incremental del sistema legado de créditos hacia Credix: arquitectura API–SPA multisucursal, especificación as-built y despliegue en la nube**

Presentado por:  
**Eber Cristian Sulca Paredes**  
Código de estudiante: `[COMPLETAR]`  
Correo institucional: eber.sulca.27@unsch.edu.pe  

Empresa / entidad receptora:  
**Inversiones Crediconfiable S.A.C.**  
Sistema: Credix (crédito personal / multisucursal)  
Ciudad: Ayacucho, Perú  

Asesor de la Escuela Profesional: `[NOMBRE DEL ASESOR]`  
Supervisor en la empresa: `[NOMBRE DEL SUPERVISOR]`  

Periodo de prácticas: `[DD/MM/AAAA]` – `[DD/MM/AAAA]`  
Lugar y fecha de presentación: Ayacucho, `[mes]` de 2026  

---

## ÍNDICE GENERAL

*(En Word: insertar TOC automático; números de página orientativos hasta paginar el documento definitivo.)*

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
| 1.3. Alcance | 7 |
| **CAPÍTULO II: OBJETIVOS** | 9 |
| 2.1. Objetivo general | 9 |
| 2.2. Objetivos específicos | 9 |
| **CAPÍTULO III: MARCO TEÓRICO** | 10 |
| 3.1. Sistemas legados y modernización del software | 10 |
| 3.2. Patrón Strangler Fig | 11 |
| 3.3. Spec-Driven Development y especificaciones as-built (SSD) | 12 |
| 3.4. Arquitectura en capas y Clean Architecture | 13 |
| 3.5. ASP.NET MVC como plataforma legada | 14 |
| 3.6. .NET Minimal APIs, JWT y SQL Server | 14 |
| 3.7. React, TypeScript y Ant Design | 15 |
| 3.8. Multitenancy lógico y sistemas multisucursal | 16 |
| 3.9. Calidad del producto (ISO/IEC 25010) y usabilidad | 17 |
| 3.10. Ingeniería de requisitos (ISO/IEC/IEEE 29148) | 18 |
| 3.11. Despliegue en la nube: Azure y Cloudflare | 18 |
| 3.12. Contenedores Docker y CI/CD con GitHub | 19 |
| 3.13. Pruebas unitarias e integración | 20 |
| **CAPÍTULO IV: RESULTADOS DE LA PRÁCTICA** | 21 |
| 4.1. Análisis del sistema legado versus Credix moderno | 21 |
| 4.2. De lógica unisucursal a modelo multisucursal | 24 |
| 4.3. Cambio de stack tecnológico (frontend, backend, datos) | 26 |
| 4.4. Evolución de la base de datos y contrato `usp_*` | 28 |
| 4.5. Estrategia Strangler Fig aplicada | 30 |
| 4.6. Catálogo SSD como fuente de verdad | 32 |
| 4.7. Arquitectura resultante Credito.Modern | 34 |
| 4.8. Product backlog y rebanadas migradas | 36 |
| 4.9. Despliegue: SPA en Cloudflare, API y BD en Azure | 38 |
| 4.10. Pruebas, calidad y endurecimiento | 40 |
| 4.11. Interfaz de usuario — capturas del sistema | 42 |
| 4.12. Arquitectura de despliegue | 44 |
| **CAPÍTULO V: CONCLUSIONES** | 46 |
| **CAPÍTULO VI: RECOMENDACIONES** | 48 |
| 6.1. Recomendaciones | 48 |
| 6.2. Trabajos futuros | 49 |
| Referencias | 50 |
| Anexos | 53 |
| Anexo A. Comparativo legado / moderno (detalle) | 53 |
| Anexo B. Mapa de módulos SSD | 55 |
| Anexo C. Manual técnico (extracto) | 56 |
| Anexo D. Manual de usuario por rol (extracto) | 57 |
| Anexo E. Evidencias de repositorio y build | 58 |
| Anexo F. Declaración de originalidad | 59 |

---

## ÍNDICE DE TABLAS

| N.º | Título | Pág. |
|-----|--------|------|
| Tabla 1 | Comparativo legado versus Credix (visión general) | … |
| Tabla 2 | Stack tecnológico: antes y después | … |
| Tabla 3 | Modelo de datos multisucursal (elementos clave) | … |
| Tabla 4 | Rebanadas Strangler y estado de migración | … |
| Tabla 5 | Catálogo SSD (00–20) y propósito | … |
| Tabla 6 | Recursos de despliegue (Cloudflare / Azure) | … |
| Tabla 7 | Problemas → objetivos → resultados | … |

*(Generar automáticamente en Word a partir de títulos de tabla con estilo «Título de tabla».)*

---

## ÍNDICE DE FIGURAS

| N.º | Título | Pág. |
|-----|--------|------|
| Figura 1 | Arquitectura Strangler (proxy + MVC + API + SPA) | … |
| Figura 2 | Capas Credito.Modern (.NET) | … |
| Figura 3 | Una base `CREDITO`, muchas oficinas | … |
| Figura 4 | Flujo de despliegue CI/CD | … |
| Figura 5 | Captura: login Credix (claro/oscuro) | … |
| Figura 6 | Captura: consulta de crédito | … |
| Figura 7 | Captura: caja diario / cobro | … |
| Figura 8 | Captura: bóveda / tesorería | … |
| Figura 9 | Captura: Apariencia y Aprender CrediX | … |

*(Insertar capturas reales en §4.11; actualizar TOC de figuras.)*

---

## LISTA DE ABREVIATURAS

| Sigla | Significado |
|-------|-------------|
| ACL | *Anti-Corruption Layer* |
| API | *Application Programming Interface* |
| CI/CD | Integración y entrega continuas |
| JWT | *JSON Web Token* |
| MVC | *Model–View–Controller* |
| OCR | *Optical Character Recognition* |
| SPA | *Single-Page Application* |
| SQL | *Structured Query Language* |
| SSD | Spec as-built / Spec-Driven Development (catálogo Credix) |
| UNSCH | Universidad Nacional de San Cristóbal de Huamanga |
| USP | Procedimiento almacenado (`usp_*`) |
| UX | *User Experience* |
| WCAG | *Web Content Accessibility Guidelines* |

---

## RESUMEN

El presente informe documenta las prácticas preprofesionales realizadas en **Inversiones Crediconfiable S.A.C.** (Ayacucho, Perú), centradas en la **migración incremental** del sistema de créditos **Credix** desde una aplicación monolítica **ASP.NET MVC** hacia una plataforma moderna integrada por: (a) una API en **.NET** con autenticación JWT; (b) una SPA en **React + TypeScript + Ant Design**; (c) la misma base transaccional **SQL Server** (`CREDITO`); y (d) despliegue del frontend en **Cloudflare** y del backend/base de datos en **Azure**.

La estrategia adoptada es el patrón ***Strangler Fig*** (Fowler, 2004/2024; Microsoft, 2024): un proxy enruta tráfico hacia el legado o hacia la plataforma nueva por rebanadas, evitando un reemplazo «big bang». En paralelo se consolidó el modelo **multisucursal** (una sola base, aislamiento lógico por `OficinaId` / JWT) y se formalizó un catálogo de especificaciones **as-built (SSD 00–20)** como fuente de verdad auditable del avance.

Se concluye que la modernización incremental, gobernada por contrato de datos (`usp_*`), criterios de aceptación por módulo, pruebas automatizadas y documentación SSD, reduce el riesgo operativo y eleva mantenibilidad, usabilidad y control multisucursal. El estado técnico documentado es de **candidato a go-live**, pendiente de smoke con datos reales de producción y firma de negocio para el retiro gradual del MVC.

*Palabras clave:* migración de software, Strangler Fig, sistemas legados, multisucursal, Spec-Driven Development, React, .NET, Azure, Cloudflare, crédito personal.

---

# CAPÍTULO I: INTRODUCCIÓN

## 1.1. Contexto de las prácticas

Inversiones Crediconfiable S.A.C. opera el otorgamiento y la cobranza de **créditos personales** con una red de oficinas (Central en Huamanga y sedes como Pichari, Huanta y Andahuaylas). El núcleo operativo —crédito, clientes, caja diaria, bóveda/tesorería e informes— dependía de un sistema **legado** web basado en **ASP.NET MVC**, con lógica repartida entre controladores, capa de negocio y procedimientos almacenados en **SQL Server**.

Durante las prácticas se participó en la rama de modernización **Credito.Modern / Credix** (`Eber-migracion`), con el mandato de **migrar sin detener la operación**, completar la visión **multisucursal**, renovar el **frontend** y el **backend**, fortalecer la **base de datos** como contrato de negocio, documentar con **SSD** y desplegar en la nube (**SPA en Cloudflare**; **API y SQL en Azure**).

## 1.2. Problema identificado

A partir del diagnóstico del legado y de la operación real, se identificaron los siguientes problemas:

**P1. Monolito MVC difícil de evolucionar.** Interfaz y orquestación acopladas a patrones web antiguos; alto costo de cambio y riesgo de regresión (Sommerville, 2016; Bass et al., 2021).

**P2. Riesgo de reemplazo total («big bang»).** Apagar el legado de un día para otro amenazaba caja, desembolso y cierres (Fowler, 2004/2024; Newman, 2015).

**P3. Lógica pensada como unisucursal o con aislamiento incompleto.** La operación ya era de red; hacía falta un modelo explícito de **una base / muchas oficinas**, con JWT y guards por sede.

**P4. Stack de presentación obsoleto frente a expectativas actuales.** El MVC renderizaba vistas servidor; el negocio exige SPA responsive, tema claro/oscuro, densidad y onboarding (ISO/IEC 25010; Nielsen, 1994/2024).

**P5. Déficit de especificación auditable.** Sin catálogo *as-built*, bitácora de desviaciones y criterios por módulo, la migración no era trazable (ISO/IEC/IEEE 29148:2018; ISO/IEC/IEEE 14764:2022).

**P6. Despliegue y operación en la nube pendientes de formalizar.** Se requería un piloto reproducible: frontend estático en Cloudflare; API contenedorizada y SQL en Azure.

## 1.3. Alcance

**Incluye**

- Migración de rebanadas: autenticación, crédito, clientes, caja, bóveda, informes, admin/maestros (y ventas/almacén según menú).
- Backend moderno (.NET Minimal APIs, Application/Infrastructure/Domain).
- Frontend SPA (React/TypeScript/Ant Design/Vite).
- Modelo multisucursal sobre una sola BD `CREDITO`.
- Scripts SQL versionados y constitución «DB = contrato».
- Catálogo SSD 00–20, bitácora, hardening y CI.
- Despliegue documentado Cloudflare + Azure.

**No incluye**

- Retiro total firmado del MVC en producción (pendiente de smoke de negocio).
- Reescritura de la lógica monetaria fuera de `usp_*`.
- Tesis de investigación experimental; este documento es **informe de prácticas**.

---

# CAPÍTULO II: OBJETIVOS

## 2.1. Objetivo general

Diseñar, implementar, documentar y desplegar la **migración incremental** del sistema Credix desde el monolito ASP.NET MVC hacia una arquitectura **API–SPA multisucursal**, preservando la paridad de negocio con el legado y elevando la calidad operativa, usando el patrón **Strangler Fig** y un catálogo **SSD** como fuente de verdad.

## 2.2. Objetivos específicos

1. Contrastar el sistema legado y Credix moderno (stack, arquitectura, UX, seguridad).  
2. Consolidar el modelo de datos y seguridad **multisucursal** (`OficinaId`, JWT, menú por sede).  
3. Implementar/estabilizar backend .NET y frontend React/TypeScript con paridad vía `usp_*`.  
4. Aplicar Strangler Fig (proxy, rebanadas, criterios de retiro).  
5. Formalizar el catálogo SSD y la bitácora de desviaciones.  
6. Documentar y operar el despliegue: SPA en Cloudflare; API/SQL en Azure.  
7. Elaborar el presente informe conforme al formato institucional UNSCH.

---

# CAPÍTULO III: MARCO TEÓRICO

## 3.1. Sistemas legados y modernización del software

Sommerville (2016) define los *legacy systems* como sistemas antiguos aún críticos, a menudo con tecnologías degradadas por mantenimiento acumulativo. Pressman y Maxim (2019) subrayan que la evolución del software es inevitable ante cambios de requisitos y entorno. Las estrategias van desde el mantenimiento continuo hasta la reingeniería o el reemplazo; en sistemas de caja y crédito, el costo de un fallo favorece enfoques **incrementales**.

## 3.2. Patrón Strangler Fig

Fowler (2004; actualizado 2024) describe el *Strangler Fig*: construir lo nuevo alrededor del legado, trasladar comportamiento por partes y retirar el host cuando ya no aporte valor. Microsoft (2024) formaliza el patrón con una **fachada/proxy** que enruta peticiones al sistema antiguo o al nuevo. Newman (2015) y AWS Prescriptive Guidance lo sitúan en la descomposición controlada de monolitos: coexistir, transformar y eliminar. Credix aplica este patrón vía proxy (nginx/IIS) hacia API, SPA o MVC.

## 3.3. Spec-Driven Development y especificaciones as-built (SSD)

La ingeniería de requisitos exige artefactos de especificación trazables (ISO/IEC/IEEE 29148:2018). En la práctica contemporánea, el *Spec-Driven Development* (SDD) trata la especificación como contrato versionado junto al código (Kiro / literatura reciente sobre SDD; Nuseibeh & Easterbrook, 2000, sobre alineación requisitos–implementación). En Credix, el catálogo **SSD** es documentación **as-built**: se redacta a partir del avance real, con criterios de aceptación, contrato de datos y desviaciones, convirtiéndose en la **única fuente de verdad** operativa del estado de migración (`docs/ssd/`).

## 3.4. Arquitectura en capas y Clean Architecture

Bass, Clements y Kazman (2021) argumentan que la arquitectura materializa atributos de calidad. Martin (2017) populariza *Clean Architecture*: reglas de dependencia hacia el dominio, infraestructura reemplazable. Credito.Modern organiza **Domain → Application → Infrastructure → Api**, con la SPA como cliente; la lógica monetaria permanece en SQL para no corromper el ledger.

## 3.5. ASP.NET MVC como plataforma legada

El patrón MVC separa modelo, vista y controlador en aplicaciones web servidor (Microsoft Docs, documentación histórica de ASP.NET MVC). El legado Credix/Credito utiliza controladores, vistas Razor/CSHTML y ReportViewer (RDLC). Sus limitaciones actuales: acoplamiento UI–servidor, dificultad de UX moderna y de API pública.

## 3.6. .NET Minimal APIs, JWT y SQL Server

La API moderna usa **.NET** Minimal APIs, autenticación **JWT**, políticas por rol y `ProblemDetails`. El acceso a datos se realiza con **Dapper/SqlClient** sobre **SQL Server**, invocando `usp_*` versionados. El reloj de negocio es `CREDITO.usp_FechaBD`.

## 3.7. React, TypeScript y Ant Design

React es una biblioteca de UI basada en componentes (Meta / documentación React). TypeScript aporta tipado estático. Ant Design provee un design system empresarial. Credix construye la SPA con **Vite**, React Query y tokens `--credix-*` (tema claro/oscuro WCAG 2.2 AA).

## 3.8. Multitenancy lógico y sistemas multisucursal

No se adoptó una base por sucursal. El tenancy es **lógico**: `MAESTRO.Oficina`, `UsuarioOficina`, filtro por `OficinaId` y claims JWT (`vendix:oficina_id`). Central (`IndPrincipal`) fondea y consolida; las sedes operan su caja/bóveda sobre el mismo ledger (ARCHITECTURE.md).

## 3.9. Calidad del producto (ISO/IEC 25010) y usabilidad

ISO/IEC 25010 (2011/2023) modela características de calidad (idoneidad funcional, seguridad, mantenibilidad, capacidad de interacción/usabilidad, etc.). Nielsen (1994/2024) aporta heurísticas de usabilidad (visibilidad del estado, prevención de errores, consistencia). Credix las aplica en cobros, bóveda, consulta de crédito y onboarding contextual (SSD-20).

## 3.10. Ingeniería de requisitos (ISO/IEC/IEEE 29148)

ISO/IEC/IEEE 29148:2018 especifica procesos e ítems de información de requisitos (BRS, StRS, SyRS, SRS). El SSD Credix adapta la idea de especificación verificable al contexto de migración: cada módulo declara propósito, contrato de datos, API, seguridad, criterios y evidencia.

## 3.11. Despliegue en la nube: Azure y Cloudflare

Microsoft Azure hospeda App Service (API contenedor) y Azure SQL Database (DTU Basic en piloto). Cloudflare Workers/Pages sirve la SPA estática con enrutamiento SPA (`wrangler.toml`). Esta separación alinea frontend CDN con backend regional (CLOUDFLARE-PAGES.md; AZURE-PILOTO-BASIC.md).

## 3.12. Contenedores Docker y CI/CD con GitHub

Docker empaqueta la API con dependencias del SO (p. ej. Tesseract para OCR). GitHub Actions publica imágenes a GHCR y ejecuta gates de calidad. El control de versiones en GitHub sostiene trazabilidad de commits y revisiones.

## 3.13. Pruebas unitarias e integración

Sommerville (2016) y la práctica industrial distinguen pruebas unitarias, de integración y de sistema. Credix mantiene batería .NET (`Credito.Modern.Tests`), pruebas Vitest en SPA (permisos, guía, validación de login) y scripts de smoke locales/proxy.

---

# CAPÍTULO IV: RESULTADOS DE LA PRÁCTICA

## 4.1. Análisis del sistema legado versus Credix moderno

**Tabla 1.** Comparativo legado versus Credix (visión general)

| Dimensión | Legado | Credix moderno |
|-----------|--------|----------------|
| UI | ASP.NET MVC (vistas servidor, RDLC) | SPA React + TypeScript + Ant Design |
| API | Controladores acoplados a vistas | Minimal APIs `/api/v1/*` + JWT |
| Auth | Sesión MVC | JWT access/refresh; huella WebAuthn opcional |
| Multisucursal | Parcial / implícita | Explícita: `OficinaId` + claims + guards |
| UX | Densidad fija, poco responsive | Apariencia (tema/densidad/ancho), onboarding SSD-20 |
| Deploy | IIS / on-prem típico | SPA Cloudflare; API+SQL Azure |
| Documentación | Dispersa | SSD 00–20 + bitácora + manuales |
| Retiro | — | Strangler; MVC hasta firma de cutover |

**Figura 1** (insertar): diagrama proxy strangler — ver Anexo B / ARCHITECTURE.md.

## 4.2. De lógica unisucursal a modelo multisucursal

**Tabla 3.** Modelo de datos multisucursal (elementos clave)

| Elemento | Rol |
|----------|-----|
| `MAESTRO.Oficina` | Sedes; `IndPrincipal` = Central |
| `UsuarioOficina` / `UsuarioRol` | Asignación y roles por oficina |
| `OficinaId` en crédito, caja, bóveda | Aislamiento de filas |
| JWT `vendix:oficina_id` | Verdad de sesión |
| Fondeo / remesa | Liquidez Central ↔ sucursal vía `usp_TransferirBoveda` |

No hay una base por sucursal ni reconciliación nocturna entre ledgers: **una base `CREDITO`**, muchas oficinas.

## 4.3. Cambio de stack tecnológico (frontend, backend, datos)

**Tabla 2.** Stack tecnológico: antes y después

| Capa | Antes (legado) | Después (Credix) |
|------|----------------|------------------|
| Presentación | Razor/CSHTML, postbacks, ReportViewer | React 18+, Vite, Ant Design, QuestPDF tabular |
| Cliente HTTP | Form posts / sesión | `fetch` + React Query, Bearer JWT |
| Backend | ASP.NET MVC + BL | .NET Minimal APIs + Application/Infrastructure |
| Datos | SQL Server + `usp_*` | **Misma** SQL Server + `usp_*` (scripts versionados) |
| Auth | Forms/session | JWT + refresh; WebAuthn opcional |
| Hosting FE | IIS típicamente | Cloudflare Workers/Assets |
| Hosting BE/BD | On-prem / IIS | Azure App Service (contenedor) + Azure SQL |

## 4.4. Evolución de la base de datos y contrato `usp_*`

Constitución no negociable: **el C# no inventa cuota, mora ni saldo**. Se versionan scripts en `deploy/sql/` (roles, huella, índices, mapeo de billeteras, menú, etc.). Snapshot/esquema en `db/schema/`. Desviaciones financieras o de paridad se registran en `BITACORA-DESVIACIONES.md`.

## 4.5. Estrategia Strangler Fig aplicada

**Tabla 4.** Rebanadas Strangler (síntesis)

| Rebanada | Destino moderno | Legado |
|----------|-----------------|--------|
| Auth / menú / inicio | `/login`, `/inicio`, `/api/v1/auth/*` | Hasta cutover |
| Crédito | `/credito/*` | Retiro gradual |
| Caja | `/caja/*` | Retiro gradual |
| Bóveda | `/tesoreria/boveda` | Retiro gradual |
| Informes | `/informes/*`, PDF Credix | RDLC opcional |
| Admin / maestros | `/admin/*`, `/maestros/*` | Según menú |

Regla: una ruta MVC solo se apaga tras smoke + OK de negocio (SSD-00).

## 4.6. Catálogo SSD como fuente de verdad

**Tabla 5.** Catálogo SSD (extracto)

| Id | Tema |
|----|------|
| SSD-00 | Cutover / strangler |
| SSD-01 | Auth, menú, inicio |
| SSD-02 | Crédito |
| SSD-03 | Caja |
| SSD-04 | Bóveda |
| SSD-05–12 | Clientes … validación |
| SSD-13–18 | Experiencia, móvil, flujos |
| SSD-19 | Color / Apariencia |
| SSD-20 | Onboarding contextual |

Cada SSD declara propósito, contrato, API, seguridad, criterios y go-live. El índice vivo está en `docs/DOCUMENTACION.md`.

## 4.7. Arquitectura resultante Credito.Modern

1. **Web** — SPA.  
2. **Api** — Minimal APIs + JWT.  
3. **Application** — casos de uso + Validation.  
4. **Infrastructure** — Dapper, SQL, integraciones.  
5. **Domain** — contratos.  
6. **Tests** — automatizados.

**Figura 2** (insertar): capas .NET.

## 4.8. Product backlog y rebanadas migradas

El avance se organizó por módulos (equivalente a épicas): auth, crédito, caja, bóveda, clientes, informes, admin, UX (Apariencia, onboarding, consulta). Las historias concretas se evidencian en commits de `Eber-migracion` y en SSD § criterios.

## 4.9. Despliegue: SPA en Cloudflare, API y BD en Azure

**Tabla 6.** Recursos de despliegue (piloto)

| Recurso | Plataforma | Nota |
|---------|------------|------|
| SPA | Cloudflare (`credito-personal…workers.dev`) | Build Vite → `dist` |
| API | Azure App Service contenedor | Imagen GHCR + Tesseract |
| BD | Azure SQL `CREDITO` | DTU Basic (piloto) |
| CI | GitHub Actions | Calidad + publish imagen |

## 4.10. Pruebas, calidad y endurecimiento

- `dotnet test` / Vitest (login, permisos, guía contextual).  
- Smoke scripts locales y strangler.  
- Headers de seguridad, CORS, rate limit login, ACL de menú.  
- WCAG 2.2 AA en tema oscuro (SSD-19).

## 4.11. Interfaz de usuario — capturas del sistema

*(Insertar Figuras 5–9: login, consulta crédito, caja, bóveda, Apariencia/Aprender CrediX. Cada figura con pie: «Figura X. … Fuente: elaboración propia (Credix, 2026)».)*

## 4.12. Arquitectura de despliegue

**Figura 4** (insertar):

```
Usuario → Cloudflare (SPA)
              │ HTTPS /api/v1
              ▼
        Azure App Service (API .NET + OCR)
              │
              ▼
        Azure SQL Database (CREDITO)
```

Convivencia opcional con MVC detrás del proxy hasta cutover firmado.

**Tabla 7.** Problemas → objetivos → resultados

| Problema | Obj. | Resultado |
|----------|------|-----------|
| P1 Monolito | 3 | API + SPA en capas |
| P2 Big bang | 4 | Proxy strangler |
| P3 Unisucursal | 2 | JWT + OficinaId |
| P4 Stack UI | 3 | React/Ant/Credix |
| P5 Specs | 5 | SSD 00–20 |
| P6 Nube | 6 | Cloudflare + Azure |

---

# CAPÍTULO V: CONCLUSIONES

1. Se migró de forma incremental el núcleo Credix del monolito MVC a una arquitectura **API–SPA**, sin abandonar el contrato SQL.  
2. El patrón **Strangler Fig** permitió coexistencia controlada y reducción de riesgo frente al big bang.  
3. El modelo **multisucursal** quedó explicitado en datos, JWT y operación Central↔sucursal.  
4. El catálogo **SSD** funciona como fuente de verdad as-built alineada a buenas prácticas de especificación.  
5. El despliegue **Cloudflare + Azure** materializa una topología moderna reproducible en piloto.  
6. Persisten pendientes de **go-live firmado** (smoke producción y retiro gradual MVC), propios de un strangler vivo.

---

# CAPÍTULO VI: RECOMENDACIONES

## 6.1. Recomendaciones

1. Ejecutar checklist SSD-00 con oficina piloto y plan de rollback.  
2. Aplicar en Azure todos los scripts `deploy/sql/` pendientes antes de confiar en producción.  
3. Retirar MVC solo rebanada a rebanada con firma de negocio.  
4. Capacitar cajeros/tesorería con el manual por rol.  
5. Mantener SSD y bitácora actualizados en cada entrega.  
6. Ampliar E2E (Playwright) a cobro, bóveda y consulta.

## 6.2. Trabajos futuros

- Cutover Corte A/B en preprod/producción.  
- Fortalecer offline/cola de cobros en sedes con enlace inestable.  
- Medir calidad en uso post go-live (tiempos de cobro, incidencias).  
- Evaluar tokens httpOnly / BFF cuando el visor PDF lo permita.

---

# REFERENCIAS

*(Interlineado sencillo; sangría francesa en Word.)*

Amazon Web Services. (n.d.). *Strangler fig pattern*. AWS Prescriptive Guidance. https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html

Bass, L., Clements, P., & Kazman, R. (2021). *Software architecture in practice* (4.ª ed.). Addison-Wesley Professional.

Evans, E. (2003). *Domain-driven design: Tackling complexity in the heart of software*. Addison-Wesley Professional.

Fowler, M. (2004, 29 de junio). *Strangler fig application*. https://martinfowler.com/bliki/StranglerFigApplication.html

Fowler, M. (2024, 22 de agosto). *Strangler Fig*. https://martinfowler.com/bliki/StranglerFigApplication.html

ISO/IEC. (2011). *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — System and software quality models* (ISO/IEC 25010:2011). International Organization for Standardization.

ISO/IEC. (2023). *Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — Product quality model* (ISO/IEC 25010:2023). International Organization for Standardization. https://www.iso.org/standard/78176.html

ISO/IEC/IEEE. (2018). *Systems and software engineering — Life cycle processes — Requirements engineering* (ISO/IEC/IEEE 29148:2018). International Organization for Standardization. https://www.iso.org/standard/72089.html

ISO/IEC/IEEE. (2022). *Software engineering — Software life cycle processes — Maintenance* (ISO/IEC/IEEE 14764:2022). International Organization for Standardization. https://www.iso.org/standard/80710.html

Martin, R. C. (2017). *Clean architecture: A craftsman’s guide to software structure and design*. Prentice Hall.

Microsoft. (n.d.). *Anti-corruption layer pattern*. Azure Architecture Center. https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer

Microsoft. (2024). *Strangler Fig pattern*. Azure Architecture Center. https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig

Newman, S. (2015). *Building microservices*. O’Reilly Media.

Nielsen, J. (1994). Enhancing the explanatory power of usability heuristics. En *Proceedings of the CHI ’94* (pp. 152–158). ACM. https://doi.org/10.1145/191666.191729

Nielsen, J. (2024, 30 de enero). *10 usability heuristics for user interface design*. Nielsen Norman Group. https://www.nngroup.com/articles/ten-usability-heuristics/

Nuseibeh, B., & Easterbrook, S. (2000). Requirements engineering: A roadmap. En *Proceedings of the Conference on the Future of Software Engineering* (pp. 35–46). ACM. https://doi.org/10.1145/336512.336523

Pressman, R. S., & Maxim, B. R. (2019). *Software engineering: A practitioner’s approach* (9.ª ed.). McGraw-Hill Education.

Sommerville, I. (2016). *Software engineering* (10.ª ed.). Pearson.

World Wide Web Consortium. (2023). *Web Content Accessibility Guidelines (WCAG) 2.2*. https://www.w3.org/TR/WCAG22/

### Fuentes técnicas del proyecto (literatura gris)

Inversiones Crediconfiable S.A.C. / Spec74. (2026). *ARCHITECTURE.md*, *DOCUMENTACION.md*, *STRANGLER-MIGRATION.md*, *AZURE-PILOTO-BASIC.md*, *CLOUDFLARE-PAGES.md*, catálogo *SSD-00…SSD-20*, *BITACORA-DESVIACIONES.md* [Documentación as-built]. Repositorio Credito-Personal / Credito.Modern.

---

# ANEXOS

## Anexo A. Comparativo legado / moderno (detalle)

Ampliar Tabla 1 con filas por módulo (auth, crédito, caja, bóveda, informes) tomando SSD-01…07. *(Completar en Word con 1–2 páginas.)*

## Anexo B. Mapa de módulos SSD

Listar SSD-00 a SSD-20 con enlace interno al PDF de extractos o a `docs/ssd/README.md`.

## Anexo C. Manual técnico (extracto)

Incluir diagrama de capas y reglas de constitución (DB = contrato; JWT oficina). Fuente: `ARCHITECTURE.md`, `COMO-LEER-EL-CODIGO.md`.

## Anexo D. Manual de usuario por rol (extracto)

Fuente: `docs/MANUAL-USUARIO-POR-ROL.md` (cajeros, encargado, aprobador, admin de red).

## Anexo E. Evidencias de repositorio y build

1. `git log` de `Eber-migracion` (filtrado).  
2. Resultado `dotnet test` / `npm run build` / Vitest.  
3. URLs piloto: Cloudflare SPA + Azure API.  
4. Capturas de §4.11.

## Anexo F. Declaración de originalidad

El suscrito declara que el presente informe es resultado de las prácticas preprofesionales en Inversiones Crediconfiable S.A.C. y de la documentación técnica del proyecto Credix / Credito.Modern, citando las fuentes teóricas utilizadas. Los datos entre corchetes serán completados antes de la presentación oficial.

_______________________________  
Eber Cristian Sulca Paredes  
DNI: `[COMPLETAR]`  
Correo: eber.sulca.27@unsch.edu.pe  

---

*Fin del borrador estructurado del informe. Siguiente paso: pasar a Word con estilos, TOC automático, insertar capturas y completar datos personales/asesor/periodo.*
