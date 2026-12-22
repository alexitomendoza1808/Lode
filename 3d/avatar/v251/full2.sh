S=__S__; cd __LODE__
# full2.sh "<avatar>:<dqs> ..." N
for par in $1; do a=${par%%:*}; q=${par##*:}; for i in $(seq 0 $(($2-1))); do AVATAR=../../assets/3d/$a.glb PARTE=$i/$2 URL=http://localhost:8766 timeout 7200 node 3d/preview/revisar.cjs $S/g_${a}_${q}_$i.json > $S/g_${a}_${q}_$i.log 2>&1 & done; done; wait
for par in $1; do a=${par%%:*}; q=${par##*:}; echo "== $a dqs=$q"; cat $S/g_${a}_${q}_*.log | grep -E "^✗"; cat $S/g_${a}_${q}_*.log | grep -cE "^✓"; done
