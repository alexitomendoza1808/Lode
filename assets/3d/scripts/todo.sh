#!/bin/bash
# esculpir → reducir/etiquetar → hornear normal → exportar → optimizar
set -e
cd /opt/work
[ -z "$SALTAR" ] && /opt/bvenv/bin/python scripts/esculpir.py --esc ${ESC:-1.3} --suave ${SUAVE:-0} 2>&1 | grep -E "Error|Trace|line " || true
FUENTE=/opt/work/fuerte.blend SINNORMAL=1 /opt/bvenv/bin/python scripts/avatar.py 34000 2>&1 | grep -E "Error|Trace" || true
/opt/bvenv/bin/python scripts/hornear.py 2>&1 | grep -E "HORNEADO|Error|Trace|line " || true
/opt/bvenv/bin/python scripts/export2.py 2>&1 | grep -E "Error" || true
gltf-transform optimize out/estudio_raw.glb out/avatar_estudio.glb --compress meshopt --texture-compress webp --texture-size 2048 --simplify false --instance false --join false --palette false 2>&1 | tail -1
