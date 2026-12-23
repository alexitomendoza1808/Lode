# gira.sh <tag> <clip> <salaZ> [grados por cuadro=2] : vídeo dando la vuelta entera alrededor del avatar (3 procesos)
S=__S__; cd $S; t=$1; c=$2; z=$3; g=${4:-2}; n=$((360/g)); p=$((n/3))
for k in 0 1 2; do L=""; for ((i=k*p;i<(k+1)*p;i++)); do L="$L $c:$z:$((i*g)),7,4.3"; done; W=${W:-540} H=${H:-720} node tools/gira.cjs ${t}_$k 8767 "$L" 20 & done; wait
rm -rf tmp/v_$t; mkdir tmp/v_$t; j=0; for k in 0 1 2; do for ((i=0;i<p;i++)); do cp tmp/s_${t}_$k/c_$i.png tmp/v_$t/$(printf %04d $j).png; j=$((j+1)); done; done
ffmpeg -loglevel error -y -framerate 24 -i tmp/v_$t/%04d.png -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart tmp/$t.mp4; ls -la tmp/$t.mp4
