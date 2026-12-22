import re,sys
L=[l for l in open(sys.argv[1]) if ' T ' in l]; print(len(L),'viajes')
def g(l,p): m=re.search(p,l); return float(m.group(1)) if m else 0
F={'T':r' T ([\d.]+)','v':r' v ([\d.]+)','roce':r'roce ([\d.]+)','pisa':r'pisa ([\d.]+)','vmax':r'vmax ([\d.]+)','ac':r'ac ([\d.]+)','desliza':r'desliza ([\d.]+)','suelo':r'suelo ([\d.]+)','cam':r'cam ([\d.]+)','pop':r'pop ([\d.]+)','prep':r'\+(\d+)ms'}
for k,p in F.items():
    x=sorted(g(l,p) for l in L); print(k,'min %.2f med %.2f p90 %.2f max %.2f'%(x[0],x[len(x)//2],x[int(len(x)*.9)],x[-1]))
k=sys.argv[2] if len(sys.argv)>2 else 'vmax'
for l in sorted(L,key=lambda l:-g(l,F[k]))[:int(sys.argv[3]) if len(sys.argv)>3 else 14]: print(l.strip()[:int(sys.argv[4]) if len(sys.argv)>4 else 420])
