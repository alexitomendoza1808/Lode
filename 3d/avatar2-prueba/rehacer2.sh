#!/usr/bin/env bash
# LODE · prueba avatar 2 · rehace el avatar masculino libre de principio a fin (no toca el avatar publicado).
# Necesita: python con bpy 5.x y numpy + scipy en $PY, MPFB2 instalado como extensión de Blender
# (~/.config/blender/5.3/extensions/user_default/mpfb, copia de src/mpfb de github.com/makehumancommunity/mpfb2),
# Z-Anatomy (MuscularSystem100.fbx y SkeletalSystem100.fbx de github.com/LluisV/Z-Anatomy/Resources/Models/FBX) en $ZA
# y @gltf-transform/cli en $GT. Todo lo intermedio va a $TMP.
set -euo pipefail
cd "$(dirname "$0")/../.."
PY=${PY:-python3}; GT=${GT:-gltf-transform}; ZA=${ZA:?carpeta con los FBX de Z-Anatomy}; TMP=${TMP:-$(mktemp -d)}
D=3d/avatar2-prueba
"$PY" -I $D/humano.py - "$TMP/humano.blend"                                   # MakeHuman masculino + rig Mixamo en T-pose
"$PY" -I $D/za_importar.py "$ZA/MuscularSystem100.fbx" "$TMP/za_musculos.blend"
"$PY" -I $D/za_importar.py "$ZA/SkeletalSystem100.fbx" "$TMP/za_esqueleto.blend"
"$PY" -I $D/mapear.py "$TMP/za_musculos.blend" "$TMP/za_esqueleto.blend" "$TMP/humano.blend" "$TMP/mapa.npz"
"$PY" -I $D/asignar.py "$TMP/humano.blend" "$TMP/mapa.npz" "$TMP/humano_m.blend"   # _MUSCULO, _FIBRA, _FINO por vértice
"$PY" -I $D/hornear.py "$TMP/humano_m.blend" "$TMP/mapa.npz" "$TMP/humano_n.blend" "$TMP/normal.png" 2048   # relieve -> mapa normal
"$PY" -I $D/preparar2.py -- $D/avatar2.config.json 3d/avatar/musculos.config.json "$TMP/humano_n.blend" "$TMP/avatar_raw.glb" "$TMP/clips_raw.glb"
"$GT" optimize "$TMP/avatar_raw.glb" $D/avatar.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify false
ls -la $D/avatar.glb
