// Vista previa estática: un GLB con piel satinada, en el estudio, desde frente/lado/espalda. Uso: index.html#archivo.glb|rotY|escala|hd
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer, RenderPass, EffectPass, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
const [archivo, rotY = '0', escala = '1', hd = ''] = decodeURIComponent(location.hash.slice(1)).split('|');
const W = 540, H = 720;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(hd ? 2 : 1); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const escena = new THREE.Scene(); const FONDO = 0x2a2c30;
escena.background = new THREE.Color(FONDO); escena.fog = new THREE.Fog(FONDO, 6, 14);
const pm = new THREE.PMREMGenerator(renderer); escena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; escena.environmentIntensity = 0.45;
const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(1.2, 4.5, 3.0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 2.5, bottom: -0.5 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; escena.add(key);
const rim = new THREE.DirectionalLight(0xe4ecff, 1.4); rim.position.set(-2, 3, -3); escena.add(rim);
const rim2 = new THREE.DirectionalLight(0xffffff, 0.6); rim2.position.set(2.5, 2, -2); escena.add(rim2);
escena.add(new THREE.HemisphereLight(0xdde0e6, 0x202226, 0.55));
const suelo = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x3a3c41, roughness: 0.95 }));
suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; escena.add(suelo);
const cam = new THREE.PerspectiveCamera(30, W / H, 0.05, 40);
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
composer.addPass(new RenderPass(escena, cam));
composer.addPass(new EffectPass(cam, new VignetteEffect({ offset: 0.35, darkness: 0.5 }), new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })));
const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./' + archivo);
const raiz = g.scene; raiz.rotation.y = +rotY * Math.PI / 180; raiz.scale.setScalar(+escala);
let tris = 0;
raiz.traverse((o) => {
  if (!o.isMesh) return;
  const v = o.material; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  const sy = v.normalScale ? Math.sign(v.normalScale.y) || 1 : 1;
  o.material = new THREE.MeshPhysicalMaterial({ color: 0xd3d5d8, roughness: 0.42, metalness: 0, envMapIntensity: 0.55, sheen: 0.35, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xf0f0f0),
    normalMap: v.normalMap || null, normalScale: new THREE.Vector2(1, sy) });
  o.castShadow = true; o.receiveShadow = true;
});
escena.add(raiz);
const caja = new THREE.Box3().setFromObject(raiz); raiz.position.y -= caja.min.y;
window.__info = { tris, alto: caja.max.y - caja.min.y };
window.__vista = (grados, r = 6.2, y = 0.95) => {
  const a = grados * Math.PI / 180; cam.position.set(Math.sin(a) * r, y + 0.15, Math.cos(a) * r); cam.lookAt(0, y, 0); composer.render();
};
window.__listo = true;
