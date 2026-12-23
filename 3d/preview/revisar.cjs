// LODE · revisión automática de las animaciones del avatar real. Para cada ejercicio del registro y en 7 momentos de la
// repetición comprueba, con la malla deformada de verdad (skin + mano cerrada):
//   1. agarre: el centro del puño de cada mano que sostiene algo está sobre el mango (≤ 2 cm)
//   2. colisiones: ningún punto del cuerpo dentro del equipo (barra, mancuernas, mangos, discos) ni de los muebles
//      (banco, asiento, máquina) — se ignoran las manos que agarran; se informa por zona (cabeza, tronco, brazos, piernas)
//   3. codos dentro del tronco
//   4. discos: lo que se ve en la barra / la pila / la etiqueta coincide exactamente con el peso
//   5. rango de movimiento: ángulos de codo, rodilla, cadera y hombro al principio y al final (def.rom)
//   6. (v208) penetración: el equipo (barra, mancuerna, mango, disco) ATRAVIESA piernas o cadera (núcleo del equipo, 0 tolerancia)
//   7. (v208) barra por la cara: ningún punto de la cabeza dentro de una barra, mango o barra fija (también los muebles)
//   9. (ronda 4) cable: la ruta del cable de la polea no pasa por la cabeza ni por el tronco (a menos de 6 mm de la piel)
//   8. (v212) saltos de un fotograma: cambios bruscos de pose entre cuadros consecutivos y en el punto de bucle (huesos y equipo)
//  10-13. (v255) nada bajo el suelo; tobillos del derecho y en rango; las palmas de apoyo tocan la superficie; ningún puño cerrado en el aire
// Uso: node 3d/preview/revisar.cjs <salida.json> [SOLO=clip1,clip2] [GRUPO=pecho]
const { chromium } = require('playwright');
const fs = require('fs');
const { cargaDemo } = require('./carga.cjs');
const URL = process.env.URL || 'http://localhost:8765';
const out = process.argv[2] || 'revision.json';

function revisarEnPagina(op) {
  const m = window.motor, d = m._dbg, act = d.act, def = act.def, rig = d.cuerpo.rig, H = rig.H;
  const malla = rig.formas[0] || (() => { let o; d.cuerpo.raiz.traverse((x) => { if (x.isSkinnedMesh && !/^Ropa/.test(x.name) && !o) o = x; }); return o; })();
  const T = malla.position.constructor, Q = malla.quaternion.constructor;
  const v = new T(), w = new T();
  const g = malla.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, huesos = malla.skeleton.bones;
  // zona de cada vértice según su hueso dominante
  const zonaHueso = huesos.map((b) => { const n = b.name.replace(/^mixamorig:?/, ''); if (/Head|Neck/.test(n)) return 'cabeza'; if (/Hand/.test(n)) return /Left/.test(n) ? 'manoL' : 'manoR'; if (/Arm|Shoulder/.test(n)) return /ForeArm/.test(n) ? 'antebrazo' : 'brazo'; if (/Spine|Hips/.test(n)) return 'tronco'; return 'piernas'; });
  const idx = [], zona = [], hueso = [];
  for (let i = 0; i < si.count; i += 2) { let bw = 0, bi = 0; for (let j = 0; j < 4; j++) { const x = sw.getComponent(i, j); if (x > bw) { bw = x; bi = si.getComponent(i, j); } } idx.push(i); zona.push(zonaHueso[bi]); hueso.push(huesos[bi].name.replace(/^mixamorig:?/, '')); }
  const fallos = [], medidas = {};
  const add = (f) => { if (!fallos.some((x) => x.tipo === f.tipo && x.que === f.que)) fallos.push(f); };
  // piezas de equipo y muebles: cajas orientadas (la caja de la geometría en el espacio de cada malla)
  function cajas(raiz, margen, tipo) {
    const r = [];
    raiz.updateMatrixWorld(true);
    raiz.traverse((o) => {
      if (!o.isMesh || !o.visible || o.isInstancedMesh || o.userData.adorno) return;
      let vis = true, ap = !!o.userData.apoyo, ct = !!o.userData.contacto; o.traverseAncestors((a) => { if (a.visible === false) vis = false; if (a.userData.apoyo) ap = true; if (a.userData.contacto) ct = true; }); if (!vis || ct) return;
      const tp = ap ? 'mueble' : tipo, mrg = ap ? Math.max(margen, 0.018) : margen;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox.clone();
      const s = new T(); o.matrixWorld.decompose(new T(), new Q(), s);
      const mg = new T(mrg / Math.abs(s.x || 1), mrg / Math.abs(s.y || 1), mrg / Math.abs(s.z || 1));
      b.min.add(mg); b.max.sub(mg);
      if (b.min.x >= b.max.x || b.min.y >= b.max.y || b.min.z >= b.max.z) return;
      r.push({ inv: o.matrixWorld.clone().invert(), b, tipo: tp, nombre: o.name || o.geometry.type, cil: o.geometry.type === 'CylinderGeometry' });
    });
    return r;
  }
  // revisión: los cilindros (rodillos, barras de mueble) se comprueban como cilindros, no como su caja (las esquinas daban falsos choques)
  function dentro(c, w) {
    if (!c.b.containsPoint(w)) return false;
    if (!c.cil) return true;
    const cx = (c.b.min.x + c.b.max.x) / 2, cz = (c.b.min.z + c.b.max.z) / 2, rr = (c.b.max.x - c.b.min.x) / 2;
    return (w.x - cx) ** 2 + (w.z - cz) ** 2 <= rr * rr;
  }
  // discos (InstancedMesh): un cilindro por disco visible
  function discos(obj) {
    const r = [];
    if (!obj || !obj.carga) return r;
    const c = obj.carga, M4 = obj.grupo.matrixWorld;
    for (const x of c.lista || []) { if (x.sale) continue; const centro = new T(x.lado * x.x, 0, 0).applyMatrix4(M4); const eje = new T(1, 0, 0).transformDirection(M4); r.push({ centro, eje, radio: (x.d || 0.45) / 2 - 0.01, medio: (x.g || 0.03) / 2 }); }
    return r;
  }
  const ang = (a, b, c) => { const u = a.clone().sub(b).normalize(), t = c.clone().sub(b).normalize(); return Math.acos(Math.max(-1, Math.min(1, u.dot(t)))) * 180 / Math.PI; };
  const P = (k) => H[k].getWorldPosition(new T());
  const fases = window.__fases ? window.__fases : [0, 0.15, 0.35, 0.5, 0.65, 0.85, 1]; // FASES=0.6,0.7: probar más fases
  const angulos = {};
  for (const p of fases) {
    m.fase(p);
    d.cuerpo.raiz.updateMatrixWorld(true);
    const ag = def.agarres(p);
    // 1. agarre
    const agarran = [];
    for (const k of ['L', 'R']) {
      const a = ag[k];
      if (!a || (a.cierre != null && a.cierre < 0.5)) continue;
      agarran.push(k);
      const gU = d.act.agUsado && d.act.agUsado[k] ? d.act.agUsado[k].grip : a.grip; // donde quedó el agarre de verdad (la barra se aparta del cuerpo)
      const e = rig.puntoAgarre(k === 'L' ? 'Left' : 'Right').distanceTo(gU);
      medidas['agarre' + k] = Math.max(medidas['agarre' + k] || 0, +e.toFixed(3));
      if (e > 0.02) add({ tipo: 'agarre', que: 'mano ' + k, p, dist: +e.toFixed(3) });
      // dedos de verdad: cada falange debe quedar pegada al mango (ni dentro ni flotando)
      if (rig.manos && a.eje && (a.cierre == null || a.cierre >= 0.9)) { // con la mano entreabierta (rack, goblet) no se exige el cierre
        const l = k === 'L' ? 'Left' : 'Right', eje = a.eje.clone().normalize(), r = rig.manos.ultimo[k];
        const g0 = rig.puntoAgarre(l), dd = (b) => { const w = b.getWorldPosition(new T()).sub(g0); w.addScaledVector(eje, -w.dot(eje)); return w.length(); };
        let dentro = 0, lejos = 0;
        for (const d of ['Index', 'Middle', 'Ring', 'Pinky']) {
          const c = rig.manos.cad[l][d];
          for (const j of [1, 2, 3]) { const x = dd(c[j]) - r; if (x < 0.002) dentro = Math.max(dentro, +(0.002 - x).toFixed(3)); if (x > 0.03) lejos = Math.max(lejos, +x.toFixed(3)); }
        }
        medidas['dedos' + k] = Math.max(medidas['dedos' + k] || 0, lejos);
        if (dentro) add({ tipo: 'dedos', que: 'falange dentro del mango ' + k, p, dist: dentro });
        if (lejos) add({ tipo: 'dedos', que: 'dedos sin cerrar ' + k, p, dist: lejos });
      }
    }
    // 2. colisiones
    const eq = act.eq;
    const piezas = [];
    if (eq.obj && eq.obj.grupo && eq.tipo !== 'pila') piezas.push(...cajas(eq.obj.grupo, 0.004, 'equipo'));
    for (const x of eq.manc || []) piezas.push(...cajas(x.o.grupo, 0.004, 'equipo'));
    for (const x of eq.partes || []) piezas.push(...cajas(x.obj, 0.004, 'equipo'));
    piezas.push(...cajas(act.props, 0.018, 'mueble'));
    const ds = []; if (eq.obj) ds.push(...discos(eq.obj)); for (const x of eq.manc || []) ds.push(...discos(x.o));
    // v208: núcleos (equipo encogido 1 cm) para la penetración real en piernas/cadera, y todas las barras para la cabeza
    const nucleos = [];
    if (eq.obj && eq.obj.grupo && eq.tipo !== 'pila') nucleos.push(...cajas(eq.obj.grupo, 0.0125, 'equipo'));
    for (const x of eq.manc || []) nucleos.push(...cajas(x.o.grupo, 0.0125, 'equipo'));
    for (const x of eq.partes || []) nucleos.push(...cajas(x.obj, 0.0125, 'equipo'));
    const paraCabeza = [];
    if (eq.obj && eq.obj.grupo && eq.tipo !== 'pila') paraCabeza.push(...cajas(eq.obj.grupo, 0.006, 'equipo'));
    for (const x of eq.partes || []) paraCabeza.push(...cajas(x.obj, 0.006, 'equipo'));
    paraCabeza.push(...cajas(act.props, 0.006, 'mueble').filter((c) => /Cylinder/.test(c.nombre)));
    // ronda 4: cables de polea (segmentos de la ruta) para comprobar que no pasan por la cabeza ni por el tronco
    const segs = [];
    if (def.cables) for (const ruta of def.cables(p)) { const pts = ruta.map((q) => q || (eq.obj && eq.obj.arriba ? eq.obj.arriba(new T()) : null)).filter(Boolean); for (let i = 0; i + 1 < pts.length; i++) segs.push([pts[i], pts[i + 1]]); }
    const dSeg = (x, a, b) => { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, x.clone().sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq()))); return x.distanceTo(a.clone().addScaledVector(ab, t)); };
    let cab = 0, cabDet = {};
    let pen = 0, penDet = {}, cara = 0, caraDet = {};
    const cuenta = {}, detalle = {};
    let yMin = 0, nMin = 0;
    for (let n = 0; n < idx.length; n++) {
      const z = zona[n];
      malla.getVertexPosition(idx[n], v).applyMatrix4(malla.matrixWorld);
      if (v.y < yMin) { yMin = v.y; nMin = n; }
      const agarrando = (z === 'manoL' && agarran.includes('L')) || (z === 'manoR' && agarran.includes('R'));
      for (const c of piezas) {
        if (agarrando && c.tipo === 'equipo') continue;
        if ((z === 'manoL' || z === 'manoR') && c.tipo === 'mueble') continue; // las manos se apoyan en los muebles
        w.copy(v).applyMatrix4(c.inv);
        if (dentro(c, w)) { const kk = c.tipo + '|' + z; cuenta[kk] = (cuenta[kk] || 0) + 1; const dk = kk + '|' + hueso[n] + '>' + c.nombre; detalle[dk] = (detalle[dk] || 0) + 1; }
      }
      const pierna = z === 'piernas' || hueso[n] === 'Hips';
      if (pierna) for (const c of nucleos) { w.copy(v).applyMatrix4(c.inv); if (dentro(c, w)) { pen++; const k2 = hueso[n] + '>' + c.nombre; penDet[k2] = (penDet[k2] || 0) + 1; } }
      if (pierna) for (const c of ds) { const r = v.clone().sub(c.centro), a = r.dot(c.eje); if (Math.abs(a) < c.medio - 0.006 && r.addScaledVector(c.eje, -a).length() < c.radio - 0.01) { pen++; penDet[hueso[n] + '>disco'] = (penDet[hueso[n] + '>disco'] || 0) + 1; } }
      if (segs.length && (z === 'cabeza' || z === 'tronco')) for (const [sa, sb] of segs) if (dSeg(v, sa, sb) < 0.006) { cab++; cabDet[z] = (cabDet[z] || 0) + 1; }
      if (z === 'cabeza') for (const c of paraCabeza) { w.copy(v).applyMatrix4(c.inv); if (dentro(c, w)) { cara++; caraDet[c.nombre] = (caraDet[c.nombre] || 0) + 1; } }
      if (!agarrando) for (const c of ds) {
        const r = v.clone().sub(c.centro), a = r.dot(c.eje);
        if (Math.abs(a) < c.medio && r.addScaledVector(c.eje, -a).length() < c.radio) { const kk = 'disco|' + z; cuenta[kk] = (cuenta[kk] || 0) + 1; }
      }
    }
    const top3 = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, x]) => k + ' ×' + x).join(', ');
    if (pen > 2) add({ tipo: 'penetracion', que: 'equipo atraviesa piernas o cadera', p, puntos: pen, detalle: top3(penDet) });
    if (cara > 0) add({ tipo: 'cara', que: 'barra atraviesa la cabeza', p, puntos: cara, detalle: top3(caraDet) });
    if (cab > 2) add({ tipo: 'cable', que: 'el cable de la polea atraviesa el cuerpo', p, puntos: cab, detalle: top3(cabDet) });
    for (const [kk, nn] of Object.entries(cuenta)) {
      const [tipo, z] = kk.split('|');
      // la barra o la mancuerna que roza los muslos / las espinillas al subir pegada (rumano, peso muerto) o el antebrazo en el
      // rack frontal es técnica correcta: se tolera un roce ligero (≤ 16 puntos); un disco que roza el muslo, ≤ 8
      const roce = (z === 'piernas' || z === 'antebrazo');
      const lim = tipo === 'mueble' ? (z === 'tronco' || z === 'piernas' ? 25 : 6) : tipo === 'disco' ? (def.toleraDisco ? 1e9 : roce ? 8 : 3) : roce ? 16 : 3;
      const det = Object.entries(detalle).filter(([k]) => k.startsWith(kk + '|')).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, x]) => k.split('|')[2] + ' ×' + x).join(', ');
      if (nn > lim) add({ tipo: 'colision', que: (tipo === 'mueble' ? 'cuerpo dentro del mueble' : tipo === 'disco' ? 'disco' : 'equipo') + ' · ' + z, p, puntos: nn, detalle: det });
    }
    // 3. codos dentro del tronco: rodaja del tronco a la altura del codo
    const sp0 = P('Hips'), sp1 = P('Neck'), eje = sp1.clone().sub(sp0); const L = eje.length(); eje.normalize();
    for (const [lado, k] of [['Left', 'L'], ['Right', 'R']]) {
      const E = P(lado + 'ForeArm'), t = E.clone().sub(sp0).dot(eje);
      if (t < 0 || t > L) continue;
      const c = sp0.clone().addScaledVector(eje, t);
      const rE = E.clone().sub(c).addScaledVector(eje, 0); const dE = rE.clone().addScaledVector(eje, -rE.dot(eje));
      let rMax = 0;
      for (let n = 0; n < idx.length; n++) {
        if (zona[n] !== 'tronco') continue;
        malla.getVertexPosition(idx[n], v).applyMatrix4(malla.matrixWorld);
        const r = v.clone().sub(c); if (Math.abs(r.dot(eje)) > 0.03) continue;
        const dr = r.addScaledVector(eje, -r.dot(eje));
        if (dr.clone().normalize().dot(dE.clone().normalize()) > 0.97) rMax = Math.max(rMax, dr.length());
      }
      if (rMax && dE.length() < rMax - 0.025) add({ tipo: 'colision', que: 'codo ' + k + ' dentro del tronco', p, hueco: +(rMax - dE.length()).toFixed(3) });
    }
    // 10. (v255) nada del cuerpo por debajo del suelo (1,2 cm de margen: la piel se aplasta al apoyar)
    {
      if (yMin < -0.012) add({ tipo: 'suelo', que: hueso[nMin] + ' bajo el suelo', p, hueco: +(-yMin).toFixed(3) });
    }
    // 11. (v255) tobillo: el pie, del derecho y sin doblarse más de lo que da un tobillo (+: punta hacia la espinilla)
    for (const l of ['Left', 'Right']) {
      const iF = huesos.indexOf(H[l + 'Foot']), M4 = H[l + 'Foot'].matrixWorld.clone().multiply(malla.skeleton.boneInverses[iF]), sh = P(l + 'Foot').sub(P(l + 'Leg')).normalize();
      const f = Math.atan2(-new T(0, 0, 1).transformDirection(M4).dot(sh), new T(0, -1, 0).transformDirection(M4).dot(sh)) * 180 / Math.PI;
      if (f > 46 || f < -88) add({ tipo: 'tobillo', que: 'pie ' + l[0] + (Math.abs(f) > 95 ? ' del revés' : ' demasiado doblado'), p, angulo: Math.round(f) });
    }
    // 12. (v255) mano plana de apoyo: la palma llega a la superficie (antes flotaba hasta 19 cm)
    for (const k of ['L', 'R']) { const a = ag[k]; if (!a || a.cierre !== -1) continue; const h = P((k === 'L' ? 'Left' : 'Right') + 'Hand').y - a.grip.y - rig.M.apoyo; if (Math.abs(h) > 0.02) add({ tipo: 'apoyo', que: 'mano ' + k + ' sin apoyar', p, dist: +h.toFixed(3) }); }
    // 13. (v255) puño cerrado con algo dentro: equipo, asa o mueble a menos de 2 cm del centro del agarre (o la otra mano)
    {
      const G = {}; for (const k of ['L', 'R']) { const a = ag[k]; if (a && (a.cierre == null || a.cierre >= 0.9)) G[k] = rig.puntoAgarre(k === 'L' ? 'Left' : 'Right').clone(); }
      if (!(G.L && G.R && G.L.distanceTo(G.R) < 0.1)) for (const k in G) {
        let dm = 9;
        for (const o of [act.props, ...(eq.partes || []).map((x) => x.obj), ...(eq.manc || []).map((x) => x.o.grupo), eq.obj && eq.obj.grupo]) if (o) o.traverse((x) => {
          if (!x.isMesh || !x.visible || x.isInstancedMesh || x.userData.adorno) return;
          if (!x.geometry.boundingBox) x.geometry.computeBoundingBox();
          const c = G[k].clone().applyMatrix4(x.matrixWorld.clone().invert()).clamp(x.geometry.boundingBox.min, x.geometry.boundingBox.max).applyMatrix4(x.matrixWorld);
          dm = Math.min(dm, c.distanceTo(G[k]));
        });
        if (dm > 0.025) add({ tipo: 'puno', que: 'mano ' + k + ' cerrada en el aire', p, dist: +dm.toFixed(3) });
      }
    }
    // 5. ángulos
    const up = P('Neck').sub(P('Hips')).normalize();
    for (const [lado, k] of [['Left', 'L'], ['Right', 'R']]) {
      const a = (n) => P(lado + n);
      angulos[p] = angulos[p] || {};
      angulos[p]['codo' + k] = ang(a('Arm'), a('ForeArm'), a('Hand'));
      angulos[p]['rodilla' + k] = ang(a('UpLeg'), a('Leg'), a('Foot'));
      angulos[p]['cadera' + k] = ang(P('Neck'), a('UpLeg'), a('Leg'));
      angulos[p]['hombro' + k] = Math.acos(Math.max(-1, Math.min(1, a('ForeArm').sub(a('Arm')).normalize().dot(up.clone().negate())))) * 180 / Math.PI;
    }
  }
  // 8. saltos de un fotograma (v212): recorre el tiempo real del clip (360 muestras, incluido el punto de bucle) y busca, hueso a
  //    hueso: (a) ida y vuelta: un cuadro que se aleja de sus dos vecinos mientras los vecinos casi coinciden (pose por defecto o
  //    hueso volteado un cuadro); (b) paso imposible: más de 8 m/s (≥ 5 cm por cuadro); (c) pico: paso > 3 × la mediana de sus vecinos;
  //    (d) bucle: el último cuadro ≠ el primero. También mira el equipo (barra/mancuernas/partes) con el mismo criterio.
  {
    const a = act.accion, dur = a.getClip().duration, N = 360, ks = Object.keys(H), pos = [];
    const objs = []; const eq0 = act.eq; if (eq0.obj && eq0.obj.grupo) objs.push(['equipo', eq0.obj.grupo]); for (const x of eq0.manc || []) objs.push(['mancuerna ' + x.k, x.o.grupo]); for (const x of eq0.partes || []) if (!x.obj.userData.periodico) objs.push(['parte', x.obj]);
    const nombres = ks.concat(objs.map((o) => o[0]));
    for (let i = 0; i <= N; i++) { a.time = (i / N) * dur * 0.99999; a.paused = false; m.avanzar(0); d.cuerpo.raiz.updateMatrixWorld(true); pos.push(ks.map((k) => P(k)).concat(objs.map((o) => o[1].getWorldPosition(new T())))); }
    const nb = nombres.length, at = (i) => pos[((i % N) + N) % N];
    const paso = (i, j) => at(i)[j].distanceTo(at(i - 1)[j]);
    let peor = { d: 0 }, medT = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < nb; j++) {
      const d1 = paso(i, j), d2 = paso(i + 1, j), dv = at(i + 1)[j].distanceTo(at(i - 1)[j]);
      medT.push(d1);
      const vec = []; for (let q = -3; q <= 3; q++) if (q) vec.push(paso(i + q, j)); vec.sort((x, y) => x - y); const mv = Math.max(4e-4, (vec[2] + vec[3]) / 2);
      const ida = Math.min(d1, d2) > 0.012 && dv < 0.5 * Math.min(d1, d2);
      const imposible = d1 > Math.max(0.05, (8 * dur) / N); // más de 8 m/s (un brazo al saltar va a ~7 m/s sin ser un salto)
      const pico = d1 > 0.012 && d1 / mv > 3;
      if ((ida || imposible || pico) && d1 > peor.d) peor = { d: d1, t: i / N, que: nombres[j], tipo: ida ? 'ida y vuelta' : imposible ? 'paso imposible' : 'pico', r: d1 / mv };
    }
    medT.sort((x, y) => x - y);
    const med = medT[medT.length >> 1] || 1e-4;
    medidas.salto = peor.d ? { max: +peor.d.toFixed(3), t: +peor.t.toFixed(3), hueso: peor.que, tipo: peor.tipo, ratio: +peor.r.toFixed(1) } : { max: 0 };
    if (peor.d) add({ tipo: 'salto', que: peor.tipo + (peor.t < 0.004 || peor.t > 0.995 ? ' en el punto de bucle' : ' a mitad del clip') + ' · ' + peor.que, t: +peor.t.toFixed(3), dist: +peor.d.toFixed(3) });
    let wrap = 0, wk = ''; for (let j = 0; j < nb; j++) { const x = pos[N][j].distanceTo(pos[0][j]); if (x > wrap) { wrap = x; wk = nombres[j]; } }
    if (wrap > Math.max(0.012, 4 * med)) add({ tipo: 'salto', que: 'en el punto de bucle (fin ≠ inicio) · ' + wk, dist: +wrap.toFixed(3) });
  }
  // 4. discos y etiqueta
  const est = m.estado(), car = window.__carga;
  if (car.tipo === 'barra') {
    const s = (a) => (a || []).reduce((x, y) => x + y, 0);
    const total = s(est.izq) + s(est.der) + (car.barra != null ? car.barra : 20);
    medidas.discos = { izq: est.izq, der: est.der, total };
    if (JSON.stringify(est.izq) !== JSON.stringify(est.der)) add({ tipo: 'discos', que: 'lados distintos', izq: est.izq, der: est.der });
    if (Math.abs(total - car.total) > 1e-6) add({ tipo: 'discos', que: 'no suma el peso', visto: total, pedido: car.total });
  } else if (car.tipo === 'pila') {
    if (est.pin !== car.sel) add({ tipo: 'discos', que: 'pin en otra placa', visto: est.pin, pedido: car.sel });
  }
  if (est.etiqueta !== car.etiqueta) add({ tipo: 'etiqueta', que: 'texto distinto', visto: est.etiqueta, pedido: car.etiqueta });
  // rango de movimiento esperado
  for (const r of def.rom || []) {
    const k = r.art + (r.lado || '');
    for (const [ph, rango] of [[0, r.p0], [1, r.p1]]) {
      if (!rango || !angulos[ph] || angulos[ph][k] == null) continue;
      const a = angulos[ph][k];
      if (a < rango[0] - 8 || a > rango[1] + 8) add({ tipo: 'rango', que: k + ' en p=' + ph, angulo: Math.round(a), esperado: rango });
    }
  }
  const resumen = {};
  for (const ph of [0, 1]) for (const [k, a] of Object.entries(angulos[ph] || {})) resumen[k + '@' + ph] = Math.round(a);
  medidas.angulos = resumen;
  return { fallos, medidas };
}

(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pag = await nav.newPage({ viewport: { width: 400, height: 400 } });
  pag.on('pageerror', (x) => console.log('ERROR', x.message));
  await pag.goto(URL + '/3d/preview/index.html');
  await pag.waitForFunction(() => window.preparar);
  const reg = await pag.evaluate(() => window.__m.registro3d());
  let lista = reg.lista;
  if (process.env.SOLO) { const s = process.env.SOLO.split(','); lista = lista.filter((e) => s.includes(e.clip)); }
  if (process.env.GRUPO) lista = lista.filter((e) => e.grupo === process.env.GRUPO);
  if (process.env.PARTE) { const [i, n] = process.env.PARTE.split('/').map(Number); lista = lista.filter((e, j) => j % n === i); } // PARTE=0/4: para correr en paralelo
  const vistos = new Set(); lista = lista.filter((e) => (vistos.has(e.clip) ? false : vistos.add(e.clip)));
  const res = [];
  for (const e of lista) {
    const carga = cargaDemo(e);
    if (carga.tipo === 'barra') carga.barra = e.e === 'B' ? 20 : 0;
    await pag.goto(URL + '/3d/preview/index.html', { timeout: 240000 });
    await pag.waitForFunction(() => window.preparar, null, { timeout: 240000 });
    await pag.evaluate((op) => { window.__carga = op.carga; window.__fases = op.fases; return window.preparar(op); }, { cfg: { clip: e.clip, focos: [] }, carga, avatar: process.env.AVATAR || '../../assets/3d/avatar_prueba.glb', vistas: [0], ancho: 200, alto: 200, fases: process.env.FASES ? process.env.FASES.split(',').map(Number) : null });
    if (process.env.DQS != null) await pag.evaluate((k) => { const a = window.motor._dbg.avatar; if (a && a.mat.userData.dqs) a.mat.userData.dqs.uDQS.value = k; }, +process.env.DQS);
    // v261: sin dibujar (aquí solo se miden poses y mallas): con el gimnasio entero, pintar los ~400 cuadros por ejercicio era casi todo el tiempo. PINTAR=1 lo deja como antes
    if (!process.env.PINTAR) await pag.evaluate(() => { const d = window.motor._dbg; d.composer.render = () => d.escena.updateMatrixWorld(); });
    // el equipo termina de colocar los discos (animación de carga)
    await pag.evaluate(() => { for (let i = 0; i < 30; i++) window.motor.avanzar(0.05); });
    const r = await pag.evaluate(revisarEnPagina);
    res.push(Object.assign({ num: e.num, clip: e.clip, n: e.n, grupo: e.grupo, ok: r.fallos.length === 0 }, r));
    console.log((r.fallos.length ? '✗ ' : '✓ ') + e.clip, r.fallos.map((f) => f.tipo + ': ' + f.que + (f.p != null ? ' (p=' + f.p + ')' : '') + (f.puntos ? ' ×' + f.puntos : '') + (f.angulo != null ? ' ' + f.angulo + '° esp ' + f.esperado : '') + (f.dist ? ' ' + f.dist + ' m' : '') + (f.t != null ? ' t=' + f.t : '') + (f.detalle ? ' [' + f.detalle + ']' : '')).join(' | '));
  }
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log(res.filter((r) => r.ok).length + '/' + res.length + ' sin fallos');
  await nav.close();
})().catch((x) => { console.error(x); process.exit(1); });
