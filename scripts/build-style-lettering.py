"""Generate 400-weight Inter outline data for Latin/Azerbaijani SVG labels.
Requires fonttools, brotli and uharfbuzz (build-time only)."""
from io import BytesIO
from pathlib import Path
import json

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
assets = root / 'node_modules/@fontsource-variable/inter/files'
chars = ''.join(chr(i) for i in range(32, 127)) + 'ÇçĞğİıÖöŞşÜüƏəÂâÉéÑñßÅåÆæ'
glyphs, kern = {}, {}

for subset in ('latin', 'latin-ext'):
    font = TTFont(assets / f'inter-{subset}-wght-normal.woff2')
    font.flavor = None
    sfnt = BytesIO()
    font.save(sfnt)
    engine = hb.Font(hb.Face(sfnt.getvalue()))
    glyph_set = font.getGlyphSet()
    cmap = font.getBestCmap()
    selected = {c: cmap[ord(c)] for c in chars if ord(c) in cmap}
    for char, name in selected.items():
        glyph = glyph_set[name]
        pen = SVGPathPen(glyph_set)
        glyph.draw(pen)
        glyphs[char] = [glyph.width, pen.getCommands()]

    def width(text):
        buf = hb.Buffer()
        buf.add_str(text)
        buf.guess_segment_properties()
        hb.shape(engine, buf, {'kern': True, 'liga': False, 'clig': False})
        return sum(p.x_advance for p in buf.glyph_positions)

    for a in selected:
        for b in selected:
            change = width(a + b) - glyphs[a][0] - glyphs[b][0]
            if change:
                kern[a+b] = change

assert all(c in glyphs for c in chars)
output = root / 'public/style-lettering.js'
output.write_text('// Generated from Inter Regular; see docs/STYLE-LETTERING-OFL.txt.\n'
                  + 'export const glyphs='+json.dumps(glyphs, ensure_ascii=False, separators=(',',':'))+'\n'
                  + 'export const kerning='+json.dumps(kern, ensure_ascii=False, separators=(',',':'))+'\n',encoding='utf8')
