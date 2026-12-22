S=__S__; D=$S/dep3d/node_modules; NODE_PATH=$D $D/.bin/esbuild $S/tri.mjs --bundle --format=esm --platform=node --outfile=$S/tmp/tri_o.mjs 2>&1 | grep -iE "error|warn"; node $S/tmp/tri_o.mjs
