# mv.sh <avatar> <n>: mide la caminata en cadena por los 173 ejercicios (n procesos) → tmp/mv_<avatar>.txt
S=__S__; cd $S; [ -s clips.txt ] || node -e "
const {chromium}=require('/opt/node22/lib/node_modules/playwright');(async()=>{const n=await chromium.launch();const p=await n.newPage();await p.goto('http://localhost:8766/3d/preview/index.html');await p.waitForFunction(()=>window.__m);console.log((await p.evaluate(()=>window.__m.registro3d().lista.map(x=>x.clip))).join(' '));await n.close()})()" > clips.txt
python3 - $2 <<'P'
import sys,random
n=int(sys.argv[1]); C=list(dict.fromkeys(open('clips.txt').read().split())); random.seed(int(__import__('os').environ.get('SEMILLA','5'))); random.shuffle(C); C.append(C[0])
k=(len(C)-1+n-1)//n
open('tmp/mv_partes.txt','w').write('\n'.join('>'.join(C[i*k:(i+1)*k+1]) for i in range(n)))
P
i=0; while read -r l || [ -n "$l" ]; do MODO=medir AVATAR=../../glb/$1.glb node tools/viaje.cjs tmp/x "$l" > tmp/mv_$1_$i.txt 2>&1 & i=$((i+1)); done < tmp/mv_partes.txt; wait; cat tmp/mv_$1_?.txt > tmp/mv_$1.txt; wc -l tmp/mv_$1.txt
