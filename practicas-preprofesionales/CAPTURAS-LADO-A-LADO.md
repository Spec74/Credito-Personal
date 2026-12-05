# Capturas legado vs moderno (Figuras 16–20+)

Actualizado: **2026-12-05**. Archivos en `practicas-preprofesionales/capturas/`.

## Qué mandar a Claude IA

**Sí**, pero **no las 28 a la vez**. Adjunta el **paquete mínimo** del informe + el prompt.

### Paquete mínimo (obligatorio Cap. IV §4.11-bis)

| Fig. | Par | Archivos |
|------|-----|----------|
| **16** | Login | `16-login-legado.png` + `16-login-moderno.png` |
| **17** | Consulta / ficha crédito | `17-consulta-legado.png` + `17-consulta-moderno.png` |
| **18** | Caja diario | `18-caja-legado.png` + `18-caja-moderno.png` |
| **19** | Bóveda | `19-boveda-legado.png` + `19-boveda-moderno.png` |
| **20** | Clientes | `20-clientes-legado.png` + `20-clientes-moderno.png` |

### Extra (Anexo H o si Claude pide más evidencia)

| ID | Contenido | Archivos |
|----|-----------|----------|
| 17b | Crédito · datos cliente | `17b-credito-cliente-*.png` |
| 18b | Caja · plan cuotas / medios | `18b-caja-plan-*.png` |
| 19b | Bóveda ops/historial (solo moderno) | `19b-boveda-ops-moderno.png` |
| 21 | Usuarios | `21-usuarios-*.png` |
| 22 | Saldos caja | `22-saldos-*.png` |
| 23 | Dashboard analista | `23-dashboard-analista-*.png` |
| 24 | Vista general home | `24-vista-general-*.png` |
| 25–27 | Gerencial / cierre / morosos (moderno) | `25*.png`, `26-*.png`, `27-*.png` |

## Cómo adjuntar en Claude

1. `PROMPT-CLAUDE-IA.md` (bloque completo).  
2. El `.docx` o `.md` del informe.  
3. `assets/logo-unsch-vertical.png` + `figuras/` 01–10 (diagramas).  
4. **Solo** las 10 PNG del paquete mínimo (16–20 pares), o un ZIP `capturas-16-20.zip`.  
5. Indica: *«Insertar Figuras 16–20 como pares legado|moderno en §4.11-bis; Nota APA: capturas strangler :9080 + MVC local 2026-12; datos de prueba.»*

No pegues contraseñas. Si el DNI/nombre del cliente de prueba molesta, dilo a Claude: *«anonimizar en leyendas»* (las PNG pueden quedar; el texto del informe no debe enfatizar datos reales).

## Entorno de captura

| Servicio | URL | Notas |
|----------|-----|--------|
| Strangler | `http://localhost:9080` | SPA `/app/` |
| API | `http://localhost:5080/health` | |
| MVC | IIS Express / VS F5 | pares “antes” |

Misma oficina/usuario de prueba en ambos lados.
