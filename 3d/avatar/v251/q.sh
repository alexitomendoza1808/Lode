#!/bin/bash
# q.sh <tag> : cuádriceps de los dos (de pie, cámara de la referencia) y la referencia arriba → tmp/<tag>.png
cd __S__
./ver.sh q0h avatar_prueba sentadilla 0.5 LeftUpLeg "20,10,0.95,-0.09,-0.27,0" 1100 800 & ./ver.sh q0m avatar_mujer sentadilla 0.5 LeftUpLeg "20,10,0.95,-0.09,-0.27,0" 1000 800 & wait
python3 -c "
from PIL import Image
o=Image.new('RGB',(2100,1700)); o.paste(Image.open('tmp/refq.png'),(0,0))
o.paste(Image.open('tmp/v_q0h.png'),(0,900)); o.paste(Image.open('tmp/v_q0m.png'),(1100,900)); o.save('tmp/$1.png')"
