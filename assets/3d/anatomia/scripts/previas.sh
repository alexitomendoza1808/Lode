#!/bin/bash
set -e
cd /opt/work/web
timeout 900 node /opt/work/scripts/comparar.js "original.glb|-90|1.85|hd" /tmp/anat/O 0,90,180 4.4 0.95
timeout 900 node /opt/work/scripts/comparar.js "baja.glb|0|1|hd" /tmp/anat/B 0,90,180 4.4 0.95
timeout 900 node /opt/work/scripts/comparar.js "tpose.glb|0|1|hd" /tmp/anat/T 0 5.6 1.0
SAL=/mnt/project-files/rediseno-3d/avatar-anatomia
mkdir -p "$SAL"
cd /tmp/anat
for par in "0 frente" "90 lado" "180 espalda"; do
  set -- $par
  ffmpeg -loglevel error -y -i O_$1.png -i B_$1.png -filter_complex "[0]crop=640:1340:220:60[a];[1]crop=640:1340:220:60[b];[a][b]hstack" "$SAL/$2-original-vs-lode.jpg"
done
ffmpeg -loglevel error -y -i T_0.png -vf "crop=1080:900:0:300" "$SAL/tpose-mixamo.jpg"
cp /opt/work/anat/fbx/LodeAvatar_Tpose.fbx "$SAL/"
ls -la "$SAL"
