import re,glob
for a in ('prueba','mujer'):
    T=open(f'tmp/mv_avatar_{a}.txt').read().split('\n'); L=[l for l in T if ' T ' in l]; print('==',a,len(L),'no termina',sum('NO TERMINA' in l for l in T),'errores',sum('ERROR' in l for l in T))
    for campo,lim,n in (('vmax',7.5,14),('ac',350,6),('desliza',.65,8),('pop',.3,6),('suelo',.03,4)):
        R=[]
        for l in L:
            m=re.search(r'\| '+campo+r' +([\d.]+)(.*?)(\||$)',l)
            if m: R.append((float(m[1]),m[2].strip(),l.split()[0]))
        R.sort(reverse=True); print(campo,'>',lim,':',sum(r[0]>lim for r in R),' ; '.join(f'{r[0]} {r[1]} {r[2]}' for r in R[:n] if r[0]>lim))
    t=sorted(float(re.search(r' T ([\d.]+)',l)[1]) for l in L); print('T',t[0],t[len(t)//2],t[-1],'| >6.8 s:',sum(x>6.8 for x in t))
I=[l for f in glob.glob('tmp/int_*.txt') for l in open(f) if l.strip()]; print('interrupciones',len(I),'no termina',sum('NO TERMINA' in l for l in I),'errores',sum('ERROR' in l for l in I)); R=sorted(((float(re.search(r'\| v ([\d.]+)',l)[1]),l[:150].strip()) for l in I if '| v ' in l),reverse=True); print(*[r[1] for r in R[:6]],sep='\n')
