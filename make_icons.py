# -*- coding: utf-8 -*-
"""生成 PWA 图标：192 / 512 / maskable 512"""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ICON_DIR = os.path.join(HERE, "icons")
os.makedirs(ICON_DIR, exist_ok=True)

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\cambria.ttc",
    r"C:\Windows\Fonts\cambriaz.ttf",
    r"C:\Windows\Fonts\segoeui.ttf",
    r"C:\Windows\Fonts\arial.ttf",
]

def load_font(size):
    for path in FONT_CANDIDATES:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def vertical_gradient(size, c1, c2):
    base = Image.new("RGB", (size, size), c1)
    top = Image.new("RGB", (size, size), c2)
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    for y in range(size):
        md.line([(0, y), (size, y)], fill=int(255 * y / max(1, size - 1)))
    return Image.composite(top, base, mask)


def render_icon(size, rounded=True, maskable=False):
    c1 = (77, 95, 216)      # 顶
    c2 = (50, 64, 143)      # 底
    img = vertical_gradient(size, c1, c2)

    if rounded and not maskable:
        radius = int(size * 0.22)
        mask = Image.new("L", (size, size), 0)
        d = ImageDraw.Draw(mask)
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
        img = Image.composite(img, Image.new("RGB", img.size, (244, 241, 234)), mask)

    draw = ImageDraw.Draw(img)
    # 积分符号，白色；maskable 时符号缩到安全区 80% 内
    symbol_ratio = 0.52 if not maskable else 0.46
    font = load_font(int(size * symbol_ratio))
    glyph = "\u222b"
    bbox = draw.textbbox((0, 0), glyph, font=font)
    w = bbox[2] - bbox[0]
    h = bbox[3] - bbox[1]
    x = (size - w) / 2 - bbox[0]
    y = (size - h) / 2 - bbox[1]
    draw.text((x, y), glyph, font=font, fill=(255, 255, 255))
    return img


render_icon(192).save(os.path.join(ICON_DIR, "icon-192.png"))
render_icon(512).save(os.path.join(ICON_DIR, "icon-512.png"))
render_icon(512, rounded=False, maskable=True).save(os.path.join(ICON_DIR, "icon-maskable-512.png"))
print("icons written:", os.listdir(ICON_DIR))