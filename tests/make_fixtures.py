#!/usr/bin/env python3
"""Generate JPG/PNG fixtures for OCHAGWU PDF tests (Pillow only)."""
import os, random
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
os.makedirs(OUT, exist_ok=True)
random.seed(42)

# Photo-like noisy JPG (hard to compress) ~ for images-to-PDF + compress tests
img = Image.new("RGB", (900, 650))
px = img.load()
for y in range(650):
    for x in range(900):
        px[x, y] = ((x * 255) // 900, (y * 255) // 650, random.randint(90, 170))
d = ImageDraw.Draw(img)
d.rectangle([60, 60, 840, 180], fill=(200, 16, 46))
d.text((90, 105), "OCHAGWU PDF sample scan", fill=(255, 255, 255))
img.save(os.path.join(OUT, "scan.jpg"), quality=92)

png = Image.new("RGB", (700, 500), (20, 26, 46))
d = ImageDraw.Draw(png)
d.ellipse([200, 100, 500, 400], fill=(200, 16, 46))
d.text((250, 460), "Sample PNG page", fill=(255, 255, 255))
png.save(os.path.join(OUT, "page.png"))
print("fixtures:", os.listdir(OUT))
