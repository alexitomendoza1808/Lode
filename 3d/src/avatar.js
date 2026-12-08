// v203 · Avatar real (GLB de Mixamo preparado en Blender): malla única con máscaras de músculo y huesos de agarre.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { uniformsPiel, materialPielAvatar } from './materiales.js';

export async function cargarAvatar(url) {
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const u = uniformsPiel();
  const raiz = g.scene;
  const mallas = [], mats = [];
  raiz.traverse((o) => {
    if (o.isSkinnedMesh) {
      const viejo = o.material;
      // GLTFLoader invierte normalScale.y cuando no hay tangentes en el archivo: se respeta ese signo
      const m = materialPielAvatar(u, viejo.normalMap, Math.sign(viejo.normalScale ? viejo.normalScale.y : 1) || 1);
      viejo.dispose();
      o.material = m; o.frustumCulled = false;
      mallas.push(o); mats.push(m);
    }
  });
  // huesos por nombre corto: «mixamorigHips» → «Hips»; agarres «GripL»/«GripR»
  const H = {};
  raiz.traverse((o) => { if (o.isBone) H[o.name.replace(/^mixamorig:?/, '')] = o; });
  const clips = new Map(g.animations.map((c) => [c.name, c]));
  return { raiz, mallas, mats, u, H, clips, liberar() { mallas.forEach((m) => m.geometry.dispose()); mats.forEach((m) => { if (m.normalMap) m.normalMap.dispose(); m.dispose(); }); } };
}
