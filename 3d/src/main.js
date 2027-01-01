// LODE · escena 3D de cada ejercicio (chunk aparte: se carga con import() solo al abrir un ejercicio en vivo).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { crearCuerpo, posar, agarrar, MID, liberarGeometrias, baseQ, baseQX } from './cuerpo.js';
import { cargarAvatar } from './rig.js';
import { crearApoyo } from './apoyo.js';
import { crearDefs } from './biblioteca.js';
import CFG_AVATAR from '../avatar/avatar.config.json';
import { conDQS, dqsCPU, CLIPS_LBS } from './dqs.js';
import { conCorrectivos } from './correctivos.js';
import { materialPiel, materialShort, materialPielAvatar, medirMuslo, crearLinea, crearSombra, liberarSombra } from './materiales.js';
import { crearMateriales, liberarMateriales, Barra, Mancuerna, Kettlebell, DiscoSuelto, Pila, Cable, medidasDisco, liberarGeos, liberar, ESTUDIO } from './equipo.js';
import { CLIPS, fase, duracion } from './ejercicios.js';
import { crearPesos } from './pesos.js';
import { vestir, fundirFijo } from './diseno.js';
import { crearViaje } from './viaje.js';
// montajes que se forman o se deshacen a la vista (disolver): los materiales opacos se tramean según su opacidad, que normalmente es 1
THREE.ShaderChunk.clipping_planes_fragment += '\n#if defined(OPAQUE) && defined(STANDARD)\nif (opacity < .999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > opacity) discard;\n#endif\n';
import { crearGimnasio } from './gimnasio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ROJO = new THREE.Color(0xff3d1c);

export { registro3d } from './registro.js';

export function soportado() {
  try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; }
}

export function crearMotor(cont, op = {}) {
  ESTUDIO.on = !!op.estudio; // v210: animación de discos del estudio (solo el creador mientras está en pruebas)
  /* ---------- lienzo único y renderer ---------- */
  const canvas = document.createElement('canvas');
  canvas.className = 'e3d-lienzo';
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: true, powerPreference: 'high-performance' });
  } catch (e) { return null; }
  renderer.setClearColor(0x121316, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false; // el composer hace varias pasadas: el medidor suma todo el cuadro
  cont.prepend(canvas);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (op.alPerder && vivo) setTimeout(op.alPerder, 0); }); // al destruirlo se suelta el contexto a propósito: no es una pérdida

  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gamaBaja = !!(navigator.deviceMemory && navigator.deviceMemory <= 4);
  const dprMax = Math.min(window.devicePixelRatio || 1, 2, gamaBaja ? 1.5 : 2);
  let escalaRes = 1, W = 1, H = 1;

  /* ---------- estudio ---------- */
  const escena = new THREE.Scene();
  const FONDO = 0x121316;
  escena.background = new THREE.Color(FONDO);
  escena.fog = new THREE.Fog(FONDO, 5.5, 12);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  escena.environment = env;
  escena.environmentIntensity = 0.16; // v248: menos luz plana → se lee el relieve
  const luces = () => {
    const g = new THREE.Group();
    // v248 (DESPUÉS): principal cálida arriba-lateral (marca relieve), relleno frío suave del otro lado y contraluces
    // neutros que recortan la silueta sin teñir de azul la espalda
    const key = new THREE.DirectionalLight(0xfff1e4, 2.25); key.position.set(3.2, 4.2, 1.3); g.add(key);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 0.38); fill.position.set(-2.6, 1.6, 2.4); g.add(fill);
    const rim = new THREE.DirectionalLight(0xd6e0ff, 1.55); rim.position.set(-2.6, 3.4, -2.6); g.add(rim);
    const rim2 = new THREE.DirectionalLight(0xdde6ff, 0.6); rim2.position.set(2.8, 2.2, -2.0); g.add(rim2);
    g.add(new THREE.HemisphereLight(0xb8c4d6, 0x0c0d0f, 0.2));
    return g;
  };
  escena.add(luces());
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.044, 0.047, 0.066) })); // v252: gris azulado parejo, como la referencia
  suelo.rotation.x = -Math.PI / 2;
  escena.add(suelo);
  // v252 (referencia): plataforma clara de gimnasio con el borde a la vista, y una sombra de contacto suave bajo el
  // cuerpo (textura de degradado: casi gratis en iPhone, sin mapas de sombra)
  const degradado = (stops) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const geoTapete = new THREE.PlaneGeometry(2.5, 3.1), matTapete = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.059, 0.066, 0.096) });
  const crearTapete = () => { const t = new THREE.Mesh(geoTapete, matTapete); t.rotation.x = -Math.PI / 2; t.position.set(0, 0.002, 0.2); t.renderOrder = -2; escena.add(t); return t; }; // uno por máquina
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: degradado([[0, 'rgba(0,0,0,.5)'], [0.5, 'rgba(0,0,0,.2)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, fog: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.004; sombra.renderOrder = -1;
  escena.add(sombra);
  const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _pc = new THREE.Vector3();
  sombra.onBeforeRender = () => {
    const H = cuerpo && cuerpo.H; if (!H || !H.Hips) return;
    H.Hips.getWorldPosition(_pc);
    if (H.LeftFoot && H.RightFoot) {
      H.LeftFoot.getWorldPosition(_pa); H.RightFoot.getWorldPosition(_pb);
      const ab = Math.hypot(_pa.x - _pb.x, _pa.z - _pb.z);
      sombra.position.x = (_pa.x + _pb.x + _pc.x) / 3; sombra.position.z = (_pa.z + _pb.z + _pc.z) / 3;
      sombra.scale.set(0.55 + ab, 1, 0.6 + 0.5 * Math.abs(_pa.z - _pb.z) + 0.3 * Math.abs(_pc.z - (_pa.z + _pb.z) / 2));
    } else { sombra.position.x = _pc.x; sombra.position.z = _pc.z; sombra.scale.set(0.8, 1, 0.7); }
    // se aclara si la cadera sube mucho (saltos) y se marca más pegada al suelo
    sombra.material.opacity = Math.min(1, Math.max(0.35, 1.4 - _pc.y * 0.5));
  };

  const camara = new THREE.PerspectiveCamera(34, 1, 0.05, 40);

  /* ---------- postprocesado: bloom por umbral (solo brilla lo emisivo) + viñeta + ACES, en una sola pasada ---------- */
  // v197: el tipo de búfer y el antialiasing se deciden UNA vez según el dispositivo y nunca se cambian en marcha
  // (recrear búferes con la animación corriendo hacía parpadear la escena en algunos iPhone).
  const esIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const ext = renderer.extensions;
  const flotante = ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float');
  const composer = new EffectComposer(renderer, { frameBufferType: flotante ? THREE.HalfFloatType : THREE.UnsignedByteType, multisampling: esIOS || gamaBaja ? 0 : 4 });
  composer.addPass(new RenderPass(escena, camara));
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.25, luminanceSmoothing: 0.3, intensity: 1.5, radius: 0.72, levels: 6 });
  const vineta = () => new VignetteEffect({ offset: 0.32, darkness: 0.62 });
  const tono = () => new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const pasoBloom = new EffectPass(camara, bloom, vineta(), tono());
  const pasoSin = new EffectPass(camara, vineta(), tono());
  pasoSin.enabled = false;
  composer.addPass(pasoBloom);
  composer.addPass(pasoSin);

  /* ---------- avatar ---------- */
  const matPiel = materialPiel(), matShort = materialShort();
  // maniquí procedural (versión publicada) o avatar real con rig de Mixamo (op.avatar = url del GLB; ver rig.js)
  const maniqui = crearCuerpo(matPiel, matShort);
  maniqui.posar = (P) => posar(maniqui, P);
  maniqui.agarrar = (l, g, d, e, po) => agarrar(maniqui, l, g, d, e, po);
  maniqui.real = false;
  let cuerpo = maniqui;
  // v239: con avatar real, el maniquí antiguo NUNCA se ve: mientras baja el avatar no se monta nada (queda «pedido»)
  if (!op.avatar) escena.add(cuerpo.raiz);
  let mixer = new THREE.AnimationMixer(cuerpo.raiz);
  let uPiel = matPiel.userData.u;
  let defs = op.avatar ? {} : CLIPS, avatarReal = null;
  if (op.avatar) {
    cargarAvatar(op.avatar, CFG_AVATAR).then(({ raiz, mallas, ropa, rig, corr }) => {
      if (!vivo) return;
      const mat = materialPielAvatar(mallas[0].material.normalMap, Object.assign({ altura: rig.M.altura }, CFG_AVATAR.piel, (rig.extra && rig.extra.piel) || {}), mallas[0].material.emissiveMap, mallas[0].geometry);
      // v248: skinning con cuaterniones duales (conserva el volumen de hombros, cadera y glúteos); la CPU deforma igual
      const kDQS = CFG_AVATAR.dqs != null ? CFG_AVATAR.dqs : 0.75; // 0,75: conserva el volumen sin que el hombro redondo empuje la barra de la espalda
      conDQS(mat, kDQS); if (corr) conCorrectivos(mat, corr);
      medirMuslo(mat, mallas[0], rig);
      mallas.forEach((o) => { o.material.dispose(); o.material = mat; dqsCPU(o, mat.userData.dqs); });
      // v248: tela (short, top): mismo mapa de músculos (las UV son las de la piel de debajo) y los mismos uniformes
      if (ropa.length) {
        const cfgR = Object.assign({ altura: rig.M.altura }, CFG_AVATAR.piel, (rig.extra && rig.extra.piel) || {}, { ropa: true, normal: 0.12 }, (rig.extra && rig.extra.tela) || {});
        const matR = materialPielAvatar(ropa[0].material.normalMap, cfgR, null, ropa[0].geometry);
        for (const k of ['uInt', 'uCol', 'uPulso', 'uEsc', 'uMuslo', 'uMuslo2', 'uHayCuad']) matR.userData.u[k] = mat.userData.u[k];
        conDQS(matR, kDQS); if (corr) conCorrectivos(matR, corr);
        matR.userData.dqs.uDQS = mat.userData.dqs.uDQS; ropa.forEach((o) => { o.material.dispose(); o.material = matR; dqsCPU(o, mat.userData.dqs); });
      }
      avatarReal = { raiz, mallas, mat, kDQS, corr, empuje: crearApoyo(mallas[0]) };
      const previo = (act && act.cfg) || pedido;
      if (act) desmontar();
      mixer.stopAllAction(); mixer.uncacheRoot(cuerpo.raiz);
      escena.remove(maniqui.raiz);
      cuerpo = { raiz, H: rig.H, huesos: rig.huesos, posar: rig.posar, agarrar: rig.agarrar, real: true, M: rig.M, rig };
      escena.add(raiz);
      mixer = new THREE.AnimationMixer(raiz);
      uPiel = mat.userData.u;
      defs = crearDefs(rig);
      clips.clear();
      if (previo) ejercicio(previo);
      if (op.alAvatar) op.alAvatar(true);
    }).catch((e) => { console.warn('avatar 3D', e); if (op.alAvatar) op.alAvatar(false); });
  }
  const mats = crearMateriales();

  // líneas neón: L/R siguen los brazos; PL/PR las piernas (ejercicios de pierna)
  const lineas = { L: crearLinea(), R: crearLinea(), PL: crearLinea(), PR: crearLinea() };
  escena.add(lineas.L, lineas.R, lineas.PL, lineas.PR);
  const sombrasPies = [crearSombra(0.09, 0.15, 0.6), crearSombra(0.09, 0.15, 0.6)];
  sombrasPies.forEach((s) => escena.add(s));

  /* ---------- estado ---------- */
  let viaje = null, taller = null, gim = null; // v260: caminata entre máquinas en curso, su calculadora y el gimnasio de fondo
  let act = null, pedido = null; // pedido: último ejercicio pedido (aunque el maniquí no lo tenga: se monta al llegar el avatar)           // ejercicio actual { cfg, def, T, accion, props, eq, sombras }
  let carga = null;         // última carga recibida
  let estilo = { discos: 'negro', etiqueta: true };
  const clips = new Map();
  let t0 = performance.now(), raf = 0, visible = true, pausado = false, vivo = true;
  let pulso = 0;

  /* ---------- clips: la pose de cada fase se hornea en un AnimationClip ---------- */
  // v266: se puede hornear a pedazos (en la caminata, unas poses por cuadro) para no congelar la pantalla al cambiar de ejercicio
  function horno(nombre, def, T) {
    const clave = (cuerpo.real ? 'R:' : 'M:') + nombre + '|' + [T.con, T.arriba, T.exc, T.abajo, T.ciclo || 1].join(',');
    if (clips.has(clave)) return clips.get(clave);
    const dur = duracion(T), M = Math.max(90 * (T.ciclo || 1), Math.ceil(dur * 40)); // ronda 4b: ≥ 40 poses/s (con 90 por repetición, en clips lentos la interpolación entre poses movía el tobillo de una pierna casi recta)
    const times = new Float32Array(M + 1);
    const qs = cuerpo.huesos.map(() => new Float32Array((M + 1) * 4));
    const hp = new Float32Array((M + 1) * 3);
    let i = 0;
    const h = { clip: null, get faltan() { return M + 1 - i; }, paso(n) {
      const giros = Object.values((cuerpo.rig && cuerpo.rig.giros) || {}), ang = giros.map((g) => g.ang); // el giro de los brazos sigue al de lo que se ve, no al de estas poses
      for (; i <= M && n > 0; i++, n--) {
        const t = (dur * i) / M;
        cuerpo.posar(def.pose(fase(t, T).p));
        times[i] = t;
        cuerpo.huesos.forEach((b, j) => {
          const a = qs[j], q = b.quaternion;
          let s = 1;
          if (i > 0 && a[(i - 1) * 4] * q.x + a[(i - 1) * 4 + 1] * q.y + a[(i - 1) * 4 + 2] * q.z + a[(i - 1) * 4 + 3] * q.w < 0) s = -1;
          a[i * 4] = q.x * s; a[i * 4 + 1] = q.y * s; a[i * 4 + 2] = q.z * s; a[i * 4 + 3] = q.w * s;
        });
        const hip = cuerpo.H.Hips.position;
        hp[i * 3] = hip.x; hp[i * 3 + 1] = hip.y; hp[i * 3 + 2] = hip.z;
      }
      giros.forEach((g, k) => { g.ang = ang[k]; });
      if (i <= M || h.clip) return;
      const tracks = cuerpo.huesos.map((b, j) => new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times, qs[j]));
      tracks.push(new THREE.VectorKeyframeTrack(cuerpo.H.Hips.name + '.position', times, hp));
      h.clip = new THREE.AnimationClip(clave, dur, tracks);
    } };
    clips.set(clave, h);
    return h;
  }
  function hornear(nombre, def, T) { const h = horno(nombre, def, T); if (!h.clip) h.paso(Infinity); return h.clip; }
  // la acción del ejercicio en curso; si se estaba horneando por el camino, se termina aquí
  function accionDe(a) { if (!a.accion) { cuerpo.raiz.position.z = 0; a.accion = mixer.clipAction(hornear(a.cfg.clip, a.def, a.T)); } return a.accion; }

  /* ---------- equipo ---------- */
  function crearEquipo(def) {
    if (def.nuevo) return crearEquipoNuevo(def);
    const eq = { tipo: def.equipo };
    if (def.equipo === 'barra') { eq.obj = new Barra(mats); escena.add(eq.obj.grupo); }
    else if (def.equipo === 'mancuerna' && cuerpo.real) { eq.obj = new Mancuerna(mats); eq.mundo = true; escena.add(eq.obj.grupo); }
    else if (def.equipo === 'mancuerna') {
      eq.obj = new Mancuerna(mats);
      const mano = cuerpo.H[(def.mano === 'L' ? 'Left' : 'Right') + 'Hand'];
      eq.obj.grupo.position.set(0, 0.075, 0);
      mano.add(eq.obj.grupo);
    } else if (def.equipo === 'pila') {
      eq.obj = new Pila(mats, def.pila);
      eq.cable = new Cable(mats, 3);
      eq.barra = barraJalon();
      escena.add(eq.obj.grupo, eq.cable.grupo, eq.barra);
    }
    return eq;
  }
  // v207: equipo de la librería (avatar real): todo se coloca cada cuadro desde la definición del ejercicio
  function crearEquipoNuevo(def) {
    const e = def.eq, eq = { tipo: e.tipo === 'mancuernas' ? 'mancuerna' : e.tipo, nuevo: true, partes: [], cables: [] };
    if (e.tipo === 'barra') { eq.obj = new Barra(mats, { cuernos: e.cuernos, ez: e.ez, smith: def._smith }); escena.add(eq.obj.grupo); }
    else if (e.tipo === 'disco') { eq.obj = new DiscoSuelto(mats); escena.add(eq.obj.grupo); }
    else if (e.tipo === 'mancuernas') {
      eq.manc = (e.manos || ['L', 'R']).map((k) => { const o = e.kettlebell ? new Kettlebell(mats) : new Mancuerna(mats); escena.add(o.grupo); if (o.nivelar) [0, 0.5].some((p) => { const g = def.agarres(p)[k]; return g && g.eje && o.nivelar(baseQX(g.dir, g.eje)); }); return { k, o }; });
      eq.obj = eq.manc[0].o;
    } else if (e.tipo === 'pila') {
      eq.obj = new Pila(mats, def.pila);
      escena.add(eq.obj.grupo);
      for (const ruta of def.cables(0)) { const c = new Cable(mats, ruta.length - 1); eq.cables.push(c); escena.add(c.grupo); }
    }
    if (def.partes) for (const pt of def.partes(mats)) { vestir(pt.obj, mats); eq.partes.push(pt); escena.add(pt.obj); }
    return eq;
  }
  const _qe = new THREE.Quaternion();
  function moverEquipoNuevo(def, eq, p, ag, dt, corr) {
    if (eq.tipo === 'barra' || eq.tipo === 'disco') {
      const b = def.barra(p);
      eq.obj.grupo.position.copy(b.pos);
      if (corr && eq.tipo === 'barra') eq.obj.grupo.position.add(corr);
      eq.obj.grupo.quaternion.setFromUnitVectors(V(1, 0, 0), b.eje.clone().normalize());
      eq.obj.actualizar(dt); eq.obj.grupo.updateMatrixWorld(true);
    } else if (eq.manc) {
      for (const { k, o } of eq.manc) { const a = ag[k]; o.grupo.position.copy(a.grip); o.grupo.quaternion.copy(baseQX(a.dir, a.eje)); o.actualizar(dt); }
    } else if (eq.tipo === 'pila') {
      eq.obj.actualizar(Math.max(0, def.subida(p)));
    }
    if (eq.partes.length) { const A = def.A(p); for (const pt of eq.partes) pt.upd(p, A, ag); }
    if (eq.tipo === 'pila') {
      const an = eq.partes.filter((x) => x.anilla); // el cable sale de la argolla del maneral, no del centro del puño
      def.cables(p).forEach((ruta, i) => { if (eq.cables[i]) eq.cables[i].poner(ruta.map((q, j) => (j === 0 && an[i] ? an[i].anilla() : q || eq.obj.arriba(V(0, 0, 0))))); });
    }
  }
  function barraJalon() {
    const g = new THREE.Group();
    const cil = (len, r, mat, x, y, rz = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), mat); m.rotation.z = Math.PI / 2 + rz; m.position.set(x, y, 0); g.add(m); return m; };
    cil(0.96, 0.014, mats.acero, 0, 0);
    for (const s of [1, -1]) {
      cil(0.2, 0.014, mats.acero, s * 0.56, -0.025, s * 0.25);
      cil(0.13, 0.019, mats.tapiz, s * 0.42, 0);
    }
    const ojo = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 8, 16), mats.acero); ojo.position.y = 0.03; g.add(ojo);
    return g;
  }
  function quitarEquipo(eq) {
    if (!eq) return;
    if (eq.nuevo) {
      for (const { o } of eq.manc || []) { o.grupo.removeFromParent(); liberar(o.grupo); o.dispose(); }
      if (eq.obj && !eq.manc) { eq.obj.grupo.removeFromParent(); liberar(eq.obj.grupo); if (eq.obj.dispose) eq.obj.dispose(); }
      for (const c of eq.cables) { c.grupo.removeFromParent(); liberar(c.grupo); }
      for (const pt of eq.partes) { pt.obj.removeFromParent(); liberar(pt.obj); }
      return;
    }
    for (const k of ['obj', 'cable']) if (eq[k]) { eq[k].grupo.removeFromParent(); liberar(eq[k].grupo); if (eq[k].dispose) eq[k].dispose(); }
    if (eq.barra) { eq.barra.removeFromParent(); liberar(eq.barra); }
  }

  function aplicarCarga() {
    if (!act || !carga) return;
    const eq = act.eq;
    const anim = !!eq.cargado;
    if (eq.tipo === 'barra' && carga.tipo === 'barra') {
      eq.obj.carga.estilo = estilo.discos;
      const l = carga.discos.filter((k) => k > 0); eq.obj.poner(l.map((k, i) => { const [d, g, color] = medidasDisco(k, carga.unidad); return { kg: k, u: carga.unidad || 'kg', d, g, color, esp: !!carga.extra && i === l.length - 1 }; }), anim); // carga.extra: el último es un disco a medida
    } else if (eq.tipo === 'disco' && carga.tipo === 'mancuerna') {
      eq.obj.poner(carga.kg, carga.peso, carga.unidad);
    } else if (eq.tipo === 'mancuerna' && carga.tipo === 'mancuerna') {
      for (const o of eq.manc ? eq.manc.map((m) => m.o) : [eq.obj]) { o.carga.estilo = 'negro'; o.poner(carga.kg, anim, (/[\d.,]+/.exec(carga.etiqueta || '') || [])[0], carga.extra || 0); }
    } else if (eq.tipo === 'pila' && carga.tipo === 'pila') {
      eq.obj.poner(carga.sel, carga.extra || 0, carga.paso || 0);
    }
    eq.cargado = true;
    // v255: «40 kg × lado • 100 kg total», con el punto grueso de las referencias; los textos largos van algo más pequeños
    etiqueta.textContent = (carga.etiqueta || '').replace(/ · /g, ' • ');
    etiqueta.classList.toggle('larga', etiqueta.textContent.length > 28);
  }

  /* ---------- DOM: selector de enfoque y etiqueta flotante ---------- */
  const tira = document.createElement('div'); tira.className = 'e3d-tira';
  const pista = document.createElement('div'); pista.className = 'e3d-pista';
  tira.append(pista);
  const etiqueta = document.createElement('div'); etiqueta.className = 'e3d-etiqueta';
  const medidor = document.createElement('div'); medidor.className = 'e3d-medidor'; medidor.hidden = localStorage.getItem('lode.fps3d') !== '1';
  medidor.title = 'Toca para copiar el reporte';
  medidor.style.cursor = 'pointer'; medidor.style.pointerEvents = 'auto';
  medidor.addEventListener('click', () => { // reporte para pegar en el chat: equipo, fps, cuadro p50/p95, triángulos, memoria
    const txt = reporte(), ok = () => { medidor.textContent = 'Reporte copiado ✓'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, () => window.prompt('Copia el reporte', txt));
    else window.prompt('Copia el reporte', txt);
  });
  cont.append(tira, etiqueta, medidor);
  let focos = [], iFoco = 0;
  const VERDE = '#39ff88';
  const NOMBRES_VISTA = { lado: 'Lado', frente: 'Frente', atras: 'Atrás', arriba: 'Arriba' };
  let vistas = [], iVista = 0;

  // Pestañas de vista: cada una con una foto real del ejercicio desde ese ángulo
  function pintarTira() {
    pista.textContent = '';
    vistas.forEach((v, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'e3d-mini';
      b.style.setProperty('--c', VERDE);
      b.setAttribute('aria-label', 'Ver de ' + v.t.toLowerCase());
      const im = document.createElement('img'); im.alt = ''; im.decoding = 'async';
      if (v.img) im.src = v.img;
      b.append(im);
      b.addEventListener('click', () => { if (i !== iVista) ponerVista(i); });
      pista.append(b);
    });
    tira.hidden = vistas.length === 0;
    marcarVista();
  }
  function centrarTira() { /* las 4 pestañas caben siempre: no hay que desplazar la tira */ }
  function marcarVista() {
    [...pista.children].forEach((b, k) => { b.classList.toggle('activo', k === iVista); b.setAttribute('aria-pressed', String(k === iVista)); });
    const v = vistas[iVista];
    if (!v) return;
  }
  function ponerVista(i) {
    iVista = i;
    irToma(i);
    marcarVista();
  }
  function ponerFoco(i, inicial) {
    iFoco = i;
    const f = focos[i];
    if (!f) return;
    // el músculo entra con su color y se funde al rojo-naranja
    const c = new THREE.Color(f.c);
    for (const m of f.m) { const id = MID[m]; if (id) uPiel.uCol.value[id].copy(c); }
    if (inicial) for (let id = 1; id < uPiel.uInt.value.length; id++) uPiel.uInt.value[id] = 0;
  }

  /* ---------- fotos de las pestañas: se pintan con el mismo renderer en un búfer aparte (cero lienzos extra) ---------- */
  const pendientes = [];
  let rtFoto = null;
  const camFoto = new THREE.PerspectiveCamera(34, 76 / 58, 0.05, 40);
  const LUT = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) { const v = (i / 255) * 1.35; const a = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); LUT[i] = Math.round(255 * Math.pow(Math.min(1, Math.max(0, a)), 1 / 2.2)); }
  function fotoVista(v) {
    const w = 76, h = 58, pr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(w * pr), ph = Math.round(h * pr);
    if (!rtFoto || rtFoto.width !== pw) { if (rtFoto) rtFoto.dispose(); rtFoto = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.UnsignedByteType, depthBuffer: true }); }
    const ve = v.auto ? encuadre(v, w / h, { az: v.az, el: v.el }) : v;
    const r = v.auto ? ve.dist * 0.92 : v.dist * Math.pow(0.98 / (w / h), 0.85) * (w / h < 0.98 ? 1 : 0.92);
    const a = THREE.MathUtils.degToRad(v.az), e = THREE.MathUtils.degToRad(v.el), o = ve.obj.isVector3 ? ve.obj.clone() : V(...ve.obj);
    camFoto.position.set(o.x + r * Math.cos(e) * Math.sin(a), o.y + r * Math.sin(e), o.z + r * Math.cos(e) * Math.cos(a));
    camFoto.lookAt(o);
    if (gim) gim.ambiente(escena.fog, r, luzSala);
    const previo = renderer.getRenderTarget();
    renderer.setRenderTarget(rtFoto);
    renderer.clear();
    renderer.render(escena, camFoto);
    const px = new Uint8Array(pw * ph * 4);
    renderer.readRenderTargetPixels(rtFoto, 0, 0, pw, ph, px);
    renderer.setRenderTarget(previo);
    const c2 = document.createElement('canvas');
    c2.width = pw; c2.height = ph;
    const x2 = c2.getContext('2d'), img = x2.createImageData(pw, ph);
    for (let y = 0; y < ph; y++) {
      const of = (ph - 1 - y) * pw * 4, d = y * pw * 4;
      for (let k = 0; k < pw * 4; k += 4) { img.data[d + k] = LUT[px[of + k]]; img.data[d + k + 1] = LUT[px[of + k + 1]]; img.data[d + k + 2] = LUT[px[of + k + 2]]; img.data[d + k + 3] = 255; }
    }
    x2.putImageData(img, 0, 0);
    let url = c2.toDataURL('image/webp', 0.9);
    if (!url.startsWith('data:image/webp')) url = c2.toDataURL('image/png');
    return url;
  }

  /* ---------- cámara cinematográfica ---------- */
  const cam = { az: 90, el: 10, dist: 3.5, obj: V(0, 1, 0) };
  let tomas = [], iToma = 0, desde = null, tToma = 0, tVitrina = 0;
  const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  // v254 · peso tocando el equipo (pesos.js): mientras está abierto, la cámara sigue su toma en lugar de la vista elegida
  const pesos = crearPesos({ escena, camara, mats, cam, act: () => act, cuerpo: () => cuerpo, tam: () => [W, H], libre: () => ({ fh: altoLibre() / H, asp: aspectoLibre() }) });
  let zoomT = 0; // segundos que quedan de acercamiento o vuelta: el encuadre se desliza en vez de saltar
  function irToma(i) {
    iToma = i;
    desde = { az: cam.az, el: cam.el, dist: cam.dist, obj: cam.obj.clone() };
    tToma = 0;
  }
  function actualizarCamara(dt, p) {
    if (!tomas.length) return;
    const tp = pesos.toma();
    let tm = tp || tomas[iToma];
    if (!tp && tm.auto) tm = encuadre(tm, aspectoLibre(), { az: tm.az, el: tm.el }, altoLibre() / H);
    tToma += dt;
    if (zoomT > 0) { zoomT -= dt; const q = zoomT > 0 ? 1 - Math.exp(-dt * 7) : 1; off[0] += (offT[0] - off[0]) * q; off[1] += (offT[1] - off[1]) * q; ponerOff(); }
    const TR = tp || zoomT > 0 ? 0.9 : reducido ? 0.01 : 1.1;
    const k = desde ? easeIO(Math.min(1, tToma / TR)) : 1;
    const az0 = desde ? desde.az : tm.az;
    let dAz = ((tm.az - az0 + 540) % 360) - 180;
    cam.az = az0 + dAz * k;
    if (!tp && !reducido && act && act.cfg && act.cfg.vitrina != null) { tVitrina += dt; cam.az += 24 * Math.sin(tVitrina * 0.32) * Math.min(1, tVitrina / 2); } // v289: vitrina: la cámara va y viene despacio alrededor del aparato
    cam.el = (desde ? desde.el : tm.el) + (tm.el - (desde ? desde.el : tm.el)) * k;
    cam.dist = (desde ? desde.dist : tm.dist) + (tm.dist - (desde ? desde.dist : tm.dist)) * k;
    const objT = tm.obj.isVector3 ? tm.obj : V(...tm.obj);
    cam.obj.lerpVectors(desde ? desde.obj : objT, objT, k);
    if (k >= 1) desde = null;
    const aspecto = Math.max(0.3, (W - reserva) / H);
    const ajuste = tp || tomas[iToma].auto ? 1 : Math.max(1, Math.pow(0.98 / aspecto, 0.85)) * (H / altoLibre());
    const dolly = reducido || tp ? 1 : 1 - 0.035 * p;
    ponerCamara(cam.dist * ajuste * dolly);
  }
  function ponerCamara(r, lejos = 0) {
    // v244: con el lienzo a pantalla completa la cámara se aleja para encuadrar en el hueco libre; la niebla la sigue
    // para que el avatar no se oscurezca (el piso sigue fundiéndose a lo lejos igual que antes)
    const ab = gim ? gk : 0; escena.fog.near = Math.max(5.5, r + 2.2) + ab * 1.5; escena.fog.far = Math.max(12, r + 8.7) + Math.max(lejos, ab * 13); // con la sala, la niebla se abre: el fondo se lee desde cualquier vista
    if (gim) gim.ambiente(escena.fog, r, luzSala);
    const a = THREE.MathUtils.degToRad(cam.az), e = THREE.MathUtils.degToRad(cam.el);
    camara.position.set(cam.obj.x + r * Math.cos(e) * Math.sin(a), cam.obj.y + r * Math.sin(e), cam.obj.z + r * Math.cos(e) * Math.cos(a));
    camara.lookAt(cam.obj);
  }

  /* ---------- calidad adaptativa: bloom → sombras → resolución ---------- */
  // v266: la app guarda el nivel que le va bien a este teléfono (op.nivel, op.alNivel): la próxima vez se empieza ahí y no a trompicones
  let nivel = op.calidadFija ? 0 : Math.max(0, Math.min(5, op.nivel != null ? op.nivel : gamaBaja ? 2 : 0)), esperaSubir = 20000, subio = 0;
  const ventana = []; let acum = 0, ultCambio = 0, fpsMedido = 60, msMedio = 16.7, msCPU = 0, base = 0, ventanas = 0;
  function aplicarNivel(n) {
    nivel = Math.max(0, Math.min(6, n));
    bloom.resolution.scale = nivel >= 1 ? 0.35 : 0.5;
    pasoBloom.enabled = nivel < 2; pasoSin.enabled = nivel >= 2;
    pasoBloom.renderToScreen = pasoBloom.enabled; pasoSin.renderToScreen = pasoSin.enabled;
    const sombras = nivel < 3;
    sombrasPies.forEach((s) => { s.visible = sombras; });
    if (act && act.sombras) act.sombras.forEach((s) => { s.visible = sombras; });
    escalaRes = nivel >= 6 ? 0.55 : nivel >= 5 ? 0.7 : nivel >= 4 ? 0.85 : 1;
    redimensionar();
  }
  const tiempos = new Float32Array(600); let iT = 0;
  function reporte() {
    const n = Math.min(iT, tiempos.length), arr = Array.from(tiempos.slice(0, n)).sort((a, b) => a - b);
    const q = (x) => (n ? arr[Math.min(n - 1, Math.floor(n * x))] : 0);
    const media = n ? arr.reduce((a, b) => a + b, 0) / n : 0;
    return ['LODE 3D · ' + new Date().toISOString().slice(0, 16) + ' · ' + (cuerpo.real ? 'avatar nuevo' : 'maniquí'),
      'equipo: ' + navigator.userAgent.replace(/^Mozilla\/5.0 /, '').slice(0, 120),
      'pantalla: ' + screen.width + '×' + screen.height + ' · dpr ' + (window.devicePixelRatio || 1) + ' · lienzo ' + W + '×' + H + ' · dpr usado ' + renderer.getPixelRatio().toFixed(2),
      'ejercicio: ' + (act ? act.cfg.clip : '-') + ' · nivel de calidad ' + nivel,
      'fps medio: ' + (media ? (1000 / media).toFixed(1) : '-') + ' · cuadro p50 ' + q(0.5).toFixed(1) + ' ms · p95 ' + q(0.95).toFixed(1) + ' ms (' + n + ' cuadros)',
      'CPU por cuadro: ' + msCPU.toFixed(1) + ' ms · triángulos ' + renderer.info.render.triangles + ' · llamadas ' + renderer.info.render.calls,
      'memoria: geometrías ' + renderer.info.memory.geometries + ' · texturas ' + renderer.info.memory.textures + (performance.memory ? ' · JS ' + (performance.memory.usedJSHeapSize / 1048576).toFixed(0) + ' MB' : '')].join('\n');
  }
  function medir(dt, ahora) {
    tiempos[iT++ % tiempos.length] = dt * 1000;
    acum += dt; ventana.push(dt);
    if (acum >= 2) {
      // los 3 peores cuadros no cuentan: un tirón suelto (cambiar de ejercicio) no es ir lento
      const n = ventana.length, l = ventana.sort((a, b) => a - b).slice(0, n > 12 ? n - 3 : n);
      msMedio = (l.reduce((a, b) => a + b, 0) / l.length) * 1000; fpsMedido = n / acum;
      acum = 0; ventana.length = 0;
      if (!medidor.hidden) medidor.textContent = fpsMedido.toFixed(0) + ' fps · ' + msMedio.toFixed(1) + ' ms (CPU ' + msCPU.toFixed(1) + ') · nivel ' + nivel + ' · ' + renderer.info.render.calls + ' llamadas · ' + (renderer.info.render.triangles / 1000).toFixed(0) + 'k tri';
      if (op.calidadFija) return;
      // el ritmo «normal» del teléfono (60, 90, 120 o 30 fps en ahorro de batería) es la mejor ventana vista; solo se baja
      // calidad si se va claramente por debajo de ese ritmo, y nunca en los primeros segundos (carga y compilación)
      ventanas++;
      if (ventanas <= 1) return;
      base = base ? Math.min(base, msMedio) : msMedio;
      const lento = msMedio > 40 || msMedio > Math.max(19.5, base * 1.35);
      if (lento && nivel < 6 && ahora - ultCambio > 2500) {
        if (subio && ahora - subio < 15000) esperaSubir = Math.min(600000, esperaSubir * 3); // acababa de subir y no puede: tarda más en volver a probar
        aplicarNivel(nivel + (msMedio > 55 && nivel < 5 ? 2 : 1)); ultCambio = ahora; subio = 0; if (op.alNivel) op.alNivel(nivel);
      } else if (!lento && msMedio < base * 1.1 && nivel > 0 && ahora - ultCambio > esperaSubir) { aplicarNivel(nivel - 1); ultCambio = subio = ahora; }
      else if (subio && ahora - subio > 15000) { subio = 0; if (op.alNivel) op.alNivel(nivel); } // aguantó: se queda
    }
  }

  /* ---------- espacio reservado a la izquierda (técnica): la escena se centra en el hueco que queda ---------- */
  let reserva = 0, elReserva = null;
  // v242: franjas de arriba y de abajo tapadas por la interfaz (barra, vistas, nombre / etiqueta del peso): el avatar se encuadra
  // entero en el rectángulo libre que queda en medio, aunque salga más chico
  let mArr = 0, mAb = 0, mDer = 0;
  const altoLibre = () => Math.max(60, H - mArr - mAb);
  const aspectoLibre = () => Math.max(0.3, (W - reserva - mDer) / altoLibre());
  function medirReserva() {
    reserva = elReserva && !elReserva.hidden && elReserva.offsetWidth ? Math.min(W * 0.5, elReserva.offsetLeft + elReserva.offsetWidth) : 0;
    const dx = (reserva - mDer) / 2, dy = (mArr - mAb) / 2;
    offT = [dx, dy];
    if (zoomT <= 0) { off = [dx, dy]; ponerOff(); }
  }
  let off = [0, 0], offT = [0, 0];
  function ponerOff() { if (off[0] || off[1]) camara.setViewOffset(W, H, -off[0], -off[1], W, H); else camara.clearViewOffset(); }
  /* ---------- tamaño ---------- */
  function redimensionar() {
    W = Math.max(1, cont.clientWidth); H = Math.max(1, cont.clientHeight);
    renderer.setPixelRatio(dprMax * escalaRes);
    renderer.setSize(W, H, false);
    composer.setSize(W, H, false);
    camara.aspect = W / H;
    medirReserva();
    camara.updateProjectionMatrix();
    centrarTira();
  }
  const ro = new ResizeObserver(redimensionar);
  ro.observe(cont);
  const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; seguir(); });
  io.observe(cont);
  const alVisib = () => seguir();
  document.addEventListener('visibilitychange', alVisib);

  /* ---------- bucle ---------- */
  const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0), centro = V(0, 0, 0), vista = V(0, 0, 0);
  function puntoLinea(hueso, fuera, out) {
    cuerpo.H[hueso].getWorldPosition(out);
    vista.subVectors(camara.position, out).normalize();
    tmp2.subVectors(out, centro); tmp2.addScaledVector(vista, -tmp2.dot(vista));
    if (tmp2.lengthSq() > 1e-6) out.addScaledVector(tmp2.normalize(), fuera);
    return out;
  }
  function cuadro(ahora) {
    raf = 0;
    if (!vivo) return;
    const real = (ahora - t0) / 1000, dt = Math.min(0.05, real);
    t0 = ahora;
    const c0 = performance.now();
    if (act) paso(dt, ahora);
    renderer.info.reset();
    composer.render(dt);
    msCPU += (performance.now() - c0 - msCPU) * 0.05;
    if (act && act.cfg.vitrina != null) act.cuadrosV = (act.cuadrosV || 0) + 1; // v289: la vitrina está quieta: se cuentan cuadros, no tiempo
    if (pendientes.length && act && !viaje && (act.cfg.vitrina != null ? act.cuadrosV > 6 : act.accion.time > (act.T.con + act.T.arriba) * 0.5 + 0.3)) { // tras unos cuadros: pose y equipo ya colocados
      const v = pendientes.shift();
      try { v.img = fotoVista(v); const b = pista.children[vistas.indexOf(v)]; if (b) b.firstChild.src = v.img; } catch (e) { /* sin foto: el resto sigue */ }
    }
    medir(Math.min(0.25, real), ahora);
    if (op.alCuadro) op.alCuadro();
    seguir();
  }
  // radio del mango que agarra cada mano (mancuernas: según su peso; lo demás: el de la barra)
  function radioMano(eq, k, def) {
    if (eq.tipo === 'mancuerna' && eq.mundo && eq.obj.radio && k === (def.mano || 'R')) return eq.obj.radio;
    if (eq.manc) { const m = eq.manc.find((x) => x.k === k); if (m && m.o.radio) return m.o.radio; }
    return 0;
  }
  // desplazamiento de la barra por la piel, guardado por tramos de la fase (se mide la primera vez que pasa por cada tramo:
  // la pose de una fase es siempre la misma, así que tras la primera repetición no cuesta nada)
  const N_EMP = 160;
  function empujeBarra(act, p) {
    const def = act.def;
    if (!avatarReal || !cuerpo.real || !def.barra || !act.eq || act.eq.tipo !== 'barra') return null;
    if (def.barraFija && !def.barraEnCadera) return null; // apoyada en la espalda o en guías: ya va donde debe
    return porTramos(act.emp || (act.emp = new Map()), p, () => {
      const b = def.barra(p), r = (act.eq.obj && act.eq.obj.radio) || 0.0145;
      // apoyada en la cadera: baja en vertical hasta tocar la piel (como la deja la gravedad); en las manos: se aparta en
      // horizontal desde la pelvis hacia la barra
      let n;
      if (def.barraEnCadera) n = V(0, 1, 0);
      else { const h = cuerpo.H.Hips.getWorldPosition(V(0, 0, 0)); n = b.pos.clone().sub(h); n.y = 0; }
      return def.barraEnCadera ? avatarReal.empuje.valle(b.pos, b.eje, r, def.barraRueda == null ? 0.08 : typeof def.barraRueda === 'function' ? def.barraRueda(p) : def.barraRueda) : avatarReal.empuje(b.pos, b.eje, r, n, 'fuera');
    });
  }
  // valor por tramos de la fase: interpola entre los tramos ya medidos; si falta, lo mide ahora (con la pose actual)
  function porTramos(tab, p, calc) {
    const x = p * N_EMP, i0 = Math.floor(x), i1 = Math.min(N_EMP, i0 + 1);
    if (tab.has(i0) && tab.has(i1)) { const a = tab.get(i0), b = tab.get(i1); return a && b ? a.clone().lerp(b, x - i0) : (a || b) && (a || b).clone().multiplyScalar(a ? i1 - x : x - i0); }
    const k = Math.round(x);
    if (!tab.has(k)) tab.set(k, calc());
    const v = tab.get(k); return v ? v.clone() : null;
  }
  // mancuernas: los discos no se meten en los muslos ni en el tronco; la mancuerna (y la mano que la lleva) se separa lo justo
  function empujeMancuernas(act, p, ag, dt) {
    if (!avatarReal || !cuerpo.real || !act.eq || !act.eq.manc) return;
    const tabs = act.empM || (act.empM = {}), prev = act.empS || (act.empS = {});
    for (const { k, o } of act.eq.manc) {
      const a = ag[k];
      if (!a || !a.eje || !o.carga || !o.carga.lista) continue;
      const d = porTramos(tabs[k] || (tabs[k] = new Map()), p, () => {
        let R = 0, medio = 0;
        for (const x of o.carga.lista) if (!x.sale) { R = Math.max(R, (x.d || 0.2) / 2); medio = Math.max(medio, Math.abs(x.x) + (x.g || 0.03) / 2); }
        if (!R) return null;
        const eje = V(1, 0, 0).applyQuaternion(baseQX(a.dir, a.eje)), h = cuerpo.H.Hips.getWorldPosition(V(0, 0, 0)), n = a.grip.clone().sub(h); n.y = 0;
        return avatarReal.empuje(a.grip, eje, R - 0.006, n, 'lado', 0, medio, 0.08); // 6 mm de roce permitido, como la revisión
      }) || V(0, 0, 0);
      // v261: la mancuerna se aparta y vuelve poco a poco (al dejar atrás el muslo en la búlgara o la zancada saltaba 1,3 cm de golpe)
      const u = prev[k], dp = u ? Math.abs(p - u.p) : 1;
      if (dp < 0.08) { const f = d.clone().sub(u.d), l = f.length(), m = 0.32 * dp + 0.25 * (dt || 0); if (l > m) d.copy(u.d).addScaledVector(f, m / l); }
      prev[k] = { p, d: d.clone() };
      // la mancuerna y las manos que la sujetan (en la goblet las dos manos van bajo el disco de arriba: 'G')
      if (d.lengthSq() > 1e-10) for (const j of new Set([k, 'L', 'R'])) if (ag[j] && (j === k || ag[j].grip.distanceTo(a.grip) < 0.15)) ag[j] = Object.assign({}, ag[j], { grip: ag[j].grip.clone().add(d) });
    }
  }
  // manos y equipo de un montaje en la fase p, con el cuerpo ya posado
  function colocar(act, p, dt) {
    const def = act.def;
    cuerpo.raiz.updateMatrixWorld(true);
    // manos al agarre (IK en vivo) y equipo siguiendo la fase
    let ag = def.agarres(p);
    // la barra no atraviesa la cadera ni el tronco (medido en la piel del avatar ya posado); las manos que la agarran la siguen
    const dB = empujeBarra(act, p);
    if (dB) for (const k of ['L', 'R']) if (ag[k]) ag[k] = Object.assign({}, ag[k], { grip: ag[k].grip.clone().add(dB) });
    empujeMancuernas(act, p, ag, dt);
    for (const k of ['L', 'R']) if (ag[k]) cuerpo.agarrar(k === 'L' ? 'Left' : 'Right', ag[k].grip, ag[k].dir, ag[k].eje, ag[k].polo, ag[k].cierre, ag[k].radio || radioMano(act.eq, k, def), ag[k].estira, ag[k].fija);
    cuerpo.raiz.updateMatrixWorld(true);
    act.agMano = ag; // lo que de verdad se le pidió a cada mano (la caminata sale de aquí)
    ag = Object.assign({}, ag);
    // el equipo va donde de verdad quedó el puño: si el brazo no llega del todo (≤ 2 cm), la barra o el mango se acercan
    // a la mano en vez de quedar los dedos hundidos o flotando (la revisión sigue avisando si pasa de 2 cm)
    let corr = null;
    if (cuerpo.rig && cuerpo.rig.manos && !def.barraFija) { // barra apoyada en el cuerpo o en guías: manda la barra
      for (const k of ['L', 'R']) {
        const a = ag[k];
        if (!a || (a.cierre != null && a.cierre < 0.5)) continue;
        const pa = cuerpo.rig.puntoAgarre(k === 'L' ? 'Left' : 'Right'), d = pa.clone().sub(a.grip);
        const e = d.length();
        if (e < 1e-5 || e > 0.06) continue;
        d.multiplyScalar(e < 0.04 ? 1 : 1 - (e - 0.04) / 0.02); // hasta 4 cm del todo y luego se desvanece (sin saltos)
        ag[k] = Object.assign({}, a, { grip: a.grip.clone().add(d) });
        corr = corr ? corr.add(d).multiplyScalar(0.5) : d;
      }
    }
    const eq = act.eq;
    if (dB) corr = corr ? corr.add(dB) : dB;
    // dónde quedó de verdad cada agarre (la revisión mide la mano contra esto): con barra, el agarre de la spec movido con la barra
    const ag0 = def.agarres(p);
    act.agUsado = {};
    for (const k of ['L', 'R']) if (ag[k]) act.agUsado[k] = eq.tipo === 'barra' && eq.nuevo && def.barra ? Object.assign({}, ag[k], { grip: corr ? ag0[k].grip.clone().add(corr) : ag0[k].grip }) : ag[k];
    if (eq.nuevo) moverEquipoNuevo(def, eq, p, ag, dt, corr);
    else if (eq.tipo === 'barra') { eq.obj.grupo.position.copy(def.barra(p).pos); eq.obj.actualizar(dt); eq.obj.grupo.updateMatrixWorld(true); }
    else if (eq.tipo === 'mancuerna') {
      if (eq.mundo) { // avatar real: la mancuerna va en el centro del puño, con el mango a lo largo del agarre
        const a = ag[def.mano || 'R'];
        eq.obj.grupo.position.copy(a.grip);
        eq.obj.grupo.quaternion.copy(a.eje ? baseQX(a.dir, a.eje) : baseQ(a.dir, a.polo.clone().negate()));
      }
      eq.obj.actualizar(dt);
    }
    else if (eq.tipo === 'pila') {
      const b = def.barra(p).pos;
      eq.barra.position.copy(b);
      eq.obj.actualizar(def.barraY[0] - b.y);
      eq.cable.poner([b.clone().add(V(0, 0.035, 0)), def.poleas[0].clone().add(V(0, -0.05, 0)), def.poleas[1].clone().add(V(0, 0.05, 0)), eq.obj.arriba(tmp.clone())]);
    }
  }
  function paso(dt, ahora) {
    if (gim && gk < 1) { gk = Math.min(1, gk + dt / 0.7); gim.ver(gk); }
    if (viaje) return pasoViaje(dt, ahora);
    const { def, T, accion } = act;
    mixer.update(dt * pesos.ritmo(dt));
    const f = fase(accion.time, T);
    const p = f.p;
    // pulso del músculo: sube al contraer y baja al estirar
    pulso += (f.q - pulso) * Math.min(1, dt * 10);
    uPiel.uPulso.value = pulso;
    const foco = focos[iFoco];
    const activos = new Set(foco ? foco.m.map((m) => MID[m]) : []);
    if (activos.has(MID.romboides)) activos.add(MID.trap_med); // v261: el romboides está debajo del trapecio medio: en la piel se ve ese relieve
    for (let id = 1; id < uPiel.uInt.value.length; id++) {
      const obj = activos.has(id) ? 1 : 0;
      uPiel.uInt.value[id] += (obj - uPiel.uInt.value[id]) * Math.min(1, dt * 3.5);
      if (activos.has(id)) uPiel.uCol.value[id].lerp(ROJO, Math.min(1, dt * 0.9));
    }
    colocar(act, p, dt);
    if (act.cfg.vitrina != null) sombrasPies.forEach((x) => { x.visible = false; }); // v289: sin cuerpo, sin sombra de pies (la del aparato se queda)
    // líneas neón: suben en la concéntrica y se apagan al terminar la repetición
    const alfa = (f.etapa === 0 ? Math.min(1, f.k * 1.6) : f.etapa === 1 ? 1 : f.etapa === 2 ? Math.max(0, 1 - f.k * 1.4) : 0) * (pesos.activo ? Math.min(1, pesos.vel) : 1);
    cuerpo.H.Spine1.getWorldPosition(centro);
    for (const k of ['L', 'R', 'PL', 'PR']) {
      const ln = lineas[k];
      ln.visible = !cuerpo.real && def.lineas.includes(k) && alfa > 0.01; // v248: con el avatar real, sin líneas neón (referencias DESPUÉS)
      if (!ln.visible) continue;
      const lado = k.endsWith('L') ? 'Left' : 'Right';
      const u = ln.material.uniforms;
      if (k.length === 1) {
        puntoLinea(lado + 'Arm', 0.06, u.uA.value);
        puntoLinea(lado + 'ForeArm', 0.055, u.uB.value);
        puntoLinea(lado + 'Hand', 0.05, u.uC.value);
      } else {
        puntoLinea(lado + 'UpLeg', 0.09, u.uA.value);
        puntoLinea(lado + 'Leg', 0.07, u.uB.value);
        puntoLinea(lado + 'Foot', 0.06, u.uC.value);
      }
      u.uAlfa.value = alfa * (reducido ? 0.7 : 1);
      u.uTiempo.value = ahora / 1000;
    }
    // sombras de contacto bajo los pies
    (def.pies || []).forEach(([h], i) => {
      const s = sombrasPies[i];
      cuerpo.H[h].getWorldPosition(tmp);
      s.position.set(tmp.x, 0.016, tmp.z + 0.06);
      s.material.opacity = 0.6 * Math.max(0, 1 - (tmp.y - 0.08) * 4);
    });
    for (let i = (def.pies || []).length; i < sombrasPies.length; i++) sombrasPies[i].material.opacity = 0;
    actualizarCamara(dt, p);
    pesos.actualizar(dt);
    // etiqueta del peso: fija en la esquina inferior izquierda (CSS)
    const ver = estilo.etiqueta && etiqueta.textContent ? '1' : '0';
    if (etiqueta.style.opacity !== ver) etiqueta.style.opacity = ver;
  }
  /* ---------- v260: caminata hasta la otra máquina (posturas, ruta y paso: viaje.js; sala de fondo: gimnasio.js) ----------
     Mundo durante la caminata: la máquina nueva (act) está en el origen, como siempre; la anterior, D metros por detrás (z = −D). */
  const sua = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, sua5 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  const giro = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180;
  const agrupar = (a) => { // todo lo de un montaje bajo un mismo grupo, para poder correrlo entero
    if (a.grupo) return a.grupo;
    const g = a.grupo = new THREE.Group(), eq = a.eq; escena.add(g);
    g.add(...(a.tapete ? [a.tapete] : []), a.props, a.fijo, ...a.sombras, ...(eq.manc ? eq.manc.map((m) => m.o.grupo) : eq.obj ? [eq.obj.grupo] : []), ...(eq.cables || []).map((c) => c.grupo), ...(eq.partes || []).map((x) => x.obj));
    return g;
  };
  // fase en la que se suelta (y se toma) el equipo: de pie, con la barra en los ganchos, el peso abajo…
  function faseReposo(a) {
    const { def, T, eq } = a; if (T.ciclo || (eq.tipo === 'barra' && def.eq.cuernos)) return 0;
    const P0 = def.pose(0), P1 = def.pose(1), s = (P) => P.up.y + 2 * P.pelvis.y, dif = s(P1) - s(P0), y = (P) => (P.mano.L.grip.y + P.mano.R.grip.y) / 2;
    if (eq.tipo === 'pila') return dif > 0.4 && P1.pelvis.y > 0.8 && P1.pelvis.y - P0.pelvis.y > 0.15 ? 1 : 0;
    if (Math.min(P1.pie.L.tobillo.y, P1.pie.R.tobillo.y) > 0.15 && Math.min(P0.pie.L.tobillo.y, P0.pie.R.tobillo.y) < Math.min(P1.pie.L.tobillo.y, P1.pie.R.tobillo.y) - 0.05 || eq.obj && eq.obj.alto) return 0; // acaba en el aire o subido a un cajón, o es una kettlebell: se suelta abajo
    if (eq.tipo === 'corporal') return P0.pelvis.y > 0.95 && P0.pie.L.tobillo.y > 0.2 && y(P0) > 1.6 ? 0 : dif > 0.02 ? 1 : 0;
    let gancho = !!def._smith; a.props.traverse((x) => { if (x.userData.ganchos) gancho = true; });
    if (eq.tipo === 'barra' && y(P0) < 0.45) return 0;
    if (P1.pelvis.y > 0.74) return dif > 0.3 && y(P1) < 1.8 ? 1 : 0;
    return gancho ? 1 : 0;
  }
  function estacionDe(a, p) {
    a.pR = p; a.pose = a.def.pose(p); cuerpo.posar(a.pose); cuerpo.raiz.updateMatrixWorld(true); colocar(a, p, 0);
    a.agFin = {}; for (const k of ['L', 'R']) { const g = a.agMano[k]; if (g) a.agFin[k] = Object.assign({}, g, (g.cierre == null || g.cierre >= 0.5) && cuerpo.rig.manos ? { grip: cuerpo.rig.puntoAgarre(k === 'L' ? 'Left' : 'Right') } : {}); }
    a.radio = (k) => radioMano(a.eq, k, a.def);
    return taller.estacion(a);
  }
  /* Una caminata lleva de la estación A (la que se deja) a la B (la nueva, act). Si el usuario elige otra máquina con el avatar ya en
     camino, no se empieza de cero: frena, se da la vuelta y va hacia ella, que ocupa el otro lado del pasillo; todas las veces que haga
     falta. El mundo se corre para que la máquina de destino quede siempre en el origen (sala, cámara y cuerpo se corren igual). */
  const corridos = []; // estaciones que ya no hacen falta y se están deshaciendo a la vista
  function empezarViaje(previo) {
    if (!taller) taller = crearViaje(cuerpo.rig);
    if (!gim) prepararGimnasio();
    tira.style.visibility = 'hidden'; // las vistas en miniatura salen al llegar (sigue contando como margen)
    const v = viaje, x = v && v.plan ? v.t - v.tf : -1;
    const n = { actA: previo, A: null, B: null, plan: null, t: 0, tf: 0, tC: 0, p0: 0, x0: 0, verA: true, verB: false, e: null, mez: null, cam0: null, seg: null, dqs0: previo.dqs || 0, zA: 0, signo: salaZ >= 0 ? 1 : -1, nv: v ? v.nv + 1 : 0 };
    if (v && v.plan && x > v.plan.tw0) {
      const pl = v.plan, tw = x - pl.tw0, llega = x > pl.te0 + pl.ovB - 0.03, W = pl.W, lejos = Math.hypot(W.cu(tw)[0] - W.cu(0)[0], W.cu(tw)[1] - W.cu(0)[1]) > 0.75 || v.vueltas;
      n.e = v.e; n.dqs0 = avatarReal && avatarReal.mat.userData.dqs ? avatarReal.mat.userData.dqs.uDQS.value : 0; n.seg = v.seg; n.xAnt = v.xAnt;
      if (llega) { n.A = v.B; n.verA = true; n.x0 = Math.max(0, v.B.sal.dur - (x - pl.te0)); n.mez = { e: v.e, t: 0 }; retirar(v.actA, v.verA); } // ya se estaba acomodando: se levanta
      else {
        n.sigue = W.estado(tw); n.mez = { en: (t) => pl.en(x + t), dz: 0, t: 0 };
        if (lejos) { // media vuelta: la que era su destino queda a su espalda
          n.A = v.B; n.verA = v.verB; n.signo = -Math.sign(pl.D); n.vueltas = true;
          if (act.cfg.clip === v.actA.cfg.clip && v.verA) n.D = -pl.D; // vuelve justo a la que acababa de dejar
          retirar(v.actA, v.verA && n.D == null); if (n.D != null) n.yaB = true;
        } else { n.actA = v.actA; n.A = v.A; n.verA = v.verA; n.zA = -pl.D; n.signo = Math.sign(pl.D); retirar(previo, v.verB); } // apenas salía: sigue de largo hacia la nueva
      }
    } else if (v) { // aún no ha empezado a andar: solo cambia el destino
      n.actA = v.actA; n.A = v.A; n.dqs0 = v.dqs0; n.pR = v.pR; n.cam0 = v.cam0; n.seg = v.seg; n.tC = v.tC; n.e = v.e; n.mez = v.e ? { e: v.e, t: 0 } : null;
      if (v.plan) { n.zA = -v.plan.D; n.signo = Math.sign(v.plan.D); if (x >= 0) n.x0 = v.plan.x0 + x; else n.p0 = v.pV != null ? v.pV : v.p0; } else { n.p0 = v.p0; n.x0 = v.x0; n.zA = v.zA; n.signo = v.signo; n.sigue = v.sigue; n.vueltas = v.vueltas; n.D = null; if (v.sigue) n.mez = v.mez; }
      n.reA = true; retirar(previo, v.verB);
    } else n.p0 = fase(previo.tAcc, previo.T).p;
    viaje = n;
  }
  const enCuadro = (caja) => { camara.updateMatrixWorld(); _fru.setFromProjectionMatrix(_mv.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse)); return _fru.intersectsBox(caja); };
  const cajaDe = (e, z) => new THREE.Box3(V(-1.15, 0, e.mapa.lim.z0 - 0.1 + z), V(1.15, 2.3, e.mapa.lim.z1 + 0.1 + z));
  // una estación que sobra: se deshace si se está viendo; si no, se quita sin más
  function retirar(a, visto) {
    if (!a || corridos.some((c) => c.a === a)) return;
    if (visto && a.grupo && a.grupo.visible) { corridos.push({ a, k: 1 }); if (a === act) act = null; } else desmontar(a);
  }
  function moverCorridos(dt) { for (let i = corridos.length - 1; i >= 0; i--) { const c = corridos[i]; c.k -= dt / 0.45; if (c.k <= 0) { corridos.splice(i, 1); desmontar(c.a); } else disolver(c.a.grupo, c.k); } }
  function prepararViaje() {
    const v = viaje, a = v.actA; cuerpo.raiz.position.z = 0; cuerpo.raiz.updateMatrixWorld(true);
    v.B = estacionDe(act, faseReposo(act)); agrupar(act); act.grupo.visible = false;
    if (!v.A) { v.pR = a.T.ciclo ? v.p0 : a.def.salidas ? a.def.salidas.reduce((x, y) => (Math.abs(y - v.p0) < Math.abs(x - v.p0) ? y : x)) : faseReposo(a); v.A = estacionDe(a, v.pR); }
    const dp = v.sigue || v.x0 > 0 || v.pR == null ? 0 : Math.abs(v.p0 - v.pR); v.tf = dp > 0.01 ? Math.max(0.2 + 0.45 * dp, Math.min(1.5, brio(v.actA.def, v.p0, v.pR) * 0.36)) : 0; // los movimientos amplios (cargada, burpees) se deshacen con más calma
    const op = { tf: v.tf, x0: v.x0, sigue: v.sigue, D: v.D, zA: v.zA, signo: v.signo }; v.plan = taller.plan(v.A, v.B, op);
    if (v.plan.T + v.tf > 6.4) v.plan = taller.plan(v.A, v.B, Object.assign(op, { vm: 1.5 })); // camino largo: algo más de prisa
    const D = v.D = v.plan.D, dz = -D - v.zA; v.reB = false; agrupar(a).position.z = -D;
    // el mundo se corre «dz»: sala, cámara, lo que se está deshaciendo y la postura de la que se viene
    ponerSala(salaZ + dz); cam.obj.z += dz; if (v.seg) v.seg.z += dz; if (v.xAnt) v.xAnt[1] += dz; if (v.cam0) v.cam0.obj.z += dz;
    for (const c of corridos) c.a.grupo.position.z += dz;
    if (v.mez) { if (v.mez.en) v.mez.dz += dz; else v.mez.e = taller.trasladar(v.mez.e, dz); }
    if (!v.cam0) { const k = vistas.length && !reducido && !v.nv ? 1 - 0.035 * v.p0 : 1; v.cam0 = { az: cam.az, el: cam.el, r: cam.dist * k, obj: cam.obj.clone() }; }
    v.caja = cajaDe(v.B, 0); v.cajaA = cajaDe(v.A, -D);
    v.T = v.tf + v.plan.T;
  }
  const _fru = new THREE.Frustum(), _mv = new THREE.Matrix4();
  function pasoViaje(dt, ahora) {
    const v = viaje, raiz = cuerpo.raiz;
    if (!v.plan) prepararViaje(); else if (!act.accion && dt > 0) { const h = horno(act.cfg.clip, act.def, act.T); if (!h.clip) { raiz.position.z = 0; h.paso(Math.ceil(h.faltan / Math.max(1, (v.T - v.t - 0.6) / dt))); act.def.pose(act.pR); } } // (las poses recuerdan la última fase pedida: que siga siendo la de reposo) // la animación nueva se hornea por el camino
    v.t += dt; v.tC += dt; if (v.t >= v.T) { terminarViaje(true); return paso(0, ahora); }
    const pl = v.plan, D = pl.D, a = v.actA, t = v.t - v.tf;
    if (t < 0) { // termina la repetición hasta la postura de reposo
      const p = v.pV = v.p0 + (v.pR - v.p0) * sua(v.t / v.tf); raiz.position.z = 0; cuerpo.posar(a.def.pose(p)); raiz.updateMatrixWorld(true); colocar(a, p, dt); raiz.position.z = -D; raiz.updateMatrixWorld(true);
    } else {
      raiz.position.z = 0; let e = pl.en(t);
      if (v.mez) { // viene de otra caminata (que durante unas décimas «sigue» andando) o de una postura quieta
        const m = v.mez; m.t += dt; const k = m.t / (m.en ? 0.34 : 0.4); if (k >= 1) v.mez = null; else e = m.en ? taller.sobre(taller.trasladar(m.en(m.t), m.dz), e, sua(k)) : taller.mezcla(m.e, e, sua(k)); }
      v.e = e; taller.poner(e); raiz.updateMatrixWorld(true); pl.cosas();
      if (a.eq.obj && a.eq.tipo !== 'pila') for (const o of a.eq.manc ? a.eq.manc.map((m) => m.o) : [a.eq.obj]) o.actualizar(dt);
    }
    if (act.eq.obj) { if (act.eq.tipo === 'pila') act.eq.obj.actualizar(Math.max(0, act.def.subida(act.pR))); else for (const o of act.eq.manc ? act.eq.manc.map((m) => m.o) : [act.eq.obj]) o.actualizar(dt); }
    // el músculo se apaga durante el camino
    pulso += (0 - pulso) * Math.min(1, dt * 8); uPiel.uPulso.value = pulso; for (let id = 1; id < uPiel.uInt.value.length; id++) uPiel.uInt.value[id] *= Math.max(0, 1 - dt * 5);
    if (avatarReal) avatarReal.mat.userData.dqs.uDQS.value = v.dqs0 + ((act.dqs || 0) - v.dqs0) * sua((t - pl.dA * 0.6) / Math.max(0.4, pl.Tw * 0.7));
    for (const k in lineas) lineas[k].visible = false;
    ['LeftFoot', 'RightFoot'].forEach((h, i) => { cuerpo.H[h].getWorldPosition(tmp); const s = sombrasPies[i]; s.position.set(tmp.x, 0.016, tmp.z + 0.06); s.material.opacity = 0.6 * Math.max(0, 1 - (tmp.y - 0.08) * 4); });
    camaraViaje(dt); moverCorridos(dt);
    // la máquina nueva ya está en su sitio: si se ve, se forma en medio segundo; la que se deja se quita al salir de cuadro o al llegar
    if (!v.verB) { v.verB = true; v.kB = v.yaB || !enCuadro(v.caja) ? 1 : 0; }
    if (v.kB < 1) v.kB = Math.min(1, v.kB + dt / 0.5); if (v.kB !== v.kBa) { disolver(act.grupo, v.kB); v.kBa = v.kB; }
    if (v.verA && (v.sigue || t > pl.tw0 + 0.8) && !enCuadro(v.cajaA)) v.verA = false;
    if (v.verA) { const k = Math.min(1, (v.T - v.t) / 0.6); if (k < 1) disolver(a.grupo, k); }
    act.grupo.visible = v.kB > 0; a.grupo.visible = v.verA;
    const ver = estilo.etiqueta && etiqueta.textContent ? '1' : '0'; if (etiqueta.style.opacity !== ver) etiqueta.style.opacity = ver;
  }
  // cuánto se mueve lo que más se mueve (manos, pies, pelvis) entre dos puntos del recorrido, contado como si todo fuera al ritmo del tramo más rápido (m)
  function brio(def, p0, p1) {
    const n = 14, P = (p) => { const q = def.pose(p); return [q.mano.L.grip, q.mano.R.grip, q.pie.L.tobillo, q.pie.R.tobillo, q.pelvis].map((x) => x.clone()); }; let ant = P(p0), m = 0;
    for (let i = 1; i <= n; i++) { const x = P(p0 + (p1 - p0) * i / n); m = Math.max(m, ...x.map((q, j) => q.distanceTo(ant[j]) * n)); ant = x; }
    return m;
  }
  function camaraViaje(dt) {
    const v = viaje, M = cuerpo.rig.M, c0 = v.cam0, P = cuerpo.H.Hips.getWorldPosition(tmp), fh = altoLibre() / H, asp = aspectoLibre(), tv = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) * fh * 0.9;
    const an = v.xAnt != null && dt > 0 ? [(P.x - v.xAnt[0]) / dt, (P.z - v.xAnt[1]) / dt] : [0, 0]; v.xAnt = [P.x, P.z];
    const meta = V(P.x * 0.7 + an[0] * 0.12, M.altura * 0.53, P.z + an[1] * 0.12); if (!v.seg) v.seg = meta.clone(); else v.seg.lerp(meta, 1 - Math.exp(-dt * 5));
    const az1 = v.D > 0 ? (asp > 0.95 ? 82 : 60) : asp > 0.95 ? 98 : 120, r1 = Math.max(M.altura * 1.2 / 2 / tv, 0.82 / (tv * asp)) + 0.2;
    const tm = tomas[iToma], f = tm.auto ? encuadre(tm, asp, { az: tm.az, el: tm.el }, fh) : tm, objB = f.obj.isVector3 ? f.obj : V(...f.obj), rB = f.dist * (1 - 0.035 * act.pR), k = sua5(v.tC / 1.7), q = sua5((v.t - (v.T - 1.9)) / 1.9);
    // si cambia la vista elegida a mitad de camino, el destino se desliza
    if (!v.camB) v.camB = { az: f.az, el: f.el, r: rB, obj: objB.clone() }; else { const j = q > 0 ? 1 - Math.exp(-dt * 6) : 1; v.camB.az += giro(v.camB.az, f.az) * j; v.camB.el += (f.el - v.camB.el) * j; v.camB.r += (rB - v.camB.r) * j; v.camB.obj.lerp(objB, j); }
    const b = v.camB, mix = (x, y, z) => { const m = x + (y - x) * k; return m + (z - m) * q; }, azK = c0.az + giro(c0.az, az1) * k;
    cam.az = azK + giro(azK, b.az) * q; cam.el = mix(c0.el, 8, b.el); cam.dist = mix(c0.r, r1, b.r); cam.obj.copy(c0.obj).lerp(v.seg, k).lerp(b.obj, q);
    if (zoomT > 0) { zoomT -= dt; off[0] = offT[0]; off[1] = offT[1]; ponerOff(); }
    ponerCamara(cam.dist, 5 * k * (1 - q));
  }
  function terminarViaje(llego) {
    const v = viaje; if (!v) return; viaje = null; tira.style.visibility = '';
    cuerpo.raiz.position.z = 0; const pR = act.pR || 0;
    desmontar(v.actA); while (corridos.length) desmontar(corridos.pop().a); if (act.grupo) { act.grupo.visible = true; disolver(act.grupo, 1); }
    if (avatarReal && avatarReal.mat.userData.dqs) avatarReal.mat.userData.dqs.uDQS.value = act.dqs || 0;
    // el mezclador recuerda valores de antes del camino y no reescribe lo que cree igual: se vuelve a enlazar desde cero
    { const clip = accionDe(act).getClip(); mixer.stopAllAction(); mixer.uncacheRoot(cuerpo.raiz); act.accion = mixer.clipAction(clip); }
    act.accion.reset().setLoop(THREE.LoopRepeat, Infinity).play(); act.accion.time = act.T.ciclo ? 0 : pR ? act.T.con : act.T.con + act.T.arriba + act.T.exc; mixer.update(0);
    act.agFin = act.agMano = null; if (v.camB) { cam.dist /= reducido ? 1 : 1 - 0.035 * pR; } ponerFoco(0, true); // la cámara ya está en su sitio; si se cortó, se desliza hasta él
    if (llego) desde = null; else irToma(iToma);
  }
  let gk = 0, salaZ = -1.6, luzSala = 1; // gk: 0 → 1 al aparecer; salaZ: dónde está la sala respecto de la máquina en uso (que va en el origen)
  const ponerSala = (z) => { salaZ = z; if (gim) gim.grupo.position.z = z; };
  const prepararGimnasio = () => { if (gim || !vivo || op.gimnasio === false) return; gim = crearGimnasio(); escena.add(gim.grupo); ponerSala(salaZ); gim.ver(1); renderer.compile(gim.grupo, camara, escena); gim.ver(gk); };
  // un montaje que se forma o se deshace a la vista (k: 0 = no está, 1 = entero): tramado de puntos en el sombreador, sin transparencias
  function disolver(g, k) {
    if (k >= 1 || k <= 0) { if (g.userData.dis) { for (const m of g.userData.dis) { m.onBeforeRender = m.userData.obr || (() => {}); m.onAfterRender = () => {}; m.renderOrder = m.userData.ro; } g.userData.dis = null; } return; }
    g.userData.k = k; if (g.userData.dis) return; g.userData.dis = [];
    g.traverse((m) => { if (!m.isMesh) return; g.userData.dis.push(m); m.userData.ro = m.renderOrder; m.userData.obr = Object.prototype.hasOwnProperty.call(m, 'onBeforeRender') ? m.onBeforeRender : null; if (!m.renderOrder) m.renderOrder = 3; const o1 = m.userData.obr; let op0 = 1;
      m.onBeforeRender = (...x) => { if (o1) o1.apply(m, x); const t = x[4]; op0 = t.opacity; t.opacity = op0 * g.userData.k; }; m.onAfterRender = (...x) => { x[4].opacity = op0; }; });
  }
  function seguir() {
    const activo = vivo && visible && !pausado && !document.hidden;
    if (activo && !raf) { t0 = performance.now(); raf = requestAnimationFrame(cuadro); }
    else if (!activo && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function desmontar(a = act) {
    if (a === act) pesos.soltar();
    quitarEquipo(a.eq);
    a.props.removeFromParent(); liberar(a.props); a.fijo.removeFromParent(); liberar(a.fijo);
    if (a.tapete) a.tapete.removeFromParent();
    a.sombras.forEach((s) => { s.removeFromParent(); s.geometry.dispose(); s.material.dispose(); });
    if (a.grupo) a.grupo.removeFromParent();
    if (a === act) act = null;
  }
  /* ---------- encuadre automático (avatar real): la cámara se aleja lo justo para que quepan el cuerpo y el equipo ---------- */
  let puntos = [];
  const PUNTOS = ['Head', 'Hips', 'Spine2', 'LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'];
  function medirPuntos(def) {
    puntos = [];
    for (let i = 0; i <= 6; i++) {
      const p = i / 6;
      cuerpo.posar(def.pose(p));
      for (const k of PUNTOS) { const b = cuerpo.H[k]; if (b) puntos.push(b.getWorldPosition(V(0, 0, 0))); }
      const cab = cuerpo.H.Head.getWorldPosition(V(0, 0, 0)); puntos.push(cab.add(V(0, 0.2, 0).applyQuaternion(cuerpo.H.Head.getWorldQuaternion(new THREE.Quaternion()))));
      if (def.nuevo && def.encuadreFn) puntos.push(...def.encuadreFn(p));
      if (def.barra) { const b = def.barra(p).pos, w = def.equipo === 'barra' ? 0.8 : 0.45; puntos.push(b.clone().add(V(w, 0, 0)), b.clone().add(V(-w, 0, 0))); }
    }
    for (const x of def.encuadre || []) puntos.push(V(...x));
  }
  const _r = V(0, 0, 0), _u = V(0, 0, 0), _f = V(0, 0, 0);
  function encuadre(v, aspecto, out, fh) {
    fh = fh || 1; // fracción del alto del lienzo que queda libre
    const a = THREE.MathUtils.degToRad(v.az), e = THREE.MathUtils.degToRad(v.el);
    _f.set(-Math.cos(e) * Math.sin(a), -Math.sin(e), -Math.cos(e) * Math.cos(a));
    _r.crossVectors(_f, V(0, 1, 0)).normalize(); _u.crossVectors(_r, _f);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zf = 0;
    for (const p of puntos) { const x = p.dot(_r), y = p.dot(_u); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); zf += p.dot(_f); }
    zf /= puntos.length || 1;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    // con franjas medidas (fh < 1) el margen es pequeño: ya no hay nada encima del rectángulo libre
    const k = fh < 1 ? 0.9 : 0.8, tv = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) * fh * k, th = tv * aspecto * (fh < 1 ? 1 : 0.9 / 0.8);
    let d = 0;
    for (const p of puntos) { const dx = Math.abs(p.dot(_r) - cx), dy = Math.abs(p.dot(_u) - cy), dz = p.dot(_f) - zf; d = Math.max(d, dx / th - dz, dy / tv - dz); }
    out.obj = _r.clone().multiplyScalar(cx).addScaledVector(_u, cy + 0.03 * d).addScaledVector(_f, zf);
    out.dist = d * 1.04 / (v.zoom || 1);
    return out;
  }
  /* ---------- API ---------- */
  // v289 · vitrina: las tomas se encuadran sobre el aparato (no sobre el cuerpo, que no se ve), un poco más cerca y desde arriba
  function encuadrarVitrina(pp) {
    try {
      mixer.update(0); colocar(act, pp, 0); act.emp = null; act.empM = null; act.empS = null; // la pose quieta ya puesta; lo medido aquí no se guarda
      const caja = new THREE.Box3(), eq = act.eq, sum = (o) => { if (o) { o.updateMatrixWorld(true); caja.expandByObject(o); } };
      sum(eq.obj && eq.obj.grupo); (eq.manc || []).forEach((m) => sum(m.o.grupo)); (eq.partes || []).forEach((x) => sum(x.obj)); sum(act.props); sum(act.fijo);
      if (caja.isEmpty()) return;
      const c = caja.getCenter(V(0, 0, 0)), t = caja.getSize(V(0, 0, 0)), r = Math.max(1.5, Math.min(4.2, Math.max(t.x, t.y, t.z) * 1.35 + 0.6));
      c.y = Math.max(0.35, Math.min(1.3, c.y));
      const base = vistas.length ? vistas : [{ k: 'lado', t: 'Lado', az: 60, el: 14 }];
      vistas = base.map((v) => Object.assign({}, v, { auto: false, obj: c.clone(), dist: r, el: Math.max(12, Math.min(34, (v.el || 10) + 10)), az: v.k === 'lado' ? (v.az || 90) - 30 : v.az }));
      tomas = vistas; iToma = 0; iVista = 0; tToma = 0; desde = null;
      cam.az = vistas[0].az; cam.el = vistas[0].el; cam.dist = r; cam.obj.copy(c);
      pendientes.length = 0; pendientes.push(...vistas);
    } catch (e) { /* si algo falla se queda el encuadre de siempre */ }
  }
  function ejercicio(cfg) {
    pedido = cfg;
    const def = defs[cfg.clip];
    if (!def) return false;
    // en plena caminata el cuerpo está corrido hacia atrás: todo lo que se hornea y se mide aquí va en el origen
    if (cuerpo.raiz.position.z) { cuerpo.raiz.position.z = 0; cuerpo.raiz.updateMatrixWorld(true); }
    const T = Object.assign({}, def.tempo, cfg.tempo || {});
    if (reducido) for (const k in T) T[k] *= 1.5;
    // v289 · «vitrina» (cfg.vitrina = fase 0–1): los ejercicios que crea la persona no tienen animación propia. En vez de una al azar
    // se ve solo el aparato (barra, mancuernas, polea, máquina…) en su sala, quieto, con el peso real, y la cámara lo recorre despacio.
    const vit = cfg.vitrina != null;
    const mismo = act && act.cfg.clip === cfg.clip && (act.cfg.vitrina != null) === vit;
    // v260: si se está viendo la escena, el avatar camina hasta la otra máquina; si no (o con «reducir movimiento»), cambio directo
    const camina = !mismo && !vit && !(act && act.cfg.vitrina != null) && op.viaje && !reducido && act && cuerpo.real && act.def.nuevo && def.nuevo && (op.viaje === 'siempre' || (visible && !pausado && !document.hidden));
    if (!mismo && viaje && !camina) terminarViaje();
    if (!mismo) {
      let previo = null;
      if (camina) { pesos.soltar(); previo = act; previo.tAcc = act.accion ? act.accion.time : 0; act = null; } else {
        // otro montaje: fundido breve del lienzo y cambio limpio
        canvas.classList.add('cambio');
        setTimeout(() => canvas.classList.remove('cambio'), 60);
        if (act) desmontar();
      }
      mixer.stopAllAction();
      const accion = camina ? null : mixer.clipAction(hornear(cfg.clip, def, T)); // caminando, se hornea por el camino
      if (accion) { accion.reset().setLoop(THREE.LoopRepeat, Infinity).play(); accion.time = (T.con + T.arriba) * 0.5; } // arranca arriba: se ve el equipo cargado
      const props = vestir(def.props(mats), mats);
      escena.add(props);
      def._smith = null; props.traverse((x) => { if (x.userData.smith) def._smith = x.userData.smith; });
      const fijo = fundirFijo(props); escena.add(fijo); // v260: lo que no se mueve, en una malla por material
      const sombras = (def.sombrasFijas || []).map(([x, , z, rx, rz, o]) => { const s = crearSombra(rx, rz, o); s.position.set(x, 0.015, z); escena.add(s); return s; });
      act = { cfg, def, T, accion, props, fijo, eq: crearEquipo(def), sombras, tapete: crearTapete() };
      // DQS (volumen) en los ejercicios libres; skinning lineal donde el cuerpo se apoya en algo acolchado (asiento, banco,
      // almohadilla: material «tapiz») o en CLIPS_LBS: ahí la piel se comprime y con DQS el glúteo o el hombro se meten en él
      if (avatarReal && avatarReal.mat.userData.dqs) {
        const dqs0 = avatarReal.mat.userData.dqs.uDQS.value;
        let tapiz = false;
        const ver = (o) => o && o.traverse((x) => { if (x.isMesh && x.material === mats.tapiz) tapiz = true; });
        ver(props); for (const x of act.eq.partes || []) ver(x.obj);
        act.dqs = def.dqs != null ? def.dqs : tapiz || CLIPS_LBS.has(cfg.clip) ? 0 : avatarReal.kDQS;
        avatarReal.mat.userData.dqs.uDQS.value = previo ? dqs0 : act.dqs;
      }
      if (cuerpo.real) medirPuntos(def);
      vistas = ['lado', 'frente', 'atras', 'arriba'].filter((k) => def.vistas[k]).map((k) => ({ k, t: NOMBRES_VISTA[k], ...def.vistas[k], auto: cuerpo.real }));
      tomas = vistas;
      iToma = 0; iVista = 0; tToma = 0; desde = null;
      if (previo) empezarViaje(previo); else {
        const t = tomas[0].auto ? encuadre(tomas[0], aspectoLibre(), { az: tomas[0].az, el: tomas[0].el }, altoLibre() / H) : tomas[0];
        cam.az = t.az; cam.el = t.el; cam.dist = t.dist; cam.obj.copy(t.obj.isVector3 ? t.obj : V(...t.obj));
      }
      pendientes.length = 0; pendientes.push(...vistas);
    } else {
      const accion = mixer.clipAction(hornear(cfg.clip, def, T)); accionDe(act);
      if (accion !== act.accion) { accion.reset().setLoop(THREE.LoopRepeat, Infinity).play(); accion.crossFadeFrom(act.accion, 0.5, true); act.accion = accion; }
      act.cfg = cfg; act.T = T;
    }
    if (act && act.accion && vit) { // v289: el aparato se queda quieto en su posición de descanso
      const pp = Math.min(1, Math.max(0, cfg.vitrina));
      act.accion.time = T.ciclo ? Math.min(pp, 0.9999) * duracion(T) : (Math.acos(1 - 2 * pp) / Math.PI) * T.con; act.accion.paused = true;
    } else if (act && act.accion) act.accion.paused = false;
    cuerpo.raiz.visible = !vit; tVitrina = 0;
    if (vit && act && !viaje) encuadrarVitrina(Math.min(1, Math.max(0, cfg.vitrina)));
    focos = vit ? [] : (cfg.focos || []).map((f) => ({ ...f }));
    if (!viaje) ponerFoco(0, true); // brilla el músculo principal (con caminata, al llegar)
    pintarTira();
    aplicarNivel(nivel);
    aplicarCarga();
    seguir();
    if (cuerpo.real && !gim) setTimeout(prepararGimnasio, 60); // la sala se arma con el ejercicio ya en pantalla
    return true;
  }

  return {
    _dbg: { escena, camara, renderer, get cuerpo() { return cuerpo; }, get defs() { return defs; }, composer, get act() { return act; }, get piel() { return uPiel; }, get avatar() { return avatarReal; }, get cam() { return cam; }, get toma() { return [iToma, tToma, !!desde]; }, get viaje() { return viaje; }, get gim() { return gim; }, terminarViaje: () => terminarViaje(), salaZ: () => salaZ, corridos },
    ejercicio,
    carga(c) { carga = c; aplicarCarga(); if (viaje && viaje.B) viaje.B.pesar(); },
    estudio(b) { ESTUDIO.on = !!b; },
    estilo(e) { estilo = Object.assign(estilo, e); etiqueta.hidden = !estilo.etiqueta; aplicarCarga(); },
    pausar(b) { pausado = !!b; seguir(); },
    vista(i) { if (vistas[i]) ponerVista(i); },
    // v254 · peso en la animación: x, y en px dentro del lienzo
    peso: {
      tocar: (x, y) => (viaje ? null : pesos.tocar(x, y)),
      ancla: () => (viaje ? null : pesos.ancla()), // caminando no hay equipo que tocar
      placa: (x, y, arr) => pesos.placa(x, y, arr),
      paso: (v) => pesos.paso(v),
      enfocar(o) { if (viaje) terminarViaje(); if (!pesos.enfocar(o)) return false; irToma(iToma); zoomT = 1; return true; },
      soltar() { if (pesos.soltar() && tomas.length) { irToma(iToma); zoomT = 1; } }
    },
    reservar(el) { elReserva = el || null; medirReserva(); camara.updateProjectionMatrix(); },
    margenes(arriba, abajo, der) { mArr = Math.max(0, arriba || 0); mAb = Math.max(0, abajo || 0); mDer = Math.max(0, Math.min(W * 0.3, der || 0)); medirReserva(); camara.updateProjectionMatrix(); },
    estado() {
      if (!act) return null;
      const eq = act.eq, r = { avatar: cuerpo.real ? 'real' : 'maniqui', equipo: eq.tipo, clip: act.cfg.clip, foco: focos[iFoco] && focos[iFoco].t, vista: vistas[iVista] && vistas[iVista].k, fotos: vistas.filter((v) => v.img).length, etiqueta: (carga && carga.etiqueta) || '' };
      if (eq.tipo === 'barra') { const l = eq.obj.carga.lista.filter((v) => !v.sale); r.izq = l.filter((v) => v.lado === 1).sort((a, b) => a.i - b.i).map((v) => v.kg); r.der = l.filter((v) => v.lado === -1).sort((a, b) => a.i - b.i).map((v) => v.kg); }
      if (eq.tipo === 'mancuerna') r.discosMancuerna = eq.obj.carga.lista.filter((v) => !v.sale).length / 2;
      if (eq.tipo === 'pila') { r.pin = eq.obj.sel; r.extra = eq.obj.extra; }
      return r;
    },
    info() { return { fps: fpsMedido, ms: msMedio, msCPU, nivel, dpr: renderer.getPixelRatio(), llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures }; },
    nivel: aplicarNivel,
    medidor(b) { medidor.hidden = !b; },
    // vistas previas: avanza la animación a mano (sin requestAnimationFrame) para grabar cuadros exactos
    avanzar(dt) { if (act) paso(dt, performance.now()); renderer.info.reset(); composer.render(dt); },
    // vistas previas / revisión: fase exacta (0 estirado … 1 contraído, en la concéntrica) y toma de cámara libre
    fase(p) { if (!act) return; if (viaje) terminarViaje(); const T = act.T; const pp = Math.min(1, Math.max(0, p)); act.accion.time = T.ciclo ? Math.min(pp, 0.9999) * duracion(T) : (Math.acos(1 - 2 * pp) / Math.PI) * T.con; act.accion.paused = false; mixer.update(0); paso(0, performance.now()); renderer.info.reset(); composer.render(0); },
    toma(c) { tomas = [Object.assign({ auto: !c.dist }, c)]; iToma = 0; desde = null; },
    get avatar() { return cuerpo.real ? 'real' : 'maniqui'; },
    get caminando() { return !!viaje; },
    destruir() {
      vivo = false;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', alVisib);
      mixer.stopAllAction(); mixer.uncacheRoot(cuerpo.raiz);
      if (viaje) quitarEquipo(viaje.actA.eq);
      if (act) quitarEquipo(act.eq);
      if (gim) gim.liberar();
      if (avatarReal && !cuerpo.real) escena.add(avatarReal.raiz);
      if (cuerpo.real) escena.add(maniqui.raiz);
      escena.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => m.dispose()); });
      if (rtFoto) rtFoto.dispose();
      liberarMateriales(mats);
      liberarGeometrias(); liberarGeos(); liberarSombra();
      env.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove(); tira.remove(); etiqueta.remove(); medidor.remove();
    }
  };
}
