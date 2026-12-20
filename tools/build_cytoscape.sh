#!/usr/bin/env bash
# Build the vendored Cytoscape.js + fcose bundle used by the Secure Vault web UI.
#
#   tools/build_cytoscape.sh
#
# The SPA has no build step and no network at runtime, so the graph engine is compiled here and
# the resulting single ES module is committed to src/vault/webui/vendor/.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
src="$here/cytoscape-graph"
out="$here/../src/vault/webui/vendor"

cd "$src"

if command -v bun >/dev/null 2>&1; then
  runner="bun"
elif command -v npm >/dev/null 2>&1; then
  runner="npm"
else
  echo "build_cytoscape.sh: neither bun nor npm is installed" >&2
  exit 1
fi

echo "==> installing graph dependencies ($runner)"
if [ "$runner" = "bun" ]; then
  bun install
else
  npm install
fi

echo "==> building"
if [ "$runner" = "bun" ]; then
  bun run build
else
  npm run build
fi

mkdir -p "$out"
cp "$src/dist/cytoscape-graph.js" "$out/cytoscape-graph.js"

size=$(wc -c < "$out/cytoscape-graph.js")
echo "==> wrote src/vault/webui/vendor/cytoscape-graph.js ($size bytes)"
