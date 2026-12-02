# -*- coding: utf-8 -*-
"""Diagramas as-built del informe (Pillow). Fuente: ARCHITECTURE.md / AZURE-PILOTO-BASIC.md / UI SPA."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
W, H = 1400, 900
BG = (248, 250, 252)
INK = (15, 23, 42)
MUTED = (71, 85, 105)
LINE = (148, 163, 184)
BOX = (255, 255, 255)
ACCENT = (14, 116, 144)
ACCENT2 = (15, 118, 110)
WARN = (180, 83, 9)


def font(size=18, bold=False):
    candidates = [
        r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\segoeui.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def new_img(h=H):
    img = Image.new("RGB", (W, h), BG)
    draw = ImageDraw.Draw(img)
    return img, draw


def rounded(draw, xy, fill=BOX, outline=LINE, width=2, radius=12):
    draw.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)


def title(draw, text, y=24):
    draw.text((40, y), text, fill=INK, font=font(26, True))


def subtitle(draw, text, y=58):
    draw.text((40, y), text, fill=MUTED, font=font(16))


def box_text(draw, xy, lines, fill=BOX, outline=LINE, title_line=None):
    rounded(draw, xy, fill=fill, outline=outline)
    x0, y0, x1, y1 = xy
    ty = y0 + 14
    if title_line:
        draw.text((x0 + 16, ty), title_line, fill=INK, font=font(17, True))
        ty += 28
    for line in lines:
        draw.text((x0 + 16, ty), line, fill=MUTED, font=font(15))
        ty += 22


def arrow(draw, a, b, color=ACCENT):
    draw.line([a, b], fill=color, width=3)
    x1, y1 = b
    draw.polygon([(x1, y1), (x1 - 8, y1 - 10), (x1 + 8, y1 - 10)], fill=color)


def save(img, name):
    path = OUT / name
    img.save(path, "PNG", optimize=True)
    print("wrote", path.name, img.size)


def fig1():
    img, d = new_img(980)
    title(d, "Figura 1. Arquitectura Strangler (as-built Credito.Modern)")
    subtitle(d, "Fuente: docs/ARCHITECTURE.md (2026-11-18) · proxy nginx/IIS · base SPA /app/")
    box_text(d, (80, 110, 1320, 210), [
        "Credito.Modern.Web — React + Vite + Ant Design",
        "base /app/ · JWT en memoria/storage · llamadas HTTPS /api/v1/*",
    ], title_line="Usuario (navegador)")
    box_text(d, (80, 260, 780, 430), [
        "/api/v1, /health  →  Credito.Modern.Api",
        "/app/             →  SPA (assets)",
        "resto             →  MVC legado Credito/Web",
        "Correlation: X-Correlation-ID",
    ], title_line="Proxy strangler (nginx / IIS)", fill=(236, 254, 255), outline=ACCENT)
    box_text(d, (820, 260, 1320, 430), [
        "Convive hasta smoke + OK de negocio",
        "RDLC opcional (fallback informes)",
        "Retiro por rebanada (SSD-00)",
    ], title_line="MVC legado", fill=(255, 247, 237), outline=WARN)
    box_text(d, (80, 480, 1320, 620), [
        ".NET Minimal APIs + JWT · Policies CreditoUser / roles MAESTRO",
        "ProblemDetails (RFC 7807) · rate limit login · CORS SPA",
    ], title_line="Credito.Modern.Api", fill=(240, 253, 250), outline=ACCENT2)
    box_text(d, (80, 670, 340, 820), ["Casos de uso", "DTOs", "Validation/"], title_line="Application")
    box_text(d, (360, 670, 620, 820), ["Dapper / SqlClient", "OCR Tesseract", "Integraciones"], title_line="Infrastructure")
    box_text(d, (640, 670, 900, 820), ["Contratos", "invariantes"], title_line="Domain")
    box_text(d, (920, 670, 1320, 820), [
        "Base única CREDITO",
        "usp_* + usp_FechaBD",
        "Una BD · muchas oficinas",
    ], title_line="SQL Server", fill=(239, 246, 255), outline=ACCENT)
    arrow(d, (700, 210), (700, 260))
    arrow(d, (430, 430), (430, 480))
    arrow(d, (700, 620), (700, 670))
    save(img, "figura-01-strangler.png")


def fig2():
    img, d = new_img(820)
    title(d, "Figura 2. Capas Credito.Modern (.NET) y dependencia")
    subtitle(d, "Api → Application → Domain; Infrastructure implementa Application · Web es cliente HTTP")
    layers = [
        (110, "Credito.Modern.Web", "SPA React/TS · Vite · Ant Design · design system Credix", (224, 242, 254)),
        (230, "Credito.Modern.Api", "Minimal APIs · JWT · CORS · ProblemDetails · /api/v1/*", (207, 250, 254)),
        (350, "Credito.Modern.Application", "Casos de uso · DTOs · Validation (SSD-12)", (204, 251, 241)),
        (470, "Credito.Modern.Domain", "Contratos / valores de dominio", (236, 253, 245)),
        (590, "Credito.Modern.Infrastructure", "Dapper · SQL usp_* · WhatsApp · OCR", (254, 243, 199)),
        (710, "SQL Server CREDITO", "Ledger único · usp_FechaBD · scripts deploy/sql/", (219, 234, 254)),
    ]
    for y, name, desc, fill in layers:
        box_text(d, (120, y, 1280, y + 95), [desc], title_line=name, fill=fill, outline=ACCENT)
        if y < 710:
            arrow(d, (700, y + 95), (700, y + 110))
    d.text((120, 780), "Tests: Credito.Modern.Tests (endpoints / contratos)", fill=MUTED, font=font(15))
    save(img, "figura-02-capas.png")


def fig3():
    img, d = new_img(860)
    title(d, "Figura 3. Una base CREDITO y muchas oficinas (tenancy lógico)")
    subtitle(d, "Decisión 2026-10-24 · MAESTRO.Oficina · claim JWT vendix:oficina_id · usp_TransferirBoveda")
    box_text(d, (320, 120, 1080, 250), [
        "Un solo ledger físico (local o Azure SQL)",
        "Filas con OficinaId en crédito, caja, bóveda",
        "UsuarioOficina · UsuarioRol · RolMenu · usp_MenuLst",
    ], title_line="SQL Server · base CREDITO", fill=(219, 234, 254), outline=ACCENT)
    offices = [
        (80, "Central Huamanga", "IndPrincipal · fondea · Tablero Red · cierre gerencial", (204, 251, 241)),
        (400, "Huanta", "Caja / bóveda propias · menú acotado · JWT oficina", (236, 254, 255)),
        (720, "Pichari", "Caja / bóveda propias · menú acotado · JWT oficina", (236, 254, 255)),
        (1040, "Andahuaylas", "Caja / bóveda propias · menú acotado · JWT oficina", (236, 254, 255)),
    ]
    for x, name, desc, fill in offices:
        box_text(d, (x, 320, x + 280, 480), [desc], title_line=name, fill=fill)
        arrow(d, (x + 140, 320), (700, 250))
    box_text(d, (80, 540, 1320, 720), [
        "Escrituras: CajaCreditoWriteGuards → oficina del JWT = oficina del cuerpo",
        "Fondeo Central→sucursal y remesa inversa: usp_TransferirBoveda (mismo ledger)",
        "Sucursal en consolidado de red: HTTP 403 · no hay BD por sede ni reconciliación nocturna",
    ], title_line="Seguridad y liquidez", fill=(255, 255, 255), outline=ACCENT2)
    save(img, "figura-03-multisucursal.png")


def fig4():
    img, d = new_img(780)
    title(d, "Figura 4. Pipeline CI/CD del piloto Credix")
    subtitle(d, "Workflows: credito-modern-quality.yml · publish-api-container.yml · rama Eber-migracion")
    box_text(d, (80, 120, 400, 280), [
        "Repo Spec74/Credito-Personal",
        "rama Eber-migracion",
        "Credito/modern/*",
    ], title_line="GitHub", fill=(241, 245, 249))
    box_text(d, (460, 120, 860, 280), [
        "dotnet build / test",
        "npm build / Vitest",
        "calidad FE/BE",
    ], title_line="GitHub Actions · quality", fill=(224, 242, 254))
    box_text(d, (920, 120, 1320, 280), [
        "ghcr.io/spec74/credito-api:basic",
        "Dockerfile + Tesseract OCR",
        "publish-api-container",
    ], title_line="GHCR", fill=(254, 243, 199))
    box_text(d, (80, 360, 640, 560), [
        "App Service contenedor api-credito-ocr",
        "Plan B1 Linux · WEBSITES_PORT=8080",
        "Azure SQL CREDITO (DTU Basic)",
        "rg-credito-basic",
    ], title_line="Microsoft Azure", fill=(204, 251, 241), outline=ACCENT2)
    box_text(d, (700, 360, 1320, 560), [
        "Cloudflare Workers+Assets: credito-personal.*.workers.dev",
        "Vercel (canónico paralelo): credito-personal.vercel.app",
        "VITE_API_BASE_URL → API Azure /api/v1",
        "CORS BrowserCors__AllowedOrigins en App Service",
    ], title_line="SPA (edge)", fill=(224, 242, 254), outline=ACCENT)
    arrow(d, (400, 200), (460, 200))
    arrow(d, (860, 200), (920, 200))
    arrow(d, (1120, 280), (1120, 360))
    arrow(d, (250, 280), (250, 360))
    save(img, "figura-04-cicd.png")


def fig_ui(name, titulo, bloques):
    img, d = new_img(820)
    title(d, titulo)
    subtitle(d, "Esquema estructural as-built (código SPA) · sustituir/complementar con captura autenticada en Word")
    y = 110
    for tit, lines, fill in bloques:
        h = 56 + 22 * len(lines)
        box_text(d, (80, y, 1320, y + h), lines, title_line=tit, fill=fill)
        y += h + 18
    save(img, name)


def fig6():
    fig_ui(
        "figura-06-consulta-credito.png",
        "Figura 6. Consulta de crédito — anatomía de /credito/consulta",
        [
            ("CredixPage · título Créditos · breadcrumb Inicio / Crédito / Créditos", [
                "Stats del crédito activo (cuando hay selección)",
            ], (241, 245, 249)),
            ("Barra cliente (CreditoConsultaClienteBar)", [
                "Búsqueda por persona / crédito · oficina de sesión · limpiar consulta",
            ], (224, 242, 254)),
            ("CredixPanel Crédito {id} · guideId=credito-panel", [
                "Toolbar: CreditoConsultaAccionesCredito (cobrar, mora, anular, prorrogar, reprogramar)",
                "Impresos: CreditoConsultaImpresosBar · Resumen: CreditoConsultaResumenCredito",
            ], (204, 251, 241)),
            ("Tabs (credito-consulta-tabs)", [
                "Plan de pago · Gestión (CreditoConsultaGestionPanel) · Movimientos",
                "Datos vía usp_*: fetchEstadoPlanPago / fetchMovimientosCredito — sin recalcular en FE",
            ], (236, 254, 255)),
        ],
    )


def fig7():
    fig_ui(
        "figura-07-caja-diario.png",
        "Figura 7. Caja diario — anatomía de /caja/diario",
        [
            ("CredixPage · sesión de caja (fetchCajaDiarioSesion)", [
                "Stats: saldo inicial, entradas, salidas, neto · CajaDiarioOperacionesBar",
            ], (241, 245, 249)),
            ("Tabs operativas (resolveCajaDiarioTab)", [
                "Cobranzas · Desembolsos · Egreso / Ingreso · Arqueo",
                "CobranzasTab: cobro de cuotas con paridad usp_* y guards de oficina JWT",
            ], (224, 242, 254)),
            ("Sincronización", [
                "invalidateCajaOperacion · recalcularCajaDiario · alertas sin sesión",
            ], (254, 243, 199)),
        ],
    )


def fig8():
    fig_ui(
        "figura-08-boveda.png",
        "Figura 8. Bóveda — anatomía de /tesoreria/boveda",
        [
            ("CredixPage · título Bóveda · stats saldo inicial/entradas/salidas/final", [
                "Tags: Principal|Temporal · Abierta|Cerrada · bovedaId · Actualizar / Informe",
            ], (241, 245, 249)),
            ("Liquidez de efectivo (BovedaEstadoDineroPanel)", [
                "fetchBovedaEstadoDinero · capas medios red (fetchBovedaMediosRed)",
            ], (204, 251, 241)),
            ("Operaciones (BovedaOperacionesPanel) + Historial (BovedaHistorialGrillas)", [
                "Transferencias / fondeo-remesa · Central puede elegir sede en historial",
                "Descuadre |deltaMedios| > 0.01 → alerta de error",
            ], (236, 254, 255)),
        ],
    )


def fig9():
    fig_ui(
        "figura-09-apariencia-onboarding.png",
        "Figura 9. Apariencia + Aprender CrediX (SSD-19 / SSD-20)",
        [
            ("/configuracion/apariencia · preferencias en este navegador", [
                "Menú: contraído | expandido",
                "Tema: automático | claro | oscuro (WCAG 2.2 AA en oscuro)",
                "Densidad: automática | compacta | cómoda",
                "Vista de inicio: Dashboard | Última visita · Ancho: estándar | amplio",
            ], (224, 242, 254)),
            ("Panel Aprender CrediX · CredixGuideChecklist · guideId=shell-help", [
                "15 tips en 5 grupos · revelación pull (Tour mask=false)",
                "Onboarding contextual por módulo (SSD-20)",
            ], (204, 251, 241)),
        ],
    )


def fig10():
    img, d = new_img(860)
    title(d, "Figura 10. Despliegue en la nube (piloto documentado)")
    subtitle(d, "Fuente: AZURE-PILOTO-BASIC.md + CLOUDFLARE-PAGES.md (2026-11)")
    box_text(d, (520, 110, 880, 190), ["Navegadores de personal"], title_line="Usuarios")
    box_text(d, (80, 240, 640, 420), [
        "https://credito-personal.sulcaparedescristian.workers.dev",
        "https://credito-personal.vercel.app",
        "Build Vite · VITE_API_BASE_URL → API /api/v1",
    ], title_line="SPA Credito.Modern.Web", fill=(224, 242, 254), outline=ACCENT)
    box_text(d, (760, 240, 1320, 420), [
        "api-credito-ocr (contenedor GHCR)",
        "…westcentralus-01.azurewebsites.net",
        "Tesseract OCR · JWT · puerto 8080",
    ], title_line="Azure App Service", fill=(204, 251, 241), outline=ACCENT2)
    box_text(d, (760, 480, 1320, 660), [
        "sql-credito-basic.database.windows.net",
        "Database CREDITO · DTU Basic",
        "usp_* · misma constitución que on-prem",
    ], title_line="Azure SQL", fill=(219, 234, 254), outline=ACCENT)
    box_text(d, (80, 480, 640, 660), [
        "Hasta cutover firmado (SSD-00)",
        "Proxy nginx/IIS · resto → MVC",
        "RDLC legacy opcional",
    ], title_line="Strangler on-prem (opcional)", fill=(255, 247, 237), outline=WARN)
    arrow(d, (700, 190), (360, 240))
    arrow(d, (700, 190), (1040, 240))
    arrow(d, (1040, 420), (1040, 480))
    arrow(d, (360, 420), (900, 330))
    save(img, "figura-10-despliegue-nube.png")


if __name__ == "__main__":
    fig1(); fig2(); fig3(); fig4()
    fig6(); fig7(); fig8(); fig9(); fig10()
    print("done")
