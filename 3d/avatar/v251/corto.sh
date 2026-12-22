#!/bin/bash
# corto.sh <tag> : short del hombre, 8 vistas (de pie, medio, abajo) → tmp/<tag>.png
cd __S__; A=${2:-avatar_prueba}
./ver.sh $1a $A sentadilla 0.5 Hips "20,10,1.0,0,-0.1,0;0,0,1.0,0,-0.1,0;90,5,1.0,0,-0.1,0;200,10,1.0,0,-0.1,0" 500 500 & ./ver.sh $1b $A sentadilla 0 Hips "20,10,1.2,0,-0.05,0;60,5,1.2,0,-0.05,0;110,5,1.2,0,-0.05,0;200,10,1.2,0,-0.05,0" 500 500 & wait
python3 -c "
from PIL import Image
a,b=Image.open('tmp/v_$1a.png'),Image.open('tmp/v_$1b.png'); o=Image.new('RGB',(a.width,1000)); o.paste(a,(0,0)); o.paste(b,(0,500)); o.save('tmp/$1.png')"
