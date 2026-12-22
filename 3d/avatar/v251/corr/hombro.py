import sys,time; sys.path.insert(0,'corr'); from base import *; from sim import *
RAD=np.pi/180
def ritmo(u):  # la misma curva que biblioteca.js: cuánto sube la clavícula con el brazo hacia u (marco del pecho)
    th=np.degrees(np.arccos(np.clip(-u[1]/np.linalg.norm(u),-1,1))); x=np.clip((th-25)/140,0,1); return 31*RAD*x*x*(3-2*x),th
suav=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1))
def deltoides(X,J,E,prof,izq=1.,frente=np.array([0,0,1.]),mitad=115.):
    """desplazamiento hacia fuera del deltoides alrededor del húmero J→E. prof: [(t en m, subida en m)…]; lo de arriba/fuera entero, delante y detrás menos, la cara interna nada"""
    e=E-J; L=np.linalg.norm(e); e=e/L; fr=frente-e*(frente@e); fr/=np.linalg.norm(fr); up=np.cross(fr,e)*izq; V=X-J; t=V@e; a=V@up; b=V@fr; r=np.hypot(a,b); ph=np.degrees(np.arctan2(b,a))
    A=np.interp(t,[q[0] for q in prof],[q[1] for q in prof],left=0,right=0); f=np.cos(np.clip(abs(ph)/mitad,0,1)*np.pi/2)**1.3; k=A*f*suav(.004,.022,r)*(1-suav(.09,.13,r)); return k[:,None]*((a/(r+1e-9))[:,None]*up+(b/(r+1e-9))[:,None]*fr)
# forma de partida: la mujer tenía el brazo sin deltoides (3 cm de radio desde el mismo hombro); se le da el suyo, en la T
BASE={'m':[(-.05,0),(-.02,.001),(.0,.005),(.02,.0145),(.04,.019),(.07,.016),(.10,.009),(.13,.003),(.16,0)],'h':[(-.05,0),(.0,0),(.03,.002),(.08,.002),(.13,0)]}
CONT={'m':[(-.05,0),(-.02,.0015),(.0,.006),(.025,.0155),(.05,.0145),(.08,.009),(.11,.004),(.15,0)],'h':[(-.05,0),(-.01,.002),(.02,.007),(.05,.010),(.09,.007),(.13,.002),(.16,0)]}   # lo que crece al contraerse (brazo a 90°)
class Hombro:
    def __init__(s,f):
        s.av=Av(f'corr/{f}.json'); o=s.o=s.av.mallas[0]; b=o.mw@o.bi; s.J={h:(b@np.linalg.inv(i))[:3,3] for h,i in zip(o.h,o.inv)}; s.f=f
        for m in s.av.mallas:
            d=deltoides(m.P,s.J['LeftArm'],s.J['LeftForeArm'],BASE[f]); q=m.P*[-1,1,1]; m.d0=d+deltoides(q,s.J['LeftArm'],s.J['LeftForeArm'],BASE[f])*[-1,1,1]; m.P=m.P+m.d0
        s.hC=hijos(o,'LeftShoulder'); s.hB=hijos(o,'LeftArm')|{'LeftArmSinGiro'}
    def giros(s,u,e=None):   # G de cada hueso con el brazo hacia u (giro mínimo desde la T) y la clavícula subida e
        u=np.array(u,float); u/=np.linalg.norm(u); e=ritmo(u)[0] if e is None else e; C=en(s.J['LeftShoulder'],rodr([0,0,1],e)); d=np.array([1.,0,0]); Rc=C[:3,:3]
        B=C@en(s.J['LeftArm'],swing(d,Rc.T@u)); G={h:C for h in s.hC}; G.update({h:B for h in s.hB}); return G,C,B
