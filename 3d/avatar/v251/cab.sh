#!/bin/bash
# cab.sh <av4|mujw> <tag>: solo la cabeza nueva (sin exportar) → tmp/<tag>.png
S=__S__; cd $S/$1; cp fuente_v248.blend fuente.blend
METODO=cabeza NOUV=1 ../bpyenv/bin/python -I -c "import bpy; bpy.ops.wm.open_mainfile(filepath='$S/$1/fuente.blend'); exec(open('../av4/liso.py').read())" 2>&1 | grep -E "liso:|Error|Trace|line "
cd $S; bpyenv/bin/python -I tools/cab_ver.py -- $1/fuente.blend tmp/$2.png >/dev/null 2>&1
