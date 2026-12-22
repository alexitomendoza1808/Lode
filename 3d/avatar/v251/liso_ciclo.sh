#!/bin/bash
# liso_ciclo.sh <av4|mujw> <glb destino> [METODO]
S=__S__; D=$1; cd $S/$D; cp fuente_v248.blend fuente.blend
ZBAJO=${ZBAJO:--0.02} CONO=${CONO:--2} ZJ=${ZJ:--1} NSUB=${NSUB:-3} NOUV=$NOUV IT=${IT:-80} METODO=$3 ../bpyenv/bin/python -I -c "import bpy; bpy.ops.wm.open_mainfile(filepath='$S/$D/fuente.blend'); exec(open('../av4/liso.py').read())" 2>&1 | grep -E "liso:|Error|Trace|line "
cd $S; bash final.sh $D $S/$D/avatar_v249.glb 2>&1 | grep -E "→|rror|Trace"; cp $S/$D/avatar_v249.glb ${DEST:-__LODE__/assets/3d}/$2.glb
[ -n "$DEST" ] && exit 0
AVATAR=../../assets/3d/$2.glb HUESO=Head URL=http://localhost:8766 timeout 300 node tools/cerca.cjs curlBarra $S/ref/cara_$2.png 0.0 "0,4,0.75,0,0.02,0;35,4,0.75,0,0.02,0;0,-30,0.6,0,-0.05,0" 2>&1 | grep ERROR
python3 -c "
from PIL import Image
S='$S/ref/'
o=Image.new('RGB',(1920,640)); [o.paste(Image.open(S+'cara_$2_%d.png'%j),(640*j,0)) for j in range(3)]; o.resize((1440,480)).save(S+'cara_$2.png')"
