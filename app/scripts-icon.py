# Draws the Mac app icon: Sweepy "Mochi" on a Night tile (BRAND.md §4). Same 200-unit geometry as BRANDMARK in src/app.js.
# Run: python3 scripts-icon.py [out.png]  (SWEEPY_TILE=FFFFFF for another tile colour) -> src-tauri/icons/app-icon.png (then `npx tauri icon src-tauri/icons/app-icon.png`)
from PIL import Image, ImageDraw, ImageFilter

SS = 4                                   # supersample for smooth edges
S = 1024 * SS
BODY, INK, CHEEK = (183, 163, 255, 255), (28, 21, 48, 255), (255, 122, 156, 255)
import os, sys
TILE = os.environ.get('SWEEPY_TILE', '1F1A2E')    # flat Night tile (hex); no gradients anywhere
TOP = BOTTOM = tuple(int(TILE[i:i + 2], 16) for i in (0, 2, 4))

im = Image.new('RGBA', (S, S), (0, 0, 0, 0))

# Apple icon grid: 824 px tile, 185 px corner radius, flat colour
pad, rad = 100 * SS, 185 * SS
grad = Image.new('RGBA', (1, 256))
for y in range(256):
    t = y / 255
    grad.putpixel((0, y), tuple(int(a + (b - a) * t) for a, b in zip(TOP, BOTTOM)) + (255,))
grad = grad.resize((S - 2 * pad, S - 2 * pad))
mask = Image.new('L', grad.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, grad.size[0] - 1, grad.size[1] - 1), radius=rad, fill=255)
im.paste(grad, (pad, pad), mask)
# faint light rim so a dark tile still has an edge on a dark Dock or desktop
if sum(TOP) < 240:
    ImageDraw.Draw(im).rounded_rectangle((pad, pad, S - pad - 1, S - pad - 1), radius=rad, outline=(255, 255, 255, 34), width=3 * SS)

# Mochi: 200-unit drawing, body spans x 17..183, y 34..180. Scaled to 680 px wide (82% of the tile), sitting slightly low.
k = 680 * SS / 166
ox, oy = S / 2 - 100 * k, S / 2 + 14 * SS - 107 * k
P = lambda x, y: (ox + x * k, oy + y * k)

# soft shadow under it, so it sits on the tile
sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
x0, y0 = P(40, 170); x1, y1 = P(160, 190)
ImageDraw.Draw(sh).ellipse((x0, y0, x1, y1), fill=(123, 96, 237, 46))
im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(14 * SS)))

d = ImageDraw.Draw(im)
def cubic(p0, p1, p2, p3, n=240):
    return [tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * e for a, b, c, e in zip(p0, p1, p2, p3))
            for t in (i / n for i in range(n + 1))]
segs = [((100, 34), (152, 34), (182, 72), (183, 120)), ((183, 120), (184, 162), (150, 180), (100, 180)),
        ((100, 180), (50, 180), (16, 162), (17, 120)), ((17, 120), (18, 72), (48, 34), (100, 34))]
d.polygon([P(*pt) for s in segs for pt in cubic(*s)], fill=BODY)

def quad(start, c, e, w):               # SVG "q" (relative) stroke with round caps: a round pen dragged along the curve
    r = w * k / 2
    for i in range(801):
        t = i / 800
        x = (1 - t) ** 2 * start[0] + 2 * (1 - t) * t * (start[0] + c[0]) + t * t * (start[0] + e[0])
        y = (1 - t) ** 2 * start[1] + 2 * (1 - t) * t * (start[1] + c[1]) + t * t * (start[1] + e[1])
        px, py = P(x, y)
        d.ellipse((px - r, py - r, px + r, py + r), fill=INK)
quad((71, 109), (10, -11), (20, 0), 7)   # eyes
quad((109, 109), (10, -11), (20, 0), 7)
quad((89, 127), (11, 9), (22, 0), 7)     # smile
for cx in (58, 142):                     # cheeks: strong enough pink to read at Dock and menu sizes
    x0, y0 = P(cx - 14, 127 - 8); x1, y1 = P(cx + 14, 127 + 8)
    d.ellipse((x0, y0, x1, y1), fill=CHEEK)

im.resize((1024, 1024), Image.LANCZOS).save(sys.argv[1] if len(sys.argv) > 1 else 'src-tauri/icons/app-icon.png')
print('icon drawn')
