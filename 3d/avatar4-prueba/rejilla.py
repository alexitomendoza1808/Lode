# Cuadrícula sobre la vista: rejilla.py base vista c1 c2 esc
import sys
from PIL import Image, ImageDraw, ImageFont
base, vista, c1, c2, esc = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:6])
im = Image.open(base + '_raw.png').convert('RGB'); W = im.width; d = ImageDraw.Draw(im)
f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
# eje horizontal de la imagen: frente -> +x; espalda -> -x; izq (cámara en +x mirando -x) -> -y ... (derecha de la imagen = -y)
sgn = {'frente': 1, 'espalda': -1, 'izq': 1, 'arriba': 1, 'abajo': 1}[vista]
vsg = {'abajo': -1}.get(vista, 1)
def px(h): return W / 2 + sgn * (h - c1) / esc * W
def py(v): return W / 2 - vsg * (v - c2) / esc * W
import math
paso = 0.02 if esc <= 0.8 else 0.05
k0 = math.floor((c1 - esc) / paso); k1 = math.ceil((c1 + esc) / paso)
for k in range(k0, k1 + 1):
    h = k * paso; x = px(h)
    if 0 <= x < W:
        fuerte = abs(round(h / 0.1) * 0.1 - h) < 1e-6
        d.line([(x, 0), (x, W)], fill=(255, 60, 60) if fuerte else (120, 40, 40), width=1)
        if fuerte: d.text((x + 2, 2), f'{h:+.1f}', fill=(255, 120, 120), font=f)
k0 = math.floor((c2 - esc) / paso); k1 = math.ceil((c2 + esc) / paso)
for k in range(k0, k1 + 1):
    v = k * paso; y = py(v)
    if 0 <= y < W:
        fuerte = abs(round(v / 0.1) * 0.1 - v) < 1e-6
        d.line([(0, y), (W, y)], fill=(60, 160, 255) if fuerte else (30, 60, 120), width=1)
        if fuerte: d.text((2, y + 2), f'{v:.1f}', fill=(120, 190, 255), font=f)
eje = {'frente': 'x (der. imagen=+x, izq. del avatar) / z', 'espalda': 'x / z', 'izq': 'y (izq. imagen = -y = frente) / z', 'arriba': 'x / y', 'abajo': 'x / y'}[vista]
d.text((10, W - 20), vista + '  ' + eje + '  líneas finas cada %d cm' % round(paso * 100), fill='yellow', font=f)
im.save(base + '.png')
