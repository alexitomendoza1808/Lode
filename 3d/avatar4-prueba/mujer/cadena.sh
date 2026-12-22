#!/bin/bash
# avatar mujer: músculos → GLB comprimido (en mujw)
set -e
S=/tmp/claude-0/s/748396924703/scratchpad; cd $S/mujw; B="../bpyenv/bin/python -I"
f() { grep -vE "^Info|Warning|Fra:|^ *$|Deprecation|use_nodes|^[0-9:.]+ +(blend|render)" ; }
$B ../av4/seg.py 2>&1 | f | tail -3
$B ../av4/limpia.py 2>&1 | f | tail -2
$B ../av4/redondea.py 2>&1 | f | tail -2
cp seg.blend seg_v1.blend
XMANO=0.565 $B ../mujp/seg2.py 2>&1 | f | tail -2
$B ../av4/tr.py 2>&1 | f | tail -2
SIG=4 $B ../av4/suave.py 2>&1 | f | tail -2
SIN_FORMA=1 $B ../av4/preparar2.py -- /home/user/lode/3d/avatar/avatar.config.json /home/user/lode/3d/avatar/musculos.config.json $(pwd)/fuente.blend $(pwd)/avatar_raw.glb $(pwd)/clips_raw.glb 2>&1 | grep -iE "error|Traceback|agarre|dedos" | grep -viE "draco|meshopt" | head
python3 -I ../av4/alfa.py avatar_raw.glb avatar_rawA.glb
G=../gt/node_modules/.bin/gltf-transform
$G resize avatar_rawA.glb o0.glb --width 2048 --height 2048 >/dev/null 2>&1
$G webp o0.glb o1.glb --slots "normalTexture" >/dev/null 2>&1
$G webp o1.glb o2.glb --slots "emissiveTexture" --lossless true >/dev/null 2>&1
$G optimize o2.glb avatar_mujer.glb --compress meshopt --texture-compress false --simplify false 2>&1 | tail -1
ls -la avatar_mujer.glb
