"""Compila el perfil en PDF desde datos.json, perfil.md y las figuras."""
import json
import os
import re
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, CondPageBreak, Frame, Image, KeepTogether, PageBreak,
                                PageTemplate, Paragraph, Spacer, Table, TableStyle)

ROOT = Path(__file__).resolve().parent
DATA = json.loads((ROOT / "datos.json").read_text(encoding="utf-8"))
WIDTH, HEIGHT = letter
LEFT, RIGHT, TOP, BOTTOM = 3*cm, 2.5*cm, 2.5*cm, 2.5*cm
AREA = WIDTH - LEFT - RIGHT
fonts = Path(os.environ.get("ARIAL_DIR", r"C:\Windows\Fonts"))
for name, filename in [("Arial", "arial.ttf"), ("ArialBd", "arialbd.ttf"), ("ArialIt", "ariali.ttf")]:
    pdfmetrics.registerFont(TTFont(name, str(fonts / filename)))
pdfmetrics.registerFontFamily("Arial", normal="Arial", bold="ArialBd", italic="ArialIt")


def style(name, face="Arial", size=12, leading=18, align=TA_JUSTIFY, **extra):
    return ParagraphStyle(name, fontName=face, fontSize=size, leading=leading,
                          alignment=align, textColor=colors.black, **extra)


body = style("Texto", spaceAfter=7)
chapter = style("Capítulo", "ArialBd", 17, 23, TA_LEFT, spaceAfter=15, keepWithNext=True)
section = style("Sección", "ArialBd", 13, 18, TA_LEFT, spaceBefore=5, spaceAfter=6, keepWithNext=True)
cover_line = style("Portada", align=TA_CENTER, spaceAfter=6)
cover_title = style("Título", "ArialBd", 24, 30, TA_CENTER)
caption = style("Leyenda", "ArialIt", 12, 16, TA_LEFT, spaceBefore=5, spaceAfter=9)
cell = style("Celda", align=TA_LEFT)
cell_head = style("Cabecera", "ArialBd", align=TA_LEFT)
reference = style("Referencia", align=TA_LEFT, leftIndent=20, firstLineIndent=-20, spaceAfter=6)
listitem = style("Enumeración", leftIndent=15, firstLineIndent=-15, spaceAfter=4)


def enlace(match):
    url = match.group()
    return "<link href=" + quoteattr(url) + ">" + escape(url) + "</link>"


def rich(text):
    parts = re.split(r"(https?://\S+)", text)
    return "".join(enlace(re.match(r".+", t)) if t.startswith(("http://", "https://")) else escape(t) for t in parts)


def cuadro(data):
    frac = [0.50, 0.50] if len(data[0]) == 2 else ([0.52, 0.21, 0.27] if len(data[0]) == 3 else [0.19, 0.26, 0.26, 0.29])
    text = [[Paragraph(escape(s), cell_head if i == 0 else cell) for s in row] for i, row in enumerate(data)]
    table = Table(text, colWidths=[AREA*f for f in frac], repeatRows=1, hAlign="LEFT")
    table.setStyle(TableStyle([
        ("VALIGN", (0,0), (-1,-1), "TOP"), ("BACKGROUND", (0,0), (-1,0), colors.HexColor("#eeeeee")),
        ("LINEBELOW", (0,0), (-1,0), .8, colors.black), ("LINEBELOW", (0,1), (-1,-1), .3, colors.HexColor("#777777")),
        ("LEFTPADDING", (0,0), (-1,-1), 5), ("RIGHTPADDING", (0,0), (-1,-1), 5),
        ("TOPPADDING", (0,0), (-1,-1), 4), ("BOTTOMPADDING", (0,0), (-1,-1), 4)]))
    return table


def figura(line):
    name, legend = re.fullmatch(r"\[\[fig:([\w-]+)\|(.+)\]\]", line).groups()
    file = ROOT / "figuras" / (name + (".jpg" if name == "figma" else ".png"))
    w, h = ImageReader(str(file)).getSize()
    maxheight = {"figma":285, "01-contexto":170, "02-contenedores":263, "03-componentes":400}[name]
    scale = min(AREA / w, maxheight / h)
    return KeepTogether([Image(str(file), width=w*scale, height=h*scale), Paragraph(escape(legend), caption)])


def pie(canvas, doc):
    if doc.page > 1:
        canvas.saveState()
        canvas.setFont("Arial", 12)
        canvas.drawRightString(WIDTH-RIGHT, 1.55*cm, str(doc.page-1))
        canvas.restoreState()


def build():
    doc = BaseDocTemplate(str(ROOT / "Perfil-Sakila.pdf"), pagesize=letter,
                          title="Club de Videos Sakila — Perfil de proyecto",
                          author=", ".join(DATA["integrantes"].splitlines()))
    frame = Frame(LEFT, BOTTOM, AREA, HEIGHT - TOP - BOTTOM,
                  leftPadding=0, bottomPadding=0, topPadding=0, rightPadding=0)
    doc.addPageTemplates(PageTemplate(id="Carta", frames=[frame], onPage=pie))
    story = [Paragraph("Universidad Católica Boliviana «San Pablo»", cover_line),
             Paragraph("Facultad de Ingeniería · Carrera de Ingeniería de Sistemas", cover_line),
             Spacer(1, 70), Paragraph("Club de Videos Sakila", cover_title),
             Spacer(1, 14), Paragraph("Diseño e implementación de un videoclub web responsivo", cover_line),
             Paragraph("Perfil de proyecto de asignatura", cover_line), Spacer(1, 80)]
    for line in ["Tecnologías Web I · SIS-214", "Docente: Ing. M.Sc. Miguel Angel Pacheco Arteaga",
                 "Integrantes", *DATA["integrantes"].splitlines(), "Paralelo: " + DATA["paralelo"], "La Paz, Bolivia"]:
        story.append(Paragraph(escape(line), cover_line))
    story.append(PageBreak())
    text = (ROOT / "perfil.md").read_text(encoding="utf-8")
    text = re.sub(r"\{\{(\w+)\}\}", lambda m: DATA[m[1]], text)
    bibliography = False
    for block in re.split(r"\n\s*\n", text.strip()):
        if block == "---pagina---":
            story.append(PageBreak())
        elif block.startswith("# "):
            story.append(CondPageBreak(155))
            story.append(Paragraph(escape(block[2:]), chapter))
            bibliography = block == "# Referencias"
        elif block.startswith("## "):
            story.append(Paragraph(escape(block[3:]), section))
        elif block.startswith("|"):
            story.extend([cuadro([[c.strip() for c in row.strip("|").split("|")] for row in block.splitlines()]), Spacer(1, 8)])
        elif block.startswith("[[fig:"):
            story.append(figura(block))
        elif re.match(r"^\d+\. ", block):
            story.extend(Paragraph(rich(row), listitem) for row in block.splitlines())
        else:
            story.append(Paragraph(rich(block), reference if bibliography else (cell if "https://" in block else body)))
    doc.build(story)


if __name__ == "__main__":
    build()
