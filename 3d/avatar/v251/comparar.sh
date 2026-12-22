#!/bin/bash
# comparar.sh <tag>: de pie, frente 3/4 y espalda, mismo encuadre que las referencias → ref/cmp_<av>_<tag>.png (arriba ref, abajo nuestro)
cd __S__
for a in ${AVS:-avatar_prueba avatar_mujer}; do
W=500 H=775 AVATAR=../../assets/3d/$a.glb HUESO=Hips URL=http://localhost:8766 timeout 300 node tools/foto.cjs sentadilla $PWD/tmp/cmp_$a.png ${FASE:-0.5} "16,3,3.3,0,0.12,0;194,3,3.3,0,0.12,0" 2>&1 | grep -i error
done
python3 - <<P
from PIL import Image
for a,r in (('avatar_prueba','ref_h'),('avatar_mujer','ref_m')):
  try: Image.open('tmp/cmp_%s_0.png'%a)
  except: continue
  R=Image.open('ref/%s.jpg'%r).convert('RGB').resize((1000,775))
  o=Image.new('RGB',(1000,1550)); o.paste(R,(0,0))
  for j in range(2): o.paste(Image.open('tmp/cmp_%s_%d.png'%(a,j)),(j*500,775))
  o.save('ref/cmp_%s_$1.png'%a)
P
