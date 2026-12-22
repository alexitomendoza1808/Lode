S=__S__; cd $S; D=$S/dep3d/node_modules; NODE_PATH=$D $D/.bin/esbuild cat.mjs --bundle --format=iife --outfile=srv2/cat/cat.js 2>&1 | grep -iE "error|warn" ; node tools/catalogo.cjs "$@"
