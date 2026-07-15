"""Rendert Annotationen (Pfeil/Rechteck/Nummer) fest in ein Bild ein (für Export/Thumbnails)."""
from __future__ import annotations

import math

from PIL import Image, ImageDraw, ImageFont


def _get_font(size: int) -> ImageFont.ImageFont:
    for name in ('DejaVuSans-Bold.ttf', 'arialbd.ttf', 'Arial-Bold.ttf', 'arial.ttf'):
        try:
            return ImageFont.truetype(name, size)
        except Exception:
            continue
    return ImageFont.load_default()


def _draw_arrow(draw: ImageDraw.ImageDraw, x1, y1, x2, y2, color, width=6):
    draw.line([(x1, y1), (x2, y2)], fill=color, width=width)
    angle = math.atan2(y2 - y1, x2 - x1)
    head_len = max(18, width * 3)
    head_angle = math.radians(28)
    p1 = (x2 - head_len * math.cos(angle - head_angle), y2 - head_len * math.sin(angle - head_angle))
    p2 = (x2 - head_len * math.cos(angle + head_angle), y2 - head_len * math.sin(angle + head_angle))
    draw.polygon([(x2, y2), p1, p2], fill=color)


def _draw_number(draw: ImageDraw.ImageDraw, x, y, number, color, radius=16):
    draw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=color, outline='white', width=2)
    text = str(number)
    font = _get_font(int(radius * 1.15))
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text((x - tw / 2 - bbox[0], y - th / 2 - bbox[1]), text, fill='white', font=font)


def bake_annotations(image: Image.Image, annotations: list) -> Image.Image:
    """Gibt eine neue Kopie von `image` zurück, in die alle Annotationen eingezeichnet sind."""
    img = image.convert('RGB').copy()
    draw = ImageDraw.Draw(img)
    for ann in annotations:
        color = ann.color
        if ann.type == 'rect':
            x1, y1, x2, y2 = ann.coords
            x1, x2 = sorted((x1, x2))
            y1, y2 = sorted((y1, y2))
            draw.rectangle([x1, y1, x2, y2], outline=color, width=5)
        elif ann.type == 'arrow':
            x1, y1, x2, y2 = ann.coords
            _draw_arrow(draw, x1, y1, x2, y2, color)
        elif ann.type == 'number':
            x, y = ann.coords
            _draw_number(draw, x, y, ann.number, color)
    return img
