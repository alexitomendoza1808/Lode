import sys
from PIL import Image
base=sys.argv[1]; ims=[Image.open(f'{base}-{n}.png') for n in ('frente','lado','espalda')]
r=Image.new('RGB',(sum(i.width for i in ims),ims[0].height)); x=0
for i in ims: r.paste(i,(x,0)); x+=i.width
r.save(base+'.png')
