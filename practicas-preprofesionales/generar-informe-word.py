# -*- coding: utf-8 -*-
"""Genera borrador Word del informe UNSCH: Arial 12, márgenes 3,5/2,5, APA-ish."""
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

ROOT = Path(__file__).resolve().parent
MD = ROOT / "INFORME-PRACTICAS-PREPROFESIONALES-MIGRACION-CREDIX.md"
OUT = ROOT / "INFORME-PRACTICAS-PREPROFESIONALES-MIGRACION-CREDIX.docx"
LOGO = ROOT / "assets" / "logo-unsch-vertical.png"
FIG_DIR = ROOT / "figuras"


def set_run_font(run, size=12, bold=False, italic=False):
    run.font.name = "Arial"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Arial")
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic


def configure_section(doc):
    sec = doc.sections[0]
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.left_margin = Cm(3.5)
    sec.right_margin = Cm(2.5)
    sec.top_margin = Cm(2.5)
    sec.bottom_margin = Cm(2.5)


def style_paragraph(p, *, first_line=True, center=False, single=False):
    pf = p.paragraph_format
    pf.line_spacing = 1.0 if single else 1.5
    pf.space_after = Pt(0)
    pf.space_before = Pt(0)
    if center:
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pf.first_line_indent = Cm(0)
    elif first_line:
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        pf.first_line_indent = Cm(1.25)
    else:
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        pf.first_line_indent = Cm(0)


def add_body(doc, text, *, first_line=True, center=False, italic=False, bold=False, single=False):
    p = doc.add_paragraph()
    style_paragraph(p, first_line=first_line, center=center, single=single)
    run = p.add_run(text)
    set_run_font(run, italic=italic, bold=bold)
    return p


def add_heading(doc, text, level=1):
    p = doc.add_paragraph()
    style_paragraph(p, first_line=False)
    pf = p.paragraph_format
    pf.first_line_indent = Cm(-0.75)
    pf.left_indent = Cm(0.75)
    run = p.add_run(text)
    set_run_font(run, bold=True)
    return p


def add_ref(doc, text):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.line_spacing = 1.0
    pf.first_line_indent = Cm(-1.25)
    pf.left_indent = Cm(1.25)
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    run = p.add_run(text)
    set_run_font(run)
    return p


def insert_logo(doc):
    if not LOGO.exists():
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    run.add_picture(str(LOGO), width=Cm(4.5))


def insert_figure_if_named(doc, line: str):
    """Si la línea menciona figura-NN, inserta el PNG correspondiente."""
    import re

    m = re.search(r"figura-(\d{2})", line, re.I)
    if not m:
        return False
    path = FIG_DIR / f"figura-{m.group(1)}-*.png"
    matches = list(FIG_DIR.glob(f"figura-{m.group(1)}-*.png"))
    if not matches:
        return False
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    run.add_picture(str(matches[0]), width=Cm(14.0))
    return True


def flush_table(doc, table_buffer):
    if not table_buffer:
        return
    rows = [r for r in table_buffer if not set(r.replace("|", "").strip()) <= set("-: ")]
    parsed = []
    for r in rows:
        cells = [c.strip() for c in r.strip().strip("|").split("|")]
        if cells:
            parsed.append(cells)
    if len(parsed) < 2:
        table_buffer.clear()
        return
    cols = max(len(r) for r in parsed)
    table = doc.add_table(rows=len(parsed), cols=cols)
    table.style = "Table Grid"
    for i, row in enumerate(parsed):
        for j in range(cols):
            cell = table.cell(i, j)
            cell.text = row[j] if j < len(row) else ""
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.line_spacing = 1.0
                for run in paragraph.runs:
                    set_run_font(run, size=10, bold=(i == 0))
    doc.add_paragraph()
    table_buffer.clear()


def parse_and_write(doc, lines):
    in_code = False
    in_refs = False
    table_buffer = []
    cover_done_logo = False

    for raw in lines:
        line = raw.rstrip("\n")
        stripped = line.strip()

        if stripped.startswith("```"):
            flush_table(doc, table_buffer)
            in_code = not in_code
            if in_code:
                add_body(doc, "[Diagrama / código — ver figura PNG o redibujar en Word]", first_line=False, italic=True)
            continue

        if in_code:
            continue

        if stripped.startswith("|") and "|" in stripped[1:]:
            table_buffer.append(stripped)
            continue
        else:
            flush_table(doc, table_buffer)

        if stripped.startswith("> "):
            continue

        if stripped == "# CARÁTULA" and not cover_done_logo:
            insert_logo(doc)
            cover_done_logo = True
            continue

        if stripped.startswith("![Logo"):
            if not cover_done_logo:
                insert_logo(doc)
                cover_done_logo = True
            continue

        if stripped.startswith("# "):
            title = stripped[2:].strip()
            if "REFERENCIAS" in title.upper():
                in_refs = True
            add_heading(doc, title, level=1)
            continue

        if stripped.startswith("## "):
            add_heading(doc, stripped[3:].strip(), level=2)
            continue

        if stripped.startswith("### "):
            add_heading(doc, stripped[4:].strip(), level=3)
            continue

        if not stripped:
            continue

        # APA-ish captions
        if stripped.startswith("**Tabla ") or stripped.startswith("**Figura "):
            # **Tabla 1.** Title  OR  **Figura 1.** Title
            import re

            m = re.match(r"\*\*(Tabla|Figura)\s+(\d+)\.?\*\*\s*(.*)", stripped)
            if m:
                kind, num, rest = m.group(1), m.group(2), m.group(3).strip(" .")
                p = doc.add_paragraph()
                style_paragraph(p, first_line=False, single=True)
                r1 = p.add_run(f"{kind} {num}")
                set_run_font(r1, bold=True)
                if rest:
                    p2 = doc.add_paragraph()
                    style_paragraph(p2, first_line=False, single=True)
                    r2 = p2.add_run(rest)
                    set_run_font(r2, italic=True)
                continue

        if stripped.startswith("*Fuente:") or stripped.startswith("*Nota."):
            note = stripped.strip("*")
            if not note.lower().startswith("nota."):
                note = "Nota. " + note.replace("Fuente:", "").strip()
            p = doc.add_paragraph()
            style_paragraph(p, first_line=False, single=True)
            label, _, rest = note.partition(".")
            r0 = p.add_run(label + ".")
            set_run_font(r0, italic=True, size=10)
            r1 = p.add_run(rest)
            set_run_font(r1, size=10)
            insert_figure_if_named(doc, stripped)
            continue

        if in_refs and not stripped.startswith("#"):
            add_ref(doc, stripped.lstrip("- ").strip())
            continue

        # strip simple md bold/italic markers for body
        text = stripped.replace("**", "").replace("***", "").replace("`", "")
        add_body(doc, text, first_line=True)

    flush_table(doc, table_buffer)


def main():
    text = MD.read_text(encoding="utf-8")
    lines = text.splitlines()
    doc = Document()
    configure_section(doc)
    parse_and_write(doc, lines)
    doc.save(OUT)
    print(f"Wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
