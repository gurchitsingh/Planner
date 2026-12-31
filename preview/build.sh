#!/bin/sh
# Builds the design preview into the folder given as the first argument.
set -e
cd "$(dirname "$0")/.."
npx --yes esbuild@0.25.12 preview/app.tsx --bundle --minify --jsx=automatic --define:process.env.NODE_ENV='"production"' --outfile="$1/app.js"
cp preview/index.html "$1/index.html"
cat > "$1/app.html" <<'H'
<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Planner 2027</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Gurmukhi:wdth,wght@75..125,100..800&display=swap">
<link rel="stylesheet" href="app.css"><style>:root{--font:'Anek Gurmukhi'}html{scrollbar-width:none}</style></head><body><div id="root"></div><script src="app.js"></script></body></html>
H
