#!/bin/sh
# Packs the app for a deploy through the Vercel connector. Usage: ship.sh <empty outdir>
# Every source file stays its own small file, so an update sends only the changed ones (the rest go by SHA1 and size).
# The build checks every file against SUMS first, so a file that was changed on the way stops the deploy.
set -e
cd "$(dirname "$0")/.."
O="$1"; E="npx --yes esbuild@0.25.12 --minify --line-limit=200 --charset=utf8 --log-level=error"
mkdir -p "$O/app" "$O/public" "$O/parts"
$E components/*.ts* lib/*.ts app/api/*/route.ts --jsx=automatic --outbase=. --outdir="$O"
$E app/globals.css --outfile="$O/globals.css"
for f in layout manifest apple-icon; do $E "app/$f."ts* --jsx=preserve --outfile="$O/app/$f.js"; done
find "$O" -name '*.js' | xargs perl -0pi -e 's/((?:from|import)\s*\(?")(\.[^"]*)\.tsx?"/$1$2.js"/g'
printf "import Planner from '../components/Planner.js';\nexport default function Page() { return <Planner />; }\n" > "$O/app/page.js"
$E next.config.ts --outfile="$O/next.config.mjs"
cp public/sw.js "$O/public/sw.js"
node -e 'const p=require("./package.json");console.log(JSON.stringify({name:p.name,private:true,engines:p.engines,scripts:{build:"cat parts/css* > app/globals.css && sha256sum -c SUMS && next build"},dependencies:p.dependencies},null,1))' > "$O/package.json"
(cd "$O" && mv globals.css app/globals.css && find app components lib public next.config.mjs -type f | sort | xargs sha256sum > SUMS && split -l 64 -d -a1 app/globals.css parts/css && rm app/globals.css)
