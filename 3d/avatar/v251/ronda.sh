# ronda.sh <tag> "az…" z… : una fila por posición de la sala
S=__S__; cd $S; t=$1; A="$2"; shift 2; L=""
for z in "$@"; do (C=""; for a in $A; do C="$C ${CLIP:-curlBarra}:$z:$a,8,4.2"; done; node tools/sala.cjs ${t}_$z 8767 "$C" 8) & L="$L ${t}_$z.jpg"; done; wait; bpyenv/bin/python corr/junta.py $t.jpg $L
