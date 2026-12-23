# fuente.py guarda <m1.npz> <m1d.npz> <mujer.fuente.xz> | abre <mujer.fuente.xz> <m1.npz>  (crea también m1d.npz)
#   todo lo que hornea.py necesita de un cuerpo, compacto: malla, músculos, tela y relieve fino. Sin las imágenes de referencia.
import sys,io,lzma,numpy as np
q8=lambda a:np.round(np.clip(np.asarray(a,float),0,1)*255).astype('uint8')
def guarda(a,b,sal):
    D,Q=np.load(a),np.load(b); v=D['v']; mn=v.min(0); e=float((v.max(0)-mn).max()/65535); f=D['f'].astype('int32'); o=dict(v=np.round((v-mn)/e).astype('uint16').T,mn=mn,e=e,f=np.diff(f.ravel(),prepend=0).astype('int32'),HS=q8(D['HS']).T,cen=q8(D['cen']),tela=q8(D['tela']),brazo=q8(D['brazo']),k=D['k'],liso=D['liso'],telaS=q8(Q['telaS']))
    for c in 'fb':
        for m in ('alt','med'): x=Q[c+'_'+m]; s=float(np.abs(x).max()/32000); o[c+'_'+m]=np.round(x/s/64).astype('int16'); o[c+'_'+m+'_s']=s*64
        o[c+'_z']=Q[c+'_z'].astype('float16')
    m=io.BytesIO(); np.savez(m,**o); open(sal,'wb').write(lzma.compress(m.getvalue(),preset=9)); print(sal,len(open(sal,'rb').read()))
def abre(ent,sal):
    O=np.load(io.BytesIO(lzma.decompress(open(ent,'rb').read()))); u=lambda k:O[k].astype('float32')/255
    np.savez(sal,v=(O['v'].T*O['e']+O['mn']).astype('float32'),f=np.cumsum(O['f']).reshape(-1,3).astype('int32'),HS=u('HS').T,cen=u('cen'),tela=u('tela'),brazo=u('brazo'),k=O['k'],liso=O['liso'])
    np.savez(sal.replace('.npz','d.npz'),telaS=u('telaS'),**{c+'_'+m:(O[c+'_'+m]*O[c+'_'+m+'_s']).astype('float32') for c in 'fb' for m in ('alt','med')},**{c+'_z':O[c+'_z'].astype('float32') for c in 'fb'})
{'guarda':guarda,'abre':abre}[sys.argv[1]](*sys.argv[2:])
