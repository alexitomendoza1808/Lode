#!/bin/bash
# ver.sh <tag> <avatar> <clip> <fase> <hueso> "<camaras>" [W H] : una tira de vistas → tmp/v_<tag>.png
cd __S__
W=${7:-600} H=${8:-600} AVATAR=${GLB:-../../glb}/$2.glb HUESO=$5 URL=http://localhost:8766 timeout 300 node tools/foto.cjs $3 $PWD/tmp/v_$1.png $4 "$6" 2>&1 | grep -iE "error|consola" | grep -v ReadPixels
python3 - "$1" <<'P'
import sys,glob
from PIL import Image
t=sys.argv[1]; fs=sorted(f for f in glob.glob('tmp/v_%s_[0-9]*.png'%t) if f[len('tmp/v_%s_'%t):-4].isdigit())
ims=[Image.open(f).convert('RGB') for f in fs]
o=Image.new('RGB',(sum(i.width for i in ims),ims[0].height)); x=0
for i in ims: o.paste(i,(x,0)); x+=i.width
o.save('tmp/v_%s.png'%t)
import os
for f in fs: os.remove(f)
P
