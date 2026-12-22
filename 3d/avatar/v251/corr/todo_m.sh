cd __S__; export OMP_NUM_THREADS=1; PY=bpyenv/bin/python
for k in lat90,lat135 arriba,fre90 fre135,dia90 atr90,cruz; do $PY corr/hombro_sim.py ${1:-m} $k | grep det & done; wait
