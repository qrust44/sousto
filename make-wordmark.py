# Writes the wordmark as plain SVG paths, so it works anywhere without the font:
# "soust" in Unbounded 800 and the bitten ring as the last o (same numbers as RING in js/app.js).
# Needs fonttools: pip install fonttools brotli
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

D, S = .68, .168            # ring height and thickness in em
SPACING = -.04              # letter-spacing in em
font = instantiateVariableFont(TTFont("fonts/unbounded-latin-wght-normal.woff2"), {"wght": 800})
upm = font["head"].unitsPerEm
gs, cmap = font.getGlyphSet(), font.getBestCmap()
E = 100                     # 1 em = 100 units in the SVG

def word(ink, ring, name):
    x, paths = 0.0, []
    for ch in "soust":
        g = gs[cmap[ord(ch)]]
        pen = SVGPathPen(gs)
        # font units -> SVG: scale to E, flip y, baseline at y = 0
        g.draw(TransformPen(pen, (E / upm, 0, 0, -E / upm, x, 0)))
        paths.append(pen.getCommands())
        x += g.width * E / upm + SPACING * E
    H = D / .84 * E                       # ring box, same as ringO() in app.js
    bottom = (.2875 - H / E / 2) * E      # vertical-align of the box, in units above the baseline
    x0 = x + SPACING * E * 0              # margin-left: -.04em already in x via spacing
    s = H / 100
    sw = S / (D / .84) * 100; r = 42 - sw / 2
    top = -(bottom + H)
    bites = "".join(f'<circle cx="{x0 + cx * s:.2f}" cy="{top + cy * s:.2f}" r="{13.5 * s:.2f}"/>' for cx, cy in [(67.1, 11.6), (79.7, 20.3), (88.4, 32.9)])
    w = x0 + H + 2
    asc = -(.2875 * E + H / 2) - 2
    hgt = (.2875 * E + H / 2) + 2 - min(asc, -E * .62)
    vb_y = min(asc, -E * .64)
    vb_h = -vb_y + max(-bottom, 2) + 2
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 {vb_y:.1f} {w + 2:.1f} {vb_h:.1f}" role="img" aria-label="sousto">
<path fill="{ink}" d="{' '.join(paths)}"/>
<mask id="b" maskUnits="userSpaceOnUse" x="{x0 - 10:.1f}" y="{top - 10:.1f}" width="{H + 20:.1f}" height="{H + 20:.1f}"><rect x="{x0 - 10:.1f}" y="{top - 10:.1f}" width="{H + 20:.1f}" height="{H + 20:.1f}" fill="#fff"/>{bites}</mask>
<circle cx="{x0 + 50 * s:.2f}" cy="{top + 50 * s:.2f}" r="{r * s:.2f}" fill="none" stroke="{ring}" stroke-width="{sw * s:.2f}" mask="url(#b)"/>
</svg>
'''
    open(f"icons/{name}", "w").write(svg)

word("#1f3119", "#8fae3f", "wordmark.svg")        # on light backgrounds
word("#eef3e2", "#9cbd52", "wordmark-light.svg")  # on dark backgrounds
