#!/bin/bash
# final.sh <carpeta> <salida.glb>: preparar2 (pesos, extras) → alfa → texturas → meshopt
set -e
S=__S__; cd $S/$1; B="../bpyenv/bin/python -I"
SIN_FORMA=1 $B ../av4/preparar2.py -- __LODE__/3d/avatar/avatar.config.json __LODE__/3d/avatar/musculos.config.json $(pwd)/fuente.blend $(pwd)/avatar_raw.glb $(pwd)/clips_raw.glb 2>&1 | grep -iE "error|Traceback|line |agarre|dedos|pesos|ropa|limpiar" | grep -viE "draco|meshopt" | head -80
python3 -I ../av4/alfa.py avatar_raw.glb avatar_rawA.glb
G=../gt/node_modules/.bin/gltf-transform
$G resize avatar_rawA.glb o0.glb --width 2048 --height 2048 >/dev/null 2>&1
$G webp o0.glb o1.glb --slots "normalTexture" >/dev/null 2>&1
$G webp o1.glb o2.glb --slots "emissiveTexture" --lossless true >/dev/null 2>&1
$G optimize o2.glb o3.glb --compress false --join-meshes false --texture-compress false --simplify false >/dev/null 2>&1
$G meshopt o3.glb $2 --quantization-volume scene 2>&1 | tail -1
