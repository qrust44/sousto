"""Ikony Sousto: kruh s ukousnutým kouskem (python3 make-icons.py, potřebuje Pillow)."""
import math
from PIL import Image, ImageDraw

PICK = (34, 53, 28, 255)
PIS = (181, 208, 106, 255)

def ring(size, scale, bg, fg):
    S = size * 4  # kreslí se 4x větší a pak se zmenší kvůli hladkým hranám
    img = Image.new("RGBA", (S, S), bg)
    m = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(m)
    u = S / 100 * scale
    c = S / 2
    ro, ri = 42 * u, 26 * u
    d.ellipse([c - ro, c - ro, c + ro, c + ro], fill=255)
    d.ellipse([c - ri, c - ri, c + ri, c + ri], fill=0)
    for deg in (-66, -45, -24):  # tři oblouky kousnutí vpravo nahoře
        a = math.radians(deg)
        x, y, r = c + 42 * u * math.cos(a), c + 42 * u * math.sin(a), 13.5 * u
        d.ellipse([x - r, y - r, x + r, y + r], fill=0)
    img.paste(Image.new("RGBA", (S, S), fg), (0, 0), m)
    return img.resize((size, size), Image.LANCZOS)

ring(192, .78, PICK, PIS).save("icons/icon-192.png")
ring(512, .78, PICK, PIS).save("icons/icon-512.png")
ring(512, .62, PICK, PIS).save("icons/maskable-512.png")
ring(180, .74, PICK, PIS).save("icons/apple-touch-icon.png")
ring(64, 1.0, (0, 0, 0, 0), PICK).save("icons/favicon-64.png")
ring(32, .84, PICK, PIS).save("icons/favicon-32.png")
ring(180, .74, PICK, PIS).save("icons/favicon-180.png")
