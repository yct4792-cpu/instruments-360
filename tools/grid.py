#!/usr/bin/env python3
"""python3 -I tools/grid.py out.png cols name1,name2,...  (names under test/shots, without .png)"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
S = Path(__file__).resolve().parent.parent / 'test' / 'shots'
out, cols, names = sys.argv[1], int(sys.argv[2]), sys.argv[3].split(',')
W, H = 390, 430
im = Image.new('RGB', (W * cols, H * ((len(names) + cols - 1) // cols)), 'white')
d = ImageDraw.Draw(im)
for i, n in enumerate(names):
    p = S / (n + '.png')
    x, y = (i % cols) * W, (i // cols) * H
    if p.exists():
        im.paste(Image.open(p).convert('RGB'), (x, y))
    d.rectangle([x, y, x + 8 + len(n) * 7, y + 14], fill='white')
    d.text((x + 4, y + 2), n, fill='black')
    d.line([x, y, x, y + H], fill='black')
    d.line([x, y, x + W, y], fill='black')
im.save(out)
