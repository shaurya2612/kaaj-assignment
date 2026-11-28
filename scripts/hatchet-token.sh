#!/usr/bin/env sh
# Creates a Hatchet API token for the local Hatchet Lite and writes it into .env.
# Usage: pnpm hatchet:token [tenant-id]   (needs `pnpm infra:up` first)
# Without a tenant id it uses Hatchet Lite's built-in "Default" tenant. If you signed up your own
# dashboard account and created a tenant, pass its id (from the dashboard URL: /tenants/<id>/...)
# so the worker's runs show up under your login.
set -eu
cd "$(dirname "$0")/.."

DEFAULT_TENANT_ID=707d0855-80ab-4e1f-a156-f1c4546cbf52
TENANT_ID=${1:-$DEFAULT_TENANT_ID}
[ -f .env ] || cp .env.example .env

TOKEN=$(docker compose exec -T hatchet-lite /hatchet-admin token create \
  --config /config --tenant-id "$TENANT_ID" --name lender-match-local 2>/dev/null | tail -1 | tr -d '\r')

case "$TOKEN" in
  ey*) ;;
  *) echo "Could not create a Hatchet token. Is hatchet-lite running? (pnpm infra:up)" >&2; exit 1 ;;
esac

if grep -q '^HATCHET_CLIENT_TOKEN=' .env; then
  sed -i.bak "s|^HATCHET_CLIENT_TOKEN=.*|HATCHET_CLIENT_TOKEN=$TOKEN|" .env && rm -f .env.bak
else
  echo "HATCHET_CLIENT_TOKEN=$TOKEN" >> .env
fi
echo "Wrote HATCHET_CLIENT_TOKEN (tenant $TENANT_ID) to .env. Restart the worker to use it."
