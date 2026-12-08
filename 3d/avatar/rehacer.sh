#!/usr/bin/env bash
# Rehace el avatar de la vista 3D a partir de 3d/avatar/avatar.config.json y musculos.config.json.
# Necesita: python con el módulo bpy (pip install bpy) en $PY y @gltf-transform/cli en $GT (por defecto los del PATH).
set -euo pipefail
cd "$(dirname "$0")/../.."
PY=${PY:-python3}; GT=${GT:-gltf-transform}; TMP=${TMP:-$(mktemp -d)}
CFG=3d/avatar/avatar.config.json
get() { node -e "process.stdout.write(String(require('./$CFG')['$1']))"; }
FUENTE=$(get fuente)
# Blender no lee meshopt: se descomprime antes
"$GT" copy "$FUENTE" "$TMP/fuente.glb" >/dev/null
"$PY" -I 3d/avatar/preparar.py -- "$CFG" 3d/avatar/musculos.config.json "$TMP/fuente.glb" "$TMP/avatar_raw.glb" "$TMP/clips_raw.glb"
"$GT" optimize "$TMP/avatar_raw.glb" "$(get salida)" --compress meshopt --texture-compress webp --texture-size "$(get texturaMax)" --simplify false
"$GT" optimize "$TMP/clips_raw.glb" "$(get clips)" --compress meshopt --simplify false
ls -la "$(get salida)" "$(get clips)"
