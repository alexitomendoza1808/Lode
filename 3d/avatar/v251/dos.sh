#!/bin/bash
# dos.sh <tag> : rehace la ropa de los dos y saca la cintura y el short abajo y de pie → tmp/<tag>.png
cd __S__; export DEST=$PWD/glb
if [ -z "$SOLO_VER" ]; then (bash solo_ropa.sh av4 avatar_prueba 2>&1 | grep -iE "error|Trace|line |hundida|→") & (bash solo_ropa.sh mujw avatar_mujer 2>&1 | grep -iE "error|Trace|line |hundida|→") & wait; fi
C="60,10,0.45,0,0.12,0;110,10,0.45,0,0.12,0;20,12,0.6,0,0.02,0"; D="20,5,0.75,0,0.1,0;200,5,0.75,0,0.1,0"
./ver.sh d1 avatar_mujer sentadilla 0 Hips "$C" 560 520 & ./ver.sh d2 avatar_prueba sentadilla 0 Hips "$C" 560 520 & ./ver.sh d3 avatar_mujer sentadilla 0.5 Hips "$D" 560 520 & ./ver.sh d4 avatar_prueba sentadilla 0.5 Hips "$D" 560 520 & wait
python3 -c "
from PIL import Image
a,b,c,d=[Image.open('tmp/v_d%d.png'%i) for i in (1,2,3,4)]; o=Image.new('RGB',(a.width+c.width,1040)); o.paste(a,(0,0)); o.paste(b,(0,520)); o.paste(c,(a.width,0)); o.paste(d,(a.width,520)); o.resize((o.width*3//4,780)).save('tmp/$1.png')"
