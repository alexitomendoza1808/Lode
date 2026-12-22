// Primeros planos: node cerca.cjs <clip> <salida.png> <fase0..1> 'az,el,dist,ox,oy,oz;...'  (AVATAR=...)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const { cargaDemo } = require('__LODE__/3d/preview/carga.cjs');
const [clip, out, faseA = '0.4', camsA = '0,10,1.2,0,1.3,0'] = process.argv.slice(2);
(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pag = await nav.newPage({ viewport: { width: +(process.env.W||640), height: +(process.env.H||640) }, deviceScaleFactor: 1 });
  pag.on('pageerror', (x) => console.log('ERROR', x.message));
  pag.on('console', (x) => { if (x.type() === 'error' || x.type() === 'warning') console.log('consola', x.text().slice(0, 300)); });
  await pag.goto((process.env.URL || 'http://localhost:8765') + '/3d/preview/index.html');
  await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d());
  const e = reg.lista.find((x) => x.clip === clip);
  await pag.evaluate((op) => window.preparar(op), { cfg: { clip: e.clip, focos: e.focos }, carga: cargaDemo(e), avatar: process.env.AVATAR, vistas: [0], ancho: +(process.env.W||640), alto: +(process.env.H||640) });
  await pag.evaluate(([h, mr, pu]) => { window.__hueso = h; window.__marco = mr; window.__pulso = pu; }, [process.env.HUESO || 'Spine2', !!process.env.MARCO, process.env.PULSO != null ? +process.env.PULSO : null]);
  if (process.env.DQS != null) await pag.evaluate((k) => { const a = window.motor._dbg.avatar; if (a) a.mat.userData.dqs.uDQS.value = k; }, +process.env.DQS);
  const R = await pag.evaluate(() => { const o=[]; const mo=window.motor,a=mo._dbg.act,T=a.T,tot=T.con+T.arriba+T.exc+T.abajo; a.accion.time=.5*tot; mo.avanzar(0); for(let k=0;k<30;k++) mo.avanzar(.0001); mo._dbg.escena.updateMatrixWorld(true);
 mo._dbg.escena.traverse((m)=>{ if(!m.isSkinnedMesh) return; const g=m.geometry,p=g.attributes.position,nn=g.attributes.normal,mu=g.attributes._musculo,fi=g.attributes._fibra,M={}; const V=m.position.constructor; const P=[]; for(let i=0;i<p.count;i++) P.push(m.getVertexPosition(i,new V()));
  // aristas abiertas por posición exacta en reposo
  const id=[],K={}; for(let i=0;i<p.count;i++){ const k=p.getX(i)+','+p.getY(i)+','+p.getZ(i); if(!(k in K)) K[k]=i; id.push(K[k]); }
  const E={}; const ix=g.index; for(let t=0;t<ix.count;t+=3) for(let c=0;c<3;c++){ const x=id[ix.getX(t+c)],y=id[ix.getX(t+(c+1)%3)]; if(x===y) continue; const k=x<y?x+'_'+y:y+'_'+x; E[k]=(E[k]||0)+1; }
  const V3=P[0].constructor; const RP=[]; for(let i=0;i<p.count;i++) RP.push(new V3(p.getX(i),p.getY(i),p.getZ(i))); const LB=[]; const pr=Object.getPrototypeOf(m); for(let i=0;i<p.count;i++){const v=RP[i].clone(); pr.applyBoneTransform.call(m,i,v); LB.push(v.applyMatrix4(m.matrixWorld));} const dh=(Q,f)=>{const N=f.map(t=>{const [a_,b_,c_]=[0,1,2].map(c=>Q[ix.getX(t*3+c)]); return new V3().subVectors(b_,a_).cross(new V3().subVectors(c_,a_)).normalize();}); return N[0].dot(N[1]).toFixed(2);}; const FN=[],EF={}; for(let t=0;t<ix.count;t+=3){ const [a_,b_,c_]=[0,1,2].map(c=>P[ix.getX(t+c)]); const n=new V3().subVectors(b_,a_).cross(new V3().subVectors(c_,a_)); FN.push([n.length()/2,n.normalize()]); for(let c=0;c<3;c++){const x=id[ix.getX(t+c)],y=id[ix.getX(t+(c+1)%3)]; const k=x<y?x+'_'+y:y+'_'+x; (EF[k]=EF[k]||[]).push(t/3);} }
 const bones=m.skeleton.bones,si=g.attributes.skinIndex,sw=g.attributes.skinWeight; const L=[]; for(const k in EF){ const f=EF[k]; if(f.length!==2) continue; const d=FN[f[0]][1].dot(FN[f[1]][1]); if(d<-.2 && Math.min(FN[f[0]][0],FN[f[1]][0])>2e-7){ const v=+k.split('_')[0]; const w=[]; for(let c=0;c<4;c++) if(sw.getComponent(v,c)>.02) w.push(bones[si.getComponent(v,c)].name.replace('mixamorig','')+':'+sw.getComponent(v,c).toFixed(2)); L.push([d.toFixed(2),'reposo '+dh(RP,f),'lbs '+dh(LB,f),P[v].toArray().map(x=>+x.toFixed(3)),'rep '+[p.getX(v),p.getY(v),p.getZ(v)].map(x=>x.toFixed(3)),w.join(' '),(FN[f[0]][0]*1e6).toFixed(1),(FN[f[1]][0]*1e6).toFixed(1)].join(' | ')); } }
 o.push({n:m.name,plegadas:L.length,L:L.filter(x=>!/Hand|Foot|Toe|Head/.test(x)).filter(x=>/Spine1/.test(x)).slice(0,14)}); }); return o; }); console.log(JSON.stringify(R,null,1)); await nav.close();
})().catch((x) => { console.error(x); process.exit(1); });
