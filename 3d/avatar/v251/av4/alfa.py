# Pone el mapa de músculos ((id+1)*11) en el alfa de la textura normal del GLB y agrega la textura de distancia al borde
# (mm, 0..255 = 0..24 mm, 1024 px, gris) en el hueco emissiveTexture del material (la app la lee de ahí; emissiveFactor 0).
import json, struct, io, sys, numpy as np
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; js = json.loads(b[20:20 + L]); p = 20 + L
BL = struct.unpack('<I', b[p:p + 4])[0]; binb = b[p + 8:p + 8 + BL]
im = js['images'][0]; bvi = im['bufferView']
views = js['bufferViews']
def vista(i): v = views[i]; o = v.get('byteOffset', 0); return binb[o:o + v['byteLength']]
I = Image.open(io.BytesIO(vista(bvi))).convert('RGB')
mapa = np.load('mapa.npy')
a = ((np.flipud(mapa) + 1) * 11).astype(np.uint8)
rgba = np.dstack([np.array(I), a]); out = io.BytesIO(); Image.fromarray(rgba, 'RGBA').save(out, 'PNG')
D = np.flipud(np.load('dist.npy'))
dimg = Image.fromarray(np.clip(D / 24 * 255 + .5, 0, 255).astype(np.uint8)).resize((1024, 1024), Image.BILINEAR).convert('RGB')
out2 = io.BytesIO(); dimg.save(out2, 'PNG')
views.append({'buffer': 0, 'byteLength': 0}); bv2 = len(views) - 1
js['images'].append({'bufferView': bv2, 'mimeType': 'image/png', 'name': 'distancia'})
smp = js['textures'][0].get('sampler')
t2 = {'source': len(js['images']) - 1}
if smp is not None: t2['sampler'] = smp
js['textures'].append(t2)
for mt in js['materials']:
    if 'normalTexture' in mt: mt['emissiveTexture'] = {'index': len(js['textures']) - 1}; mt['emissiveFactor'] = [0, 0, 0]
nuevo = b''
for i, v in enumerate(views):
    d = out.getvalue() if i == bvi else out2.getvalue() if i == bv2 else vista(i)
    while len(nuevo) % 4: nuevo += b'\0'
    v['byteOffset'] = len(nuevo); v['byteLength'] = len(d); nuevo += d
while len(nuevo) % 4: nuevo += b'\0'
js['buffers'][0]['byteLength'] = len(nuevo)
J = json.dumps(js, separators=(',', ':')).encode()
while len(J) % 4: J += b' '
tot = 12 + 8 + len(J) + 8 + len(nuevo)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, tot) + struct.pack('<I', len(J)) + b'JSON' + J + struct.pack('<I', len(nuevo)) + b'BIN\0' + nuevo)
print('ok', dst, rgba.shape, len(out2.getvalue()))
