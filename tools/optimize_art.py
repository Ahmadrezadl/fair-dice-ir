"""Converts Codex-generated art in art-src/ (PNG, large) into web-ready WebP in apps/web/public/art/.

- icon-*, game-*, logo-mark: trimmed to the object's alpha bounding box, centred on a square
  transparent canvas with a small margin (so every icon has the same visual weight), 384px.
- hero / page-* / how-* / og-bg / page-404: resized for the web, opaque WebP.
- favicons / app icons are derived from logo-mark.
Usage: python tools/optimize_art.py
"""
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art-src")
OUT = os.path.join(ROOT, "apps", "web", "public", "art")
APP = os.path.join(ROOT, "apps", "web", "app")
os.makedirs(OUT, exist_ok=True)

def square_icon(im: Image.Image, size: int, margin: float = 0.06) -> Image.Image:
    im = im.convert("RGBA")
    alpha = im.getchannel("A").point(lambda a: 255 if a > 24 else 0)
    bbox = alpha.getbbox() or (0, 0, im.width, im.height)
    obj = im.crop(bbox)
    side = int(max(obj.width, obj.height) * (1 + 2 * margin))
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(obj, ((side - obj.width) // 2, (side - obj.height) // 2), obj)
    return canvas.resize((size, size), Image.LANCZOS)

def save_webp(im: Image.Image, name: str, quality: int = 82):
    path = os.path.join(OUT, name)
    im.save(path, "WEBP", quality=quality, method=6)
    return os.path.getsize(path)

done = []
for f in sorted(os.listdir(SRC)):
    if not f.endswith(".png") or f.startswith("mockup"):
        continue
    name = f[:-4]
    im = Image.open(os.path.join(SRC, f))
    if name.startswith(("icon-", "game-", "seal-")) or name in ("logo-mark", "empty-table"):
        size = save_webp(square_icon(im, 384), name + ".webp", 85)
    elif name in ("ornament-corner", "arch-frame"):
        size = save_webp(im.convert("RGBA").resize((512, 512), Image.LANCZOS), name + ".webp", 85)
    elif name == "divider":
        rgba = im.convert("RGBA")
        bbox = rgba.getchannel("A").point(lambda a: 255 if a > 12 else 0).getbbox() or (0, 0, rgba.width, rgba.height)
        strip = rgba.crop(bbox)
        size = save_webp(strip.resize((1200, max(1, int(strip.height * 1200 / strip.width))), Image.LANCZOS), name + ".webp", 85)
    elif name == "pattern-girih":
        size = save_webp(im.convert("RGB").resize((512, 512), Image.LANCZOS), name + ".webp", 80)
    elif name in ("hero", "og-bg"):
        size = save_webp(im.convert("RGB").resize((1536, 1024), Image.LANCZOS), name + ".webp", 80)
    elif name.startswith("page-") and im.width > im.height:
        size = save_webp(im.convert("RGB").resize((1200, 800), Image.LANCZOS), name + ".webp", 78)
    else:  # square illustrations
        size = save_webp(im.convert("RGB").resize((720, 720), Image.LANCZOS), name + ".webp", 80)
    done.append((name, size))

# favicons / app icons from the logo
logo_src = os.path.join(SRC, "logo-mark.png")
if os.path.exists(logo_src):
    logo = square_icon(Image.open(logo_src), 192, 0.02)
    logo.save(os.path.join(APP, "icon.png"), optimize=True)
    bg = Image.new("RGBA", (180, 180), (10, 15, 30, 255))
    small = square_icon(Image.open(logo_src), 150, 0.02)
    bg.paste(small, (15, 15), small)
    bg.convert("RGB").save(os.path.join(APP, "apple-icon.png"), optimize=True)
    fav = square_icon(Image.open(logo_src), 64, 0.0)
    fav.save(os.path.join(APP, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])

for name, size in done:
    print(f"{name:22s} {size/1024:7.1f} KB")
print(f"{len(done)} assets -> {OUT}", file=sys.stderr)

# ---------------------------------------------------------------- social share image (og.jpg)
def _font(size, bold=True):
    from PIL import ImageFont
    for path in (
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ):
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()

og_src = os.path.join(SRC, "og-bg.png")
if os.path.exists(og_src) and os.path.exists(logo_src):
    from PIL import ImageDraw
    bg = Image.open(og_src).convert("RGB")
    # cover-crop to 1200x630
    scale = max(1200 / bg.width, 630 / bg.height)
    bg = bg.resize((int(bg.width * scale), int(bg.height * scale)), Image.LANCZOS)
    left = (bg.width - 1200) // 2
    top = (bg.height - 630) // 2
    og = bg.crop((left, top, left + 1200, top + 630)).convert("RGBA")
    shade = Image.new("RGBA", og.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shade)
    for x in range(760):
        a = int(170 * (1 - x / 760))
        sd.line([(x, 0), (x, 630)], fill=(5, 9, 20, a))
    og = Image.alpha_composite(og, shade)
    logo = square_icon(Image.open(logo_src), 128, 0.0)
    og.paste(logo, (72, 96), logo)
    d = ImageDraw.Draw(og)
    d.text((72, 250), "FairDice", font=_font(92), fill=(247, 240, 227))
    d.text((72, 360), "Provably fair dice, cards", font=_font(42, False), fill=(154, 230, 224))
    d.text((72, 412), "& lottery draws", font=_font(42, False), fill=(154, 230, 224))
    d.text((72, 520), "fairdice.ir  \u00b7  free for every game", font=_font(28), fill=(246, 210, 127))
    og.convert("RGB").save(os.path.join(ROOT, "apps", "web", "public", "og.jpg"), quality=86, optimize=True, progressive=True)
    print("og.jpg written")
