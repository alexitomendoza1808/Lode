#!/bin/bash
# avatar mujer completo: forma → rig → manos → malla ligera → músculos → GLB
set -e
S=/tmp/claude-0/s/748396924703/scratchpad; cd $S/mujw; B="../bpyenv/bin/python -I"
f() { grep -vE "^Info|Warning|Fra:|^ *$|Deprecation|use_nodes|^[0-9:.]+ +(blend|render)" ; }
IT=60 MUSLO=0.18 PANT=0.11 RODILLA=0.04 GL=0.03 RGL=0.085 CADERA=0.014 CINTURA=0.05 $B ../mujp/forma.py 2>&1 | f | tail -2
$B ../mujp/rig.py 2>&1 | f | tail -2
KMANO=0.92 $B ../av4/manos.py 2>&1 | f | tail -2
$B ../av4/baja.py 2>&1 | f | tail -2
bash ../mujp/cadena.sh
