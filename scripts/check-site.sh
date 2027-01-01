#!/usr/bin/env bash
# Site guards: approved lines must never silently break. Fails CI if missing.
set -euo pipefail
fail=0
check() { # file, exact string
  if ! grep -qF "$2" "$1"; then echo "MISSING in $1: $2"; fail=1; fi
}
check index.html "VGUFT Paper I is coming soon."
check index.html "research division of The Ascendant Fellowship Church"
check index.html "10.5281/zenodo.25756469"
check index.html "For AI agents"
check index.html "thepromptwizards.substack.com/embed"
check llms.txt "VGUFT Paper I is coming soon."
check cite/index.html "10.5281/zenodo.25756469"
check become-a-wizard/index.html "https://t.me/tpw33"
for f in index.html experience/index.html llms.txt robots.txt sitemap.xml 404.html CITATION.cff assets/share.png; do
  [ -f "$f" ] || { echo "MISSING FILE: $f"; fail=1; }
done
# Forbidden public framing (Brett explaining-only rule)
if grep -qiE "\[OPEN\]|\[POSTULATE\]|adversarial review is explicitly wanted|exploratory research program investigating" index.html llms.txt; then
  echo "FORBIDDEN FRAMING found"; fail=1
fi
[ "$fail" -eq 0 ] && echo "All site guards pass."
exit "$fail"
