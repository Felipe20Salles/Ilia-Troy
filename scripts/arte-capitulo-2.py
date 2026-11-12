# Cenas provisórias do Capítulo 2, recortadas da pintura do mapa (cooperativo/assets/aproximacao-troia.webp).
# Trocar pelas cenas pintadas quando chegarem. Rodar: python scripts/arte-capitulo-2.py
import os
from PIL import Image, ImageFilter, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPA = os.path.join(ROOT, 'cooperativo', 'assets', 'aproximacao-troia.webp')
OUT = os.path.join(ROOT, 'cooperativo', 'assets', 'digital', 'cap2')
os.makedirs(OUT, exist_ok=True)

# Caixas na pintura (x0, y0, x1, y1), todas em 16:9.
CENAS = {
    'portao': (430, 0, 1130, 394),
    'torre': (980, 0, 1536, 313),
    'campo': (100, 250, 800, 644),
    'trilha': (300, 120, 1000, 514),
    'rebanho': (800, 180, 1500, 574),
}
mapa = Image.open(MAPA).convert('RGB')
for nome, caixa in CENAS.items():
    im = mapa.crop(caixa).resize((1536, 864), Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))
    im = ImageEnhance.Contrast(im).enhance(1.04)
    im.save(os.path.join(OUT, nome + '.webp'), quality=84)
    print(nome, os.path.getsize(os.path.join(OUT, nome + '.webp')) // 1024, 'KB')
