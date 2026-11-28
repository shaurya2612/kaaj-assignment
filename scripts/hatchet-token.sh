#!/usr/bin/env sh
# Creates a Hatchet API token for the local Hatchet Lite (default tenant) and writes it into .env.
# Usage: pnpm hatchet:token   (needs `pnpm infra:up` first)
set -eu
cd "$(dirname "$0")/.."

DEFAULT_TENANT_ID=707d0855-80ab-4e1f-a156-f1c4546cbf52
[ -f .env ] || cp .env.example .env

TOKEN=$(docker compose exec -T hatchet-lite /hatchet-admin token create \
  --config /config --tenant-id "$DEFAULT_TENANT_ID" --name lender-match-local 2>/dev/null | tail -1 | tr -d '\r')

case "$TOKEN" in
  ey*) ;;
  *) echo "Could not create a Hatchet token. Is hatchet-lite running? (pnpm infra:up)" >&2; exit 1 ;;
esac

if grep -q '^HATCHET_CLIENT_TOKEN=' .env; then
  sed -i.bak "s|^HATCHET_CLIENT_TOKEN=.*|HATCHET_CLIENT_TOKEN=$TOKEN|" .env && rm -f .env.bak
else
  echo "HATCHET_CLIENT_TOKEN=$TOKEN" >> .env
fi
echo "Wrote HATCHET_CLIENT_TOKEN to .env"
