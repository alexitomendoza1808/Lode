#!/bin/bash
# rejilla.sh <tag> <avatar> "clip:fase:hueso:az,el,dist …" : una casilla por clip → tmp/<tag>.png
cd __S__; T=$1; A=$2; shift 2; i=0; rm -f tmp/v_rj_${T}_*.png
for c in $1; do IFS=: read -r cl fa hu ca <<< "$c"; i=$((i+1)); ./ver.sh rj_${T}_$i $A $cl $fa $hu "$ca,0,0,0" 480 600 & [ $((i % 4)) = 0 ] && wait; done; wait
python3 - $T $i <<'P'
import sys; from PIL import Image
t,n=sys.argv[1],int(sys.argv[2]); c=4; o=Image.new('RGB',(480*c,600*((n+c-1)//c)))
for k in range(n):
    try: o.paste(Image.open(f'tmp/v_rj_{t}_{k+1}.png'),(480*(k%c),600*(k//c)))
    except Exception as e: print(k+1,e)
o.save(f'tmp/{t}.png')
P
