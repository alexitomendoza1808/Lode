#!/bin/bash
# caras.sh <tag>: cabezas de los dos → tmp/<tag>.png
cd __S__
C="20,5,0.75,0,0.07,0;0,0,0.75,0,0.07,0;75,0,0.75,0,0.07,0;-40,-20,0.75,0,0.07,0;180,10,0.75,0,0.07,0"
./ver.sh fh avatar_prueba sentadilla 0.5 Head "$C" 400 400 & ./ver.sh fm avatar_mujer sentadilla 0.5 Head "$C" 400 400 & wait
python3 -c "
from PIL import Image
a,b=Image.open('tmp/v_fh.png'),Image.open('tmp/v_fm.png'); o=Image.new('RGB',(a.width,800)); o.paste(a,(0,0)); o.paste(b,(0,400)); o.save('tmp/$1.png')"
