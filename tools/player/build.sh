#!/bin/sh
# Needs: npm i esbuild (anywhere on the path, or set ESBUILD)
cd "$(dirname "$0")" && ${ESBUILD:-esbuild} view.ts --bundle --format=esm --minify --external:three --banner:js='/* 3D exercises: TalktoFit 3D Exercises, MIT, (c) 2026 Mustafa Cihat Aykas. Machines: gym3d, MIT, (c) 2026 devteamdrew. See licenses/ */' --outfile=../../anim3d.js && sed -i 's#from"three"#from"./three.module.min.js"#g' ../../anim3d.js
