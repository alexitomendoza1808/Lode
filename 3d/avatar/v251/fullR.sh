# fullR.sh [avatares]: revisión entera con la copia congelada srvR (8769), 4 procesos por avatar
S=__S__; cd __LODE__; mkdir -p $S/rr
for a in ${1:-avatar_prueba avatar_mujer}; do for i in 0 1 2 3; do AVATAR=../../glb/$a.glb PARTE=$i/4 URL=http://localhost:8769 node 3d/preview/revisar.cjs $S/rr/${a}_$i.json > $S/rr/${a}_$i.log 2>&1 & done; wait; done
