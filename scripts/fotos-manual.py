"""Converte as fotos de scripts/fotos-manual.js para cooperativo/assets/manual.
Uso: python scripts/fotos-manual.py"""
from pathlib import Path
from PIL import Image
RAIZ=Path(__file__).resolve().parent.parent
for f in sorted((RAIZ/'.playwright-mcp').glob('manual-*.png')):
    nome=f.stem[len('manual-'):];im=Image.open(f).convert('RGB')
    im.resize((480,480 if nome.startswith('gente') else 360),Image.LANCZOS).save(RAIZ/f'cooperativo/assets/manual/{nome}.webp',quality=88)
