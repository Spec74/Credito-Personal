# Respuestas a la verificación pedida por Claude (2026-12-03)

Cada dato con comando o ruta. Sin inventar. Azure SQL aún **no** ejecutado.

---

## 1. Pruebas (resumen literal)

### API — comando
```powershell
cd Credito/modern
dotnet test Credito.Modern.Tests/Credito.Modern.Tests.csproj -c Release --no-restore
```

### API — resultado literal (re-corrida hoy)
```
Correctas! - Con error:     0, Superado:  1083, Omitido:     0, Total:  1083, Duración: 3 m 57 s - Credito.Modern.Tests.dll (net10.0)
```

### SPA Vitest — comando
```powershell
cd Credito/modern/Credito.Modern.Web
npm test -- --run
```

### SPA Vitest — primera corrida (antes de alinear tests al as-built)
```
Test Files  3 failed | 70 passed (73)
     Tests  5 failed | 340 passed (345)
  Duration  10.17s
```
Causa: expectativas viejas (APROBADOR 2 distinto, aviso cliente cruzado, GPS/`completarImpagos` movidos de archivo). Tests actualizados al comportamiento actual en `roleHomeActions.test.ts`, `clienteCruzado.test.ts`, `cobroCampoSmokeParity.test.ts`.

### SPA Vitest — tras alinear tests (misma sesión)
```
Test Files  73 passed (73)
     Tests  345 passed (345)
  Duration  3.68s
```
Comando: `npm test -- --run` en `Credito.Modern.Web`.

### ¿Por qué 1047 → 1083 si solo se agregaron 2 tablas al snapshot?

**No fue por las 2 tablas.** `EsquemaContratoTests` solo aporta un puñado de casos; agregar `UsuarioHuella` / `UsuarioHuellaReto` hace pasar 1 prueba que fallaba, no crea ~36 pruebas nuevas.

| Corrida | Flags | Resultado |
|---------|-------|-----------|
| Primera | `dotnet test … -c Release --no-build` (DLL de Tests **previa**) | Total **1047** · Superado 1046 · Con error **1** (snapshot huella) |
| Tras fix + rebuild | `dotnet test … -c Release` (recompila Tests) | Total **1083** · Superado **1083** · Con error **0** |

**Explicación verificable:** la primera corrida usó ensamblado de pruebas **desactualizado** (`--no-build`). Al recompilar, xUnit descubrió/ejecutó **más** casos (p. ej. expansiones `[Theory]`/`[InlineData]` y métodos añadidos desde el último build de Tests). Conteos en código fuente hoy: **920** atributos `[Fact]`/`[Theory]`, **139** `[InlineData]` (`Select-String` sobre `Credito.Modern.Tests/**/*.cs`). El total al correr (1083) = métodos + teorías expandidas, no “920 = 1083”.

**Citar en informe:** **1083/1083** API OK + Vitest **345/345** OK (2026-12-03), tras alinear 5 tests FE al as-built (aprobador unificado, GPS en columnas, aviso cliente).

---

## 2. Hash del commit del snapshot huella

**Aún no está commiteado.**

```text
?? Credito/modern/db/schema/tables/MAESTRO.UsuarioHuella.sql
?? Credito/modern/db/schema/tables/MAESTRO.UsuarioHuellaReto.sql
```

Comando: `git status --short -- Credito/modern/db/schema/tables/MAESTRO.UsuarioHuella*`  
`git log` sobre esos paths: vacío (nunca entraron al historial).

---

## 3. ¿El ER usa FOREIGN KEY reales en `db/schema` o solo comentarios?

**Solo comentarios de documentación en el snapshot.** No hay DDL `FOREIGN KEY` / `ALTER TABLE … REFERENCES` en los `.sql` de tablas del núcleo.

Comandos:
```powershell
# DDL FOREIGN KEY en tables: 0
Get-ChildItem Credito/modern/db/schema/tables -Filter *.sql |
  Select-String -Pattern 'FOREIGN KEY' 

# Comentarios "Claves foraneas" / REFERENCES: 141 coincidencias
Get-ChildItem Credito/modern/db/schema/tables -Filter *.sql |
  Select-String -Pattern 'Claves foraneas|REFERENCES'
```

Ejemplo (`Credito/modern/db/schema/tables/CREDITO.Credito.sql` final):
```sql
-- Claves foraneas
--   FK_Credito_Oficina : ([OficinaId]) -> [MAESTRO].[Oficina] ([OficinaId])
--   FK_Credito_Persona : ([PersonaId]) -> [MAESTRO].[Persona] ([PersonaId])
…
```

**Para el jurado:** las relaciones del Mermaid ER reflejan FKs **reportadas por el export de esquema** (nombres `FK_*` reales de la BD de origen), pero en el repo el snapshot **no recrea** esas FK como constraints ejecutables; solo `CREATE TABLE` + comentarios. Las tablas huella ni siquiera documentan FK formales en el script de deploy.

---

## 4. Commits Eber por mes (may–dic 2026) y semanas ISO 27–35

Comando: `git log --author="EBER CRISTIAN" --format="%ad" --date=format:"%Y-%m"`

| Mes | Commits |
|-----|---------|
| 2026-05 | 5 |
| 2026-06 | 7 |
| 2026-07 | **0** |
| 2026-08 | **0** |
| 2026-09 | 62 |
| 2026-10 | 158 |
| 2026-11 | 199 |
| 2026-12 | 18 |
| **Suma** | **449** |

Semanas ISO **27–35** (aprox. jul–fin ago): **0 commits** en cada una (`2026-27` … `2026-35` → 0).  
Hay un **hueco jul–ago** entre el arranque (may–jun) y la aceleración (sep). En cronograma: marcar esas semanas como **sin evidencia en git** (no inventar actividad).

---

## 5. ¿"Richard Zapata" y "RichardZC" son la misma persona?

**Misma identidad de correo en la mayoría de commits; dos `Author Name`, un email compartido.**

Comando: `git log --all --format="%an <%ae>" | Sort-Object -Unique` (filtrado Richard):

| Author Name | Email |
|-------------|-------|
| Richard Zapata | `r_zapatac@hotmail.com` |
| Richard Zapata | `richard.zapata.c@gmail.com` |
| RichardZC | `richard.zapata.c@gmail.com` |

Conclusión para el informe: **sí, es la misma persona** (Richard Zapata Casaverde / RichardZC), con al menos dos emails; `RichardZC` y parte de `Richard Zapata` comparten `richard.zapata.c@gmail.com`. Conteos shortlog separados (64 + 50) **no** deben sumarse como dos autores distintos sin unificar.

---

## 6. Acciones MVC — conteo exacto (no estimado)

Ruta: `Credito/Web/**/*Controller*.cs` (32 controladores).

| Regex | Conteo |
|-------|--------|
| `\[HttpGet(\]\|Attribute\|\()` | **7** |
| `\[HttpPost(\]\|Attribute\|\()` | **61** |
| `public\s+(?:async\s+)?(?:Task<\s*)?ActionResult` | **300** |
| `public\s+(?:async\s+)?(?:Task<\s*)?JsonResult` | **39** |

**Interpretación:** el legado MVC **casi no** anota `[HttpGet]`/`[HttpPost]` (convención por nombre de acción). Para inventario de “acciones”, la cifra rigurosa es **300** métodos `ActionResult` (+ **39** `JsonResult` si se incluyen APIs JSON del MVC). El estimado previo “~300” queda **confirmado** como **300** exactos para `ActionResult`.

---

## 7. RDLC referenciados en controladores

| Criterio | Valor | Comando / ruta |
|----------|-------|----------------|
| `*.rdlc` bajo `Web` **incluyendo `bin\`** | **42** | conteo previo del informe |
| `*.rdlc` fuente (excl. `bin`) | **37** en `Web/Reporte` | `Get-ChildItem Web\Reporte -Filter *.rdlc` |
| Duplicados en `Web\bin\Reporte` | 5 nombres copiados al build | p. ej. `rptCajaDiario`, `rptPlanPago`, … |
| BaseNames únicos en fuente referenciados en `*Controller*.cs` | **35 / 37** | `Select-String` del BaseName en controladores |
| **No referenciados en ningún controlador** | **2** | `rptCobranzaAgente`, `rptMovimientoBovedaMov` (tampoco en `.cs`/`.cshtml` del Web) |

**Corrección para informe completo:** decir **37 informes RDLC de fuente** (42 si se cuenta `bin`); **35 referenciados** desde controladores; 2 huérfanos en disco.

---

## Implicaciones para el informe (completar)

1. Sustituir “centenares” / 1047 por **1083/1083** API + Vitest **340 pasadas / 5 fallidas**.  
2. Aclarar ER: relaciones según **comentarios FK del snapshot**, no DDL FK en repo.  
3. Cronograma: **jul–ago 2026 sin commits** (semanas 27–35).  
4. Unificar aportes “Richard*” como un solo asesor/colaborador git.  
5. Acciones MVC: **300** `ActionResult`. RDLC: **37** fuente / **35** referenciados.  
6. Snapshot huella: **pendiente de commit**.  
7. Azure: sigue pendiente `verificar-sql-azure.sql`.

---

*Archivo generado para cerrar el prompt de Claude con evidencia reproducible.*
