# todo_final.sh : con la copia congelada (srvR, 8769): 173 caminatas × 2, cambios a mitad de camino × 2 y revisión entera × 2
S=__S__; cd $S; export URL=http://localhost:8769
bash mv.sh avatar_prueba 2 & sleep 3; bash mv.sh avatar_mujer 2 & wait; echo "caminatas listas"
for a in prueba mujer; do for s in 1 2; do node tools/interr.cjs $s 25 avatar_$a > tmp/int_${a}_$s.txt 2>&1 & done; done; wait; echo "interrupciones listas"
bash fullR.sh; echo "revisión lista"
