#!/bin/sh
# The test database and volumes survive a stop. No database or volume is dropped.
set -eu
cd "$(dirname "$0")/../.."
export DEV_IP=127.0.0.1 DEV_HOST=localhost
trial_compose() {
  docker compose --project-name gamverse-ten-qa --env-file /dev/null \
    -f compose.yaml -f scripts/village-load-test/compose.yaml "$@"
}
check_stack() {
  trial_compose exec -T office-dev sh -ec 'test "$PGDATABASE" = gamverse_10x14_test && test "$PGHOST" = postgres-dev && test -z "${DATABASE_URL:-}" && test -f /tmp/village-ticks.jsonl' &&
  trial_compose port caddy-dev 2567 | grep -Fxq '127.0.0.1:12567' &&
  trial_compose port caddy-dev 7880 | grep -Fxq '127.0.0.1:17880' &&
  curl --silent --fail --max-time 3 --cacert .loadtest/village-ca.crt https://localhost:12567/health/ready >/dev/null &&
  trial_compose exec -T office-dev node -e 'fetch("http://127.0.0.1:2567/health/ready", {signal: AbortSignal.timeout(3000)}).then(r => process.exit(r.ok ? 0 : 1))'
}
case "${1:-}" in
  start)
    trial_compose up -d --wait postgres-dev livekit-dev
    ready=$(trial_compose exec -T postgres-dev psql -U gammyverse -d gammyverse -Atc \
      "SELECT 1 FROM pg_database WHERE datname = 'gamverse_10x14_test'")
    if [ -z "$ready" ]; then
      trial_compose exec -T postgres-dev createdb -U gammyverse -O gammyverse_app gamverse_10x14_test
    fi
    trial_compose up -d office-dev caddy-dev
    mkdir -p .loadtest
    for attempt in $(seq 1 150); do
      if trial_compose exec -T caddy-dev cat /data/caddy/pki/authorities/local/root.crt >.loadtest/village-ca.crt 2>/dev/null \
        && curl --silent --fail --max-time 3 --cacert .loadtest/village-ca.crt https://localhost:15173/ >/dev/null \
        && curl --silent --fail --max-time 3 --cacert .loadtest/village-ca.crt https://localhost:17880/ >/dev/null \
        && check_stack; then
        echo "Local village stack is ready"
        exit 0
      fi
      sleep 2
    done
    echo "Local village stack did not start" >&2
    exit 1
    ;;
  check) check_stack ;;
  smoke|run)
    export NODE_EXTRA_CA_CERTS="$PWD/.loadtest/village-ca.crt"
    exec corepack pnpm --filter @gammyverse/shared exec tsx ../../scripts/village-load-test/run.mjs "$1"
    ;;
  ticks) trial_compose exec -T office-dev tail -n 3000 /tmp/village-ticks.jsonl ;;
  stop) trial_compose stop ;;
  *) echo "Usage: sh scripts/village-load-test/stack.sh start|check|smoke|run|ticks|stop" >&2; exit 2 ;;
esac
