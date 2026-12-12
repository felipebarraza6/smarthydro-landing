"""Genera las texturas livianas de material (grano y cáusticas) en public/textures.
Uso: python3 scripts/brand/texturas.py
"""
import math, random
from PIL import Image

random.seed(7)
N = 128
g = Image.new('LA', (N, N))
px = g.load()
for y in range(N):
    for x in range(N):
        v = random.random()
        if v < 0.5:
            px[x, y] = (0, int(random.random() * 46))
        else:
            px[x, y] = (255, int(random.random() * 38))
g.save('public/textures/grano.png', optimize=True)

M = 192
c = Image.new('LA', (M, M))
pc = c.load()
k = 2 * math.pi / M
for y in range(M):
    for x in range(M):
        a = math.sin(3 * x * k + 1.7 * math.sin(2 * y * k)) + math.sin(2 * y * k + 1.4 * math.sin(3 * x * k + 1.0))
        b = math.sin((2 * x + 3 * y) * k + 1.2 * math.sin(4 * x * k))
        v = abs(a * 0.5 + b * 0.5)
        line = max(0.0, 1 - v * 2.2) ** 3
        pc[x, y] = (255, int(min(1, line) * 150))
c.save('public/textures/causticas.png', optimize=True)
print('ok')
