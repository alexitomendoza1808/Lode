#!/bin/bash
# espalda.sh <tag>: espalda y gemelos del hombre junto a la referencia → tmp/<tag>.png
cd __S__
./ver.sh ea avatar_prueba sentadilla 0.5 Spine2 "200,10,1.2,0,-0.08,0;170,5,1.2,0,-0.08,0" 660 700 & ./ver.sh eb avatar_prueba sentadilla 0.5 LeftLeg "200,10,1.1,0,-0.1,0;20,10,1.1,0,-0.1,0" 500 700 & wait
python3 -c "
from PIL import Image
a=Image.open('ref/ref_h.jpg').convert('RGB'); b=a.crop((1030,90,1420,600)).resize((535,700),3); im=[b,Image.open('tmp/v_ea.png'),Image.open('tmp/v_eb.png')]
o=Image.new('RGB',(sum(i.width for i in im),700)); x=0
for i in im: o.paste(i,(x,0)); x+=i.width
o.save('tmp/$1.png')"
