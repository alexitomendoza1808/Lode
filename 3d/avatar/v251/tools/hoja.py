# hoja.py <salida.jpg> <columnas> <alto> <archivos…>
import sys; from PIL import Image
o,c,h=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); F=sys.argv[4:]; I=[Image.open(f).convert('RGB') for f in F]; w=int(I[0].width*h/I[0].height)
S=Image.new('RGB',(w*c,h*((len(I)+c-1)//c)))
for i,x in enumerate(I): S.paste(x.resize((w,h),Image.LANCZOS),((i%c)*w,(i//c)*h))
S.save(o,quality=88); print(S.size)
