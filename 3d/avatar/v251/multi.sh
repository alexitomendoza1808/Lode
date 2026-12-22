# multi.sh <tag> <avatar> "clip:fase:hueso:az,el,dist …" [columnas] → tmp/<tag>.jpg
S=__S__; cd $S; rm -rf tmp/m_$1; for i in 0 1 2 3; do PARTE=$i/4 URL=${URL:-http://localhost:8767} AVATAR=../../glb/$2.glb timeout 170 node tools/multi.cjs tmp/m_$1 "$3" & done; wait
python3 - $1 ${4:-6} "$3" <<'P'
import sys,glob; from PIL import Image,ImageDraw
t,c=sys.argv[1],int(sys.argv[2]); L=sys.argv[3].split(); F={int(f.split('_')[-1][:-4]):f for f in glob.glob(f'tmp/m_{t}/c_*.png')}
im=Image.open(next(iter(F.values()))); w,h=im.size; o=Image.new('RGB',(w*c,h*((len(L)+c-1)//c))); d=ImageDraw.Draw(o)
for i,s in enumerate(L):
    if i in F: o.paste(Image.open(F[i]).convert('RGB'),((i%c)*w,(i//c)*h))
    d.text(((i%c)*w+6,(i//c)*h+4),f"{i+1} {s.split(':')[0]}",fill=(255,255,90))
o.save(f'tmp/{t}.jpg',quality=88)
P
