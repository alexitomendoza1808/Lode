"""alglb.py <h|m> [calidad]: mete en el GLB la pintura anatómica (hueco emisivo) y la máscara de músculos (alfa del mapa normal, (id+1)·10)
sin tocar la malla (el orden de los vértices es el de base/: de él depende .corr.bin) ni recomprimir el relieve (solo cambia el trozo ALPH del WebP)."""
import sys,json,struct,io,numpy as np
from PIL import Image
S='__S__/'; f=sys.argv[1]; q=int(sys.argv[2]) if len(sys.argv)>2 else 82
a={'h':'avatar_prueba','m':'avatar_mujer'}[f]; b=open(S+f'base/{a}.glb','rb').read()
n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); bo=20+n+8; bin_=b[bo:]
def trozos(d):
    o=12; r=[]
    while o<len(d): k,l=d[o:o+4],struct.unpack('<I',d[o+4:o+8])[0]; r.append([k,d[o+8:o+8+l]]); o+=8+l+(l&1)
    return r
def junta(r):
    c=b''.join(k+struct.pack('<I',len(x))+x+(b'\0' if len(x)&1 else b'') for k,x in r); return b'RIFF'+struct.pack('<I',4+len(c))+b'WEBP'+c
def vista(i): v=j['bufferViews'][i]; return bin_[v.get('byteOffset',0):][:v['byteLength']]
im={x['name']:x for x in j['images']}; nor=vista(im['normal_mask']['bufferView']); T=trozos(nor)
ide=np.asarray(Image.open(S+f'mus/{f}_id.png')); assert ide.shape==(2048,2048),ide.shape
al=((ide.astype(int)+1)*10).astype(np.uint8); rgba=np.zeros((2048,2048,4),np.uint8); rgba[...,3]=al
t=io.BytesIO(); Image.fromarray(rgba).save(t,'WEBP',quality=1,method=6,alpha_quality=100,exact=True)
alph=[x for k,x in trozos(t.getvalue()) if k==b'ALPH'][0]
nor2=junta([[k,alph if k==b'ALPH' else x] for k,x in T]); z=np.asarray(Image.open(io.BytesIO(nor2))); z0=np.asarray(Image.open(io.BytesIO(nor)))
assert (z[...,3]==al).all() and (z[...,:3]==z0[...,:3]).all()
t=io.BytesIO(); Image.open(S+f'mus/{f}_pintura.png').convert('RGB').save(t,'WEBP',quality=q,method=6); pin=t.getvalue()
nuevo={im['normal_mask']['bufferView']:nor2,im['distancia']['bufferView']:pin}; im['distancia']['name']='pintura'
out=bytearray()
def pon(d):
    while len(out)%8: out.append(0)
    o=len(out); out.extend(d); return o
for i,v in enumerate(j['bufferViews']):
    e=v.get('extensions',{}).get('EXT_meshopt_compression')
    if e: d=bin_[e.get('byteOffset',0):][:e['byteLength']]; e['byteOffset']=pon(d)
    elif i in nuevo: v['byteOffset']=pon(nuevo[i]); v['byteLength']=len(nuevo[i])
    else: assert v['buffer']==0; v['byteOffset']=pon(vista(i))
while len(out)%4: out.append(0)
j['buffers'][0]['byteLength']=len(out); js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); js+=b' '*(-len(js)%4)
r=b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(out))+struct.pack('<I',len(js))+b'JSON'+js+struct.pack('<I',len(out))+b'BIN\0'+bytes(out)
open(S+f'glb/{a}.glb','wb').write(r); print(a,'antes',len(b),'ahora',len(r),'normal',len(nor),'->',len(nor2),'pintura',len(pin))
