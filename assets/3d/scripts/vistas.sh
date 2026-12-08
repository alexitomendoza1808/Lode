#!/bin/bash
# vistas.sh salida.jpg [ángulos] [foco]
set -e
cd /home/user/Lode/3d && cp /opt/work/out/avatar_estudio.glb preview/ && npx esbuild preview/estudio.js --bundle --format=esm --target=es2022 --outfile=preview/estudio.bundle.js --log-level=warning
rm -rf /tmp/vv && cd /opt/work/web && node /opt/work/scripts/vistas.js /home/user/Lode/3d/preview /tmp/vv ${2:-0,90,180} ${3:--1}
cd /tmp/vv && ffmpeg -loglevel error -y $(for f in $(ls v*.png | sort -t v -k2 -n); do echo -i $f; done) -filter_complex "hstack=$(ls v*.png | wc -l)" $1
