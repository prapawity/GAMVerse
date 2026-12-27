#!/bin/sh
# Start the existing development processes without file watchers. Only this test process records ticks.
set -eu
test "$PGDATABASE" = gamverse_10x14_test
test "$PGHOST" = postgres-dev
test -z "${DATABASE_URL:-}"
corepack enable
pnpm install --frozen-lockfile
pnpm --filter @gammyverse/server exec esbuild src/offices/routeSearchWorker.ts --bundle --platform=node --format=esm \
  --external:@colyseus/* --external:pg --external:express --outfile=dist/routeSearchWorker.js
exec pnpm exec concurrently -k -n api,realtime,client \
  'pnpm --filter @gammyverse/server exec tsx src/entrypoints/api.ts' \
  'pnpm --filter @gammyverse/server exec tsx ../../scripts/village-load-test/observe.mjs' \
  'pnpm --filter @gammyverse/client dev'
