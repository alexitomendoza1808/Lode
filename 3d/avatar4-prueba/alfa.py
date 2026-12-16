# Pone el mapa de músculos (id * 12) en el alfa de la textura normal del GLB.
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
a = (np.flipud(mapa) * 12).astype(np.uint8)
rgba = np.dstack([np.array(I), a]); out = io.BytesIO(); Image.fromarray(rgba, 'RGBA').save(out, 'PNG')
nuevo = b''
for i, v in enumerate(views):
    d = out.getvalue() if i == bvi else vista(i)
    while len(nuevo) % 4: nuevo += b'\0'
    v['byteOffset'] = len(nuevo); v['byteLength'] = len(d); nuevo += d
while len(nuevo) % 4: nuevo += b'\0'
js['buffers'][0]['byteLength'] = len(nuevo)
J = json.dumps(js, separators=(',', ':')).encode()
while len(J) % 4: J += b' '
tot = 12 + 8 + len(J) + 8 + len(nuevo)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, tot) + struct.pack('<I', len(J)) + b'JSON' + J + struct.pack('<I', len(nuevo)) + b'BIN\0' + nuevo)
print('ok', dst, rgba.shape)
