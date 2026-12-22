#!/bin/bash
# cmpv.sh <tag>: los 2 avatares de pie, con la cámara de las referencias → ref/cmp_<tag>.png
cd __S__
C="${CAMS:-20,10,3.35,0.1,-0.02,0;200,12,3.35,-0.08,-0.02,0}"
./ver.sh $1_h avatar_prueba sentadilla 0.5 Hips "$C" 800 1240 & ./ver.sh $1_m avatar_mujer sentadilla 0.5 Hips "$C" 800 1240 & wait
python3 cmp.py $1
