cd __S__; export OMP_NUM_THREADS=1; PY=bpyenv/bin/python; IFS=, read -ra a <<< "$1"; n=${#a[@]}; j=2
if [ -z "$VER" ]; then for f in h m; do for i in 0 1; do l=""; for q in "${!a[@]}"; do [ $((q%2)) = $i ] && l="$l,${a[$q]}"; done; [ -n "$l" ] && $PY corr/cadera_sim.py $f ${l#,} & done; done; wait; fi 2>&1 | grep -v "s det"
$PY corr/ver_c.py h $1 tmp/c_h.jpg & $PY corr/ver_c.py m $1 tmp/c_m.jpg & wait
