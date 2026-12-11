#!/usr/bin/env python3
"""Génère icône, icône adaptative Android, écran de démarrage et favicon depuis un logo carré.

Usage : python3 scripts/generate-icons.py "docs/Carnet-d'entretien.jpeg"
Le logo doit être carré, sur fond sombre uni ou en dégradé (couleur de fond : BG ci-dessous).
"""
import sys
from PIL import Image, ImageDraw, ImageFilter

BG = (19, 40, 63)  # #13283F, à reporter dans app.json (adaptiveIcon / splash)
W = 1024
OUT = 'assets/images'


def radial_mask(size, r_full, r_zero, steps=60):
    """Opaque jusqu'à r_full, fondu jusqu'à transparent à r_zero."""
    m = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(m)
    for i in range(steps + 1):  # du plus grand cercle (transparent) au plus petit (opaque)
        r = r_zero - (r_zero - r_full) * i / steps
        d.ellipse((size / 2 - r, size / 2 - r, size / 2 + r, size / 2 + r), fill=int(255 * i / steps))
    return m.filter(ImageFilter.GaussianBlur(4))


def emblem(src, scale):
    """Emblème détouré par fondu circulaire, centré sur un canevas transparent."""
    e = src.convert('RGBA')
    e.putalpha(radial_mask(W, 0.40 * W, 0.50 * W))
    s = int(W * scale)
    e = e.resize((s, s), Image.LANCZOS)
    out = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    out.paste(e, ((W - s) // 2, (W - s) // 2), e)
    return out


def main(path):
    src = Image.open(path).convert('RGB').resize((W, W), Image.LANCZOS)
    src.save(f'{OUT}/icon.png')
    # Icône adaptative : le lanceur n'affiche que les 72/108 centraux → emblème à 80 %.
    emblem(src, 0.80).save(f'{OUT}/android-icon-foreground.png')
    Image.new('RGB', (W, W), BG).save(f'{OUT}/android-icon-background.png')
    emblem(src, 1.0).save(f'{OUT}/splash-icon.png')
    src.resize((48, 48), Image.LANCZOS).save(f'{OUT}/favicon.png')
    print('Icônes générées dans', OUT)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else "docs/Carnet-d'entretien.jpeg")
