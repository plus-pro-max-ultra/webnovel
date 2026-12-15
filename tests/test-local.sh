#!/usr/bin/env bash
# Start the actual Pages Functions against disposable local D1. No cloud credentials.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -d dist ]] || { echo 'Run npm run stage first.'; exit 1; }
[[ -f .dev.vars ]] || { echo 'Create a local-only .dev.vars as described in OWNER-DEPLOY.md.'; exit 1; }
state=$(mktemp -d)
dev=''
trap 'if [[ -n "$dev" ]]; then kill -- -"$dev" 2>/tmp/webnovel-test-stop.log || true; wait "$dev" || true; fi; rm -rf "$state"' EXIT
npx wrangler d1 execute novel-library-db --local --persist-to "$state" --file=sync-cloudflare/schema-v17.sql >"$state/d1.log" 2>&1 || { cat "$state/d1.log"; exit 1; }
setsid node node_modules/wrangler/bin/wrangler.js pages dev dist --port 8788 --inspector-port 0 --persist-to "$state" >"$state/pages.log" 2>&1 &
dev=$!
for i in {1..30}; do
  kill -0 "$dev" || { cat "$state/pages.log"; exit 1; }
  if curl --fail --silent http://127.0.0.1:8788/api/auth/me -o "$state/ready.json"; then break; fi
  sleep 1
done
[[ -s "$state/ready.json" ]] || { cat "$state/pages.log"; exit 1; }
node "${1:-tests/e2e-server.mjs}"
