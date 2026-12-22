import sys; from PIL import Image
S='__S__/tmp/'; L=[Image.open(S+x) for x in sys.argv[2:]]; o=Image.new('RGB',(max(i.width for i in L),sum(i.height for i in L))); y=0
for i in L: o.paste(i,(0,y)); y+=i.height
o.save(S+sys.argv[1],quality=88)
