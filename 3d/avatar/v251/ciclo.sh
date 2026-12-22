# ciclo.sh <tag> <avatar> <par> <az> <desde> <cuantos> [cad]: hoja grande de un trozo de caminata con cámara lateral
S=__S__; cd $S; rm -rf tmp/$1; AVATAR=../../glb/$2.glb CAM=$4,4,3.1,1 MODO=hoja CAD=${7:-0.1} W=300 H=460 timeout 100 node tools/viaje.cjs tmp/$1 "$3"; python3 tools/hoja.py tmp/$1.jpg 8 460 $(ls tmp/$1/*.png | sed -n "$5,$(( $5 + $6 - 1 ))p")
