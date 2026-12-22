cd __S__
./ver.sh z1 avatar_mujer sentadilla 0.5 Spine1 "80,5,0.35,0.1,0.05,0;-120,5,0.6,0,0.1,0" 600 600 &
./ver.sh z2 avatar_mujer sentadilla 0.5 LeftUpLeg "180,3,0.4,0,-0.08,0" 600 600 &
./ver.sh z3 avatar_mujer sentadilla 0.5 Neck "180,50,0.5,0,0,0" 600 600 & wait
python3 -c "
from PIL import Image
o=Image.new('RGB',(2400,600)); x=0
for t in ('z1','z2','z3'):
    i=Image.open('tmp/v_%s.png'%t); o.paste(i,(x,0)); x+=i.width
a=Image.open('tmp/t3.png').resize((2400,1200)); q=Image.new('RGB',(2400,1800)); q.paste(a,(0,0)); q.paste(o,(0,1200)); q.save('tmp/z.png')"
