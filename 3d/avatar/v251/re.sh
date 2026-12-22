# re.sh <avatar> <clips,…> <n>: revisa con la compilación de prueba (8766)
S=__S__; cd __LODE__; IFS=, read -ra C <<< "$2"; N=$3
for i in $(seq 0 $((N-1))); do L=""; for j in "${!C[@]}"; do [ $((j % N)) = $i ] && L="$L,${C[$j]}"; done
 URL=http://localhost:8766 AVATAR=../../glb/$1.glb SOLO=${L#,} node 3d/preview/revisar.cjs $S/tmp/re_$1_$i.json > $S/re_$1_$i.log 2>&1 & done; wait
