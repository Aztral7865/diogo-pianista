"""Gera public/favicon.svg: o "D" da Bodoni Moda (a mesma fonte do site) em marfim sobre o fundo escuro.

Uso: python tools/pipeline/favicon.py
Precisa de: pip install fonttools brotli (lê a fonte direto de node_modules/@fontsource-variable/bodoni-moda).
"""
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / "node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-standard-normal.woff2"
OUT = ROOT / "public/favicon.svg"

BACKGROUND = "#0F0D0B"
IVORY = "#ECE4D3"
BRASS = "#B79A62"
SIZE = 64          # viewBox
GLYPH_HEIGHT = 40  # altura de maiúscula do "D" dentro do quadrado

font = TTFont(FONT)
# corpo pequeno (opsz baixo) e peso firme: hastes que ainda aparecem em 16 px
axes = {a.axisTag: a for a in font["fvar"].axes}
pins = {}
if "opsz" in axes:
    pins["opsz"] = axes["opsz"].minValue
if "wght" in axes:
    pins["wght"] = min(axes["wght"].maxValue, 700)
font = instantiateVariableFont(font, pins)

glyphs = font.getGlyphSet()
name = font.getBestCmap()[ord("D")]
bounds = BoundsPen(glyphs)
glyphs[name].draw(bounds)
x0, y0, x1, y1 = bounds.bounds
scale = GLYPH_HEIGHT / (y1 - y0)
w = (x1 - x0) * scale
# y da fonte cresce para cima; no SVG cresce para baixo
dx = (SIZE - w) / 2 - x0 * scale
baseline = (SIZE + GLYPH_HEIGHT) / 2 - 2  # um pouco acima do centro óptico, deixa lugar para o fio
pen = SVGPathPen(glyphs)
glyphs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, dx, baseline + y0 * scale)))

rule_y = baseline + 6
svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}">
  <rect width="{SIZE}" height="{SIZE}" fill="{BACKGROUND}"/>
  <path fill="{IVORY}" d="{pen.getCommands()}"/>
  <rect x="{SIZE / 2 - 9:.1f}" y="{rule_y:.1f}" width="18" height="2" fill="{BRASS}"/>
</svg>
"""
OUT.write_text(svg, encoding="utf-8")
print(f"{OUT.relative_to(ROOT)}: {len(svg)} bytes (pins {pins})")
