#!/bin/bash
# montar.sh <carpeta de trabajo> : instala las herramientas del avatar (Blender por pip, gltf-transform, esbuild) y prepara
# las carpetas av4 (hombre) y mujw (mujer). Tarda unos minutos y ocupa ~1,5 GB.
set -e
K=$(cd "$(dirname "$0")" && pwd); LODE=$(cd "$K/../../.." && pwd); S=${1:?carpeta de trabajo}; mkdir -p "$S"; S=$(cd "$S" && pwd)
cp -r "$K"/. "$S"/
find "$S" -maxdepth 2 \( -name '*.sh' -o -name '*.py' -o -name '*.cjs' -o -name '*.mjs' \) ! -name montar.sh -exec sed -i "s#__S__#$S#g; s#__LODE__#$LODE#g" {} +
mkdir -p "$S"/{tmp,ref,srv,srv2,glb,base,dep3d,gt,av4/prev,mujw/prev}; cp "$S"/listas/*.txt "$S/tmp/"
ln -sfn ejercicio3d.js "$S/srv/ejercicio3d-v2.js"; ln -sfn "$LODE/3d" "$S/srv/3d"; ln -sfn "$LODE/assets" "$S/srv/assets"; ln -sfn "$LODE/index.html" "$S/srv/index.html"; ln -sfn "$S/glb" "$S/srv/glb"; cp "$LODE"/assets/3d/{avatar_prueba.glb,avatar_mujer.glb,avatar_prueba.corr.bin,avatar_mujer.corr.bin} "$S/glb/"; cp -a "$S/srv/." "$S/srv2/"
# base/: GLB de la v260, sin la pintura (de ellos parte mus/alglb.py)
for a in avatar_prueba avatar_mujer; do git -C "$LODE" show 3274d3f:assets/3d/$a.glb > "$S/base/$a.glb"; done
if [ -z "$SIN_DEPS" ]; then
  (python3.13 -m venv "$S/bpyenv" && "$S/bpyenv/bin/pip" install -q bpy==5.3.1 numpy scipy pillow) &
  (cd "$S/gt" && npm init -y >/dev/null && npm i --silent @gltf-transform/cli@4.5.1) &
  (cd "$S/dep3d" && npm init -y >/dev/null && npm i --silent esbuild@0.25 postprocessing@6.39.6 three@0.187.0) &
  wait
fi
for d in av4 mujw; do (cd "$S/$d" && SIG=4 "$S/bpyenv/bin/python" -I ../av4/suave2.py | tail -1) & done; wait
bash "$S/b.sh"
echo "listo: $S"
