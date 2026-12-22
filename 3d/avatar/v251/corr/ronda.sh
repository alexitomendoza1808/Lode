# ronda.sh "<claves h>" "<claves m>" : simula en paralelo y dibuja tmp/s_h.jpg y tmp/s_m.jpg
cd __S__; export OMP_NUM_THREADS=1; PY=bpyenv/bin/python
par() { local a=(${2//,/ }); for i in 0 1; do local l=""; for j in "${!a[@]}"; do [ $((j%2)) = $i ] && l="$l,${a[$j]}"; done; [ -n "$l" ] && $PY corr/hombro_sim.py $1 ${l#,} & done; wait; }
[ -z "$VER" ] && { par h "$1" & par m "$2" & wait; } 2>&1 | grep -v nodos
{ [ -n "$1" ] && $PY corr/ver_h.py h $1 tmp/s_h.jpg & [ -n "$2" ] && $PY corr/ver_h.py m $2 tmp/s_m.jpg & wait; } 2>&1 | grep -v nodos
