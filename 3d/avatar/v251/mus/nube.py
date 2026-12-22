# nube.py: nube densa de puntos de la superficie en reposo (para dibujar mapas de anotación y localizar trazos)
import sys,json,numpy as np; sys.path.insert(0,'corr')
from base import *
from PIL import Image,ImageDraw,ImageFont
def carga(f):
    o=Av(f'corr/{f}.json').mallas[0]; o.uv=np.array(json.load(open(f'mus/uv_{f}.json'))['uv']).reshape(-1,2); o.luz=np.load(f'corr/{f}_luz.npz')['c0']; o.f=f
    c=np.load(f'corr/{f}_hombro.npz'); o.brazo=np.array([sum(w for h,w in zip(o.h_(i),o.W[i])) for i in range(0)]) if 0 else None
    br=np.array([any(k in h for k in ('Arm','Hand')) and 'Shoulder' not in h for h in o.h]); o.br=(o.W*br[o.I]).sum(1); return o
def nube(o,paso=.0011):
    P,F=o.P,o.F; e=np.max([np.linalg.norm(P[F[:,a]]-P[F[:,b]],axis=1) for a,b in ((0,1),(1,2),(2,0))],0); n=np.clip(np.ceil(e/paso).astype(int),1,60); T=[];B=[]
    for k in np.unique(n):
        t=np.where(n==k)[0]; i,j=np.meshgrid(np.arange(k),np.arange(k),indexing='ij'); a=(i+1/3)/k; b=(j+1/3)/k; m=a+b<1; a,b=a[m],b[m]; ba=np.c_[1-a-b,a,b]; T.append(np.repeat(t,len(ba))); B.append(np.tile(ba,(len(t),1)))
    T=np.concatenate(T); B=np.concatenate(B); return T,B
def val(o,T,B,A): return np.einsum('nk,nk...->n...',B,A[o.F[T]])
VISTAS={ # nombre: (eje horizontal, signo, eje vertical, signo, eje de profundidad, signo hacia la cámara)
 'frente':(0,1,1,1,2,1),'espalda':(0,-1,1,1,2,-1),'fuera':(2,-1,1,1,0,1),'dentro':(2,1,1,1,0,-1),'arriba':(0,1,2,-1,1,1),'abajo':(0,1,2,1,1,-1)}
def mapa(o,C,vista,caja,esc=1800,sel=None,extra=None,rej=.02,col=None):
    """caja=(h0,h1,v0,v1) en unidades del modelo (h0<h1 aunque el eje vaya invertido); esc px/unidad"""
    a,sa,b,sb,c,sc=VISTAS[vista]; P,N,L=C['P'],C['N'],C['L']; h0,h1,v0,v1=caja; W,H=int((h1-h0)*esc),int((v1-v0)*esc)
    m=(P[:,a]>h0)&(P[:,a]<h1)&(P[:,b]>v0)&(P[:,b]<v1)&(N[:,c]*sc>-.05)
    if sel is not None: m&=sel
    p,n,l=P[m],N[m],L[m]; X=((p[:,a]-h0)*esc if sa>0 else (h1-p[:,a])*esc).astype(int).clip(0,W-1); Y=((v1-p[:,b])*esc if sb>0 else (p[:,b]-v0)*esc).astype(int).clip(0,H-1); z=p[:,c]*sc
    lz=np.zeros(3); lz[c]=sc*.75; lz[b]=sb*.55; lz[a]=-sa*.35; g=.35+.65*np.clip(n@lz,0,1); hon=np.clip(l[:,1]*1.9+l[:,2]*1.5+.12,-1,1); g=g*(1-.85*np.clip(hon/.6,0,1))*(1+.35*np.clip(-hon/.6,0,1)); g=np.clip(g,0,1)
    rgb=np.repeat(g[:,None],3,1) if col is None else col[m]*(.35+.75*g[:,None]); o_=np.argsort(z); img=np.zeros((H,W,3),np.uint8)+18
    for dx,dy in ((1,0),(0,1),(1,1),(0,0)): img[np.clip(Y[o_]+dy,0,H-1),np.clip(X[o_]+dx,0,W-1)]=(rgb[o_]*255).clip(0,255).astype(np.uint8)
    im=Image.fromarray(img); d=ImageDraw.Draw(im,'RGBA'); ft=ImageFont.load_default(15)
    for k in range(int(np.ceil(h0/rej-1e-6)),int(h1/rej)+1):
        x=(k*rej-h0)*esc if sa>0 else (h1-k*rej)*esc; r=k%5==0; d.line([(x,0),(x,H)],fill=(80,200,255,120 if r else 45)); 
        if k%5==0 or rej*esc>70: d.text((x+2,1),f'{k*rej:.2f}',fill=(120,220,255,255),font=ft)
    for k in range(int(np.ceil(v0/rej-1e-6)),int(v1/rej)+1):
        y=(v1-k*rej)*esc if sb>0 else (k*rej-v0)*esc; r=k%5==0; d.line([(0,y),(W,y)],fill=(255,200,80,120 if r else 45))
        if k%5==0 or rej*esc>70: d.text((2,y-16),f'{k*rej:.2f}',fill=(255,210,110,255),font=ft)
    if extra: extra(d,lambda q:(((q[a]-h0)*esc if sa>0 else (h1-q[a])*esc),((v1-q[b])*esc if sb>0 else (q[b]-v0)*esc)))
    return im
def prepara(f):
    o=carga(f); T,B=nube(o); N=val(o,T,B,o.N); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; return o,dict(P=val(o,T,B,o.P),N=N,L=val(o,T,B,o.luz),br=val(o,T,B,o.br),T=T,B=B)
