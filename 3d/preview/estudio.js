// Arnés de vista previa (no entra en la app): estudio oscuro, avatar real girando, músculos encendidos por turnos.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import { cargarAvatar } from '../src/avatar.js';
import { crearSombra } from '../src/materiales.js';

const W = 540, H = 720;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(location.hash.includes('hd') ? 2 : 1); renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const escena = new THREE.Scene();
const FONDO = 0x121316;
escena.background = new THREE.Color(FONDO);
escena.fog = new THREE.Fog(FONDO, 5.5, 12);
const pm = new THREE.PMREMGenerator(renderer);
escena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; escena.environmentIntensity = 0.32;
const key = new THREE.DirectionalLight(0xfff3e8, 1.65); key.position.set(1.4, 4.2, 2.6); escena.add(key);
const rim = new THREE.DirectionalLight(0xdce6ff, 1.5); rim.position.set(-1.6, 3.2, -3.2); escena.add(rim);
const rim2 = new THREE.DirectionalLight(0xf2f5ff, 0.7); rim2.position.set(2.4, 2.4, -2.2); escena.add(rim2);
escena.add(new THREE.HemisphereLight(0xd6d9de, 0x1a1b1e, 0.5));
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.96 }));
suelo.rotation.x = -Math.PI / 2; escena.add(suelo);
const sombra = crearSombra(0.42, 0.3, 0.7); escena.add(sombra);
const cam = new THREE.PerspectiveCamera(34, W / H, 0.05, 40);
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
composer.addPass(new RenderPass(escena, cam));
composer.addPass(new EffectPass(cam, new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.25, luminanceSmoothing: 0.3, intensity: 1.5, radius: 0.72, levels: 6 }),
  new VignetteEffect({ offset: 0.32, darkness: 0.62 }), new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })));

const IDS = ['', 'pecho_sup', 'pecho_med', 'pecho_inf', 'delt_ant', 'delt_lat', 'delt_post', 'trap_sup', 'trap_med', 'dorsal', 'romboides', 'biceps', 'triceps', 'antebrazo', 'abs_sup', 'abs_inf', 'oblicuos', 'gluteos', 'cuadriceps', 'isquios', 'aductores', 'pantorrillas'];
const FOCOS = [
  ['Pecho', ['pecho_sup', 'pecho_med', 'pecho_inf'], 0xff4a2e],
  ['Hombros', ['delt_ant', 'delt_lat', 'delt_post'], 0xffa31a],
  ['Espalda', ['dorsal', 'romboides', 'trap_med', 'trap_sup'], 0x2fa8ff],
  ['Brazos', ['biceps', 'triceps', 'antebrazo'], 0xb14dff],
  ['Abdomen', ['abs_sup', 'abs_inf', 'oblicuos'], 0xffd21a],
  ['Piernas', ['cuadriceps', 'isquios', 'aductores', 'gluteos', 'pantorrillas'], 0x34e07a]
];
const av = await cargarAvatar('./avatar_estudio.glb');
escena.add(av.raiz);
if (location.hash.includes('sinnormal')) av.mats.forEach((m) => { m.normalMap = null; m.needsUpdate = true; });
let tris = 0; av.mallas.forEach((m) => tris += m.geometry.index.count / 3);
const mixer = new THREE.AnimationMixer(av.raiz);
mixer.clipAction(av.clips.get('avatar inactivo')).play();
const etiqueta = document.getElementById('foco');
const DUR = 12, PASO = DUR / FOCOS.length;
const tmp = new THREE.Color();
window.__info = { tris, clips: [...av.clips.keys()] };
window.__cuadro = (t) => {
  mixer.setTime(t);
  const ang = (t / DUR) * Math.PI * 2;
  const r = 4.1, y = 1.05;
  cam.position.set(Math.sin(ang) * r, y + 0.25, Math.cos(ang) * r); cam.lookAt(0, 0.98, 0);
  const i = Math.floor(t / PASO) % FOCOS.length, f = (t % PASO) / PASO;
  const sig = FOCOS[(i + 1) % FOCOS.length];
  const entra = Math.min(1, f / 0.18), sale = f > 0.86 ? (f - 0.86) / 0.14 : 0;
  av.u.uInt.value.fill(0);
  FOCOS[i][1].forEach((id) => { av.u.uInt.value[IDS.indexOf(id)] = entra * (1 - sale); });
  sig[1].forEach((id) => { av.u.uInt.value[IDS.indexOf(id)] = Math.max(av.u.uInt.value[IDS.indexOf(id)], sale); });
  tmp.setHex(FOCOS[i][2]).lerp(new THREE.Color(sig[2]), sale);
  av.u.uCol.value.forEach((c) => c.copy(tmp));
  av.u.uPulso.value = Math.sin(t * Math.PI * 2 / 1.6);
  etiqueta.textContent = FOCOS[i][0]; etiqueta.style.color = '#' + tmp.getHexString();
  composer.render();
};
window.__vista = (grados, t = 1.2, foco = -1, r = 4.3, y = 0.98) => {
  mixer.setTime(t);
  const a = grados * Math.PI / 180;
  cam.position.set(Math.sin(a) * r, y + 0.3 * r / 4.3, Math.cos(a) * r); cam.lookAt(0, y, 0);
  av.u.uInt.value.fill(0);
  if (foco >= 0) FOCOS[foco][1].forEach((id) => { av.u.uInt.value[IDS.indexOf(id)] = 1; });
  if (foco >= 0) av.u.uCol.value.forEach((c) => c.setHex(FOCOS[foco][2]));
  av.u.uPulso.value = 1; etiqueta.textContent = '';
  composer.render();
};
window.__listo = true;
