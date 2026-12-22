# ver_h.py <h|m> <claves> <salida> : antes (piel normal) y después (con la simulación) desde delante, atrás y arriba
exec(open('corr/hombro_sim.py').read().split("\nif __name__")[0]); from dib import *
f=sys.argv[1]; s=Sim(f).armar(); fil=[]
for k in sys.argv[2].split(','):
    z=np.load(f'corr/res/{f}_{k}.npz'); G,C,B=s.giros(CL[k]); par=[[],[]]
    for o,rr in zip(s.av.mallas,s.metas(k,CL[k],z['x'])):
        Y=rr[2]; o.P=o.P-o.d0; X=piel(o,G); o.P=o.P+o.d0; so=soldar(o.P); c=np.array([.93,.92,.9] if len(o.P)>10000 else [.25,.27,.32])
        for j,x in enumerate((X,Y)): par[j].append((x,o.F,normales(x,o.F,so),c))
    ce=s.Ja+np.array([-.02,.0,0])
    for az,el in ((8,5),(172,12),(60,35)): 
        for j in (0,1): fil.append((dibujar(par[j],ce,az,el,.62),f'{k} {["antes","despues"][j]}'))
hoja(fil,sys.argv[3],6)
