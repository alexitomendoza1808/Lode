#!/bin/bash
# solo_ropa.sh <av4|mujw> <glb> : rehace pesos + ropa sobre fuente.blend (cara ya hecha) → glb/<glb>.glb
bash final.sh $1 $PWD/$1/s.glb > tmp/log_$1.txt 2>&1; cat tmp/log_$1.txt; cp $1/s.glb glb/$2.glb
