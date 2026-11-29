#!/usr/bin/env sh
# First run in one command: installs packages, starts Postgres and Hatchet, creates a Hatchet token,
# applies migrations, and loads the field catalog, the 5 reviewed lender policies and 3 demo businesses.
# Safe to run again. Usage: pnpm quickstart, then pnpm dev.
set -eu
cd "$(dirname "$0")/.."

step() { printf '\n==> %s\n' "$1"; }

node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' 2>/dev/null || {
  echo "Node.js 22 or newer is needed (found $(node --version 2>/dev/null || echo none))." >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker isn't running. Start Docker Desktop, then run pnpm quickstart again." >&2; exit 1; }

step "Installing packages"
pnpm install

step "Creating .env"
if [ -f .env ]; then echo ".env already exists; leaving it as it is."; else cp .env.example .env && echo "Copied .env.example to .env."; fi

step "Starting Postgres and Hatchet (first time takes a minute)"
pnpm infra:up

step "Hatchet token"
if grep -qE '^HATCHET_CLIENT_TOKEN=.+' .env; then echo "Already in .env."; else pnpm hatchet:token; fi

step "Database"
pnpm db:migrate
pnpm db:seed

step "Ready"
echo "Run: pnpm dev    then open http://localhost:5173"
if grep -qE '^OPENAI_API_KEY=.+' .env; then
  echo "OPENAI_API_KEY is set, so uploading new lender PDFs works too."
else
  echo "No OPENAI_API_KEY in .env: everything works except reading new PDFs. Add OPENAI_API_KEY in .env whenever you want to upload new PDFs."
fi
