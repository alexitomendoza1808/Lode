# bc.sh <carpeta> : compila 3d/src sin minificar en cmp/<carpeta>
S=__S__; cd __LODE__/3d && D=$S/dep3d/node_modules; mkdir -p $S/cmp/$1; for l in 3d assets; do ln -sfn __LODE__/$l $S/cmp/$1/$l; done; NODE_PATH=$D $D/.bin/esbuild src/main.js --bundle --format=esm --target=es2020 --outfile=$S/cmp/$1/ejercicio3d-v2.js 2>&1 | tail -1
