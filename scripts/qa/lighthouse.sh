#!/bin/sh
# Lighthouse móvil y escritorio contra la vista previa (puerto 4399).
# Uso: sh scripts/qa/lighthouse.sh [carpeta]
OUT="${1:-lighthouse}"
URL="${URL:-http://127.0.0.1:4399/}"
mkdir -p "$OUT"
export CHROME_PATH="${CHROME_PATH:-/usr/bin/google-chrome}"
F='--chrome-flags=--headless=new --no-sandbox'
npx -y lighthouse@12 "$URL" --quiet "$F" --output=json --output=html --output-path="$OUT/mobile" >/dev/null 2>&1
npx -y lighthouse@12 "$URL" --preset=desktop --quiet "$F" --output=json --output=html --output-path="$OUT/desktop" >/dev/null 2>&1
for m in mobile desktop; do
  node -e "const d=JSON.parse(require('fs').readFileSync(process.argv[1]));console.log(process.argv[2],['performance','accessibility','best-practices','seo'].map(k=>Math.round((d.categories[k].score||0)*100)).join(' / '))" "$OUT/$m.report.json" "$m"
done
