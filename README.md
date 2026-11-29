# Lender Matching Platform

Turns equipment-finance lender credit policies (PDFs) into structured, editable rules, then matches loan applications against them. Design decisions are in [DECISIONS.md](DECISIONS.md).

> Work in progress. Architecture and API sections are added as those parts are built.

## Prerequisites

- Node.js 22 or newer
- pnpm 9 (`npm i -g pnpm@9`, `corepack enable`, or `volta install pnpm@9`)
- Docker Desktop (or Docker Engine with Compose v2)

## Local setup

```sh
pnpm install
cp .env.example .env
pnpm infra:up        # Postgres 16 (with pgvector) + Hatchet Lite, waits until both are healthy
pnpm hatchet:token   # creates a Hatchet API token and writes it into .env
pnpm db:migrate      # applies database migrations
pnpm db:seed         # loads the field catalog, taxonomies, search vectors and the 5 reviewed lender policies
pnpm check           # lint + typecheck + tests (database tests need infra:up)
pnpm dev             # the API, the worker and the web app; open http://localhost:5173
```

Reading PDFs needs `OPENAI_API_KEY` in `.env`.

| Service | URL | Notes |
|---|---|---|
| Postgres | `localhost:5432` | App database `lender_match` (user/password `lender_match`). Hatchet uses a separate `hatchet` database on the same server. |
| Hatchet dashboard | http://localhost:8888 | Default login `admin@example.com` / `Admin123!!` |
| Hatchet gRPC | `localhost:7077` | Used by the worker |
| API | http://localhost:3001 | `pnpm api`; OpenAPI docs at `/docs` |
| Web app | http://localhost:5173 | `pnpm web` (or `pnpm dev` for everything) |

Stop everything with `pnpm infra:down`. Add `-v` to `docker compose down` to also delete the data volumes.

## Repository layout

```
apps/
  api/          Fastify HTTP API: routes only
  worker/       Hatchet worker process
  web/          React app for reviewers (Vite, Tailwind, shadcn/ui)
packages/
  core/         Policy schema and the pure matching engine, with no I/O
  ingestion/    PDF → draft policy; the only module that calls an LLM
  db/           Drizzle schema, migrations, seeds
  workflows/    Hatchet workflow definitions
docker/                Container init scripts
.data/                 Local only, gitignored: lender PDFs and their extracted text
```

## Sample lender PDFs (local only)

The 5 lender PDFs aren't committed, because they're real lender documents with contact details. The app and its tests run from the committed seed policies without them. To run live PDF ingestion or the extraction evaluation, put them here:

```
.data/sample-pdfs/          the original PDFs
.data/lender_guidelines/    text extracted from each PDF (used to check extraction results)
```

## Scripts

| Command | What it does |
|---|---|
| `pnpm check` | Lint, typecheck and run the tests |
| `pnpm test` / `pnpm test:watch` | Vitest: unit tests, plus database tests against a throwaway `lender_match_test` database that's recreated and migrated on every run |
| `pnpm db:generate` | Generate a migration after changing `packages/db/src/schema/` |
| `pnpm db:migrate` | Apply migrations to the app database |
| `pnpm db:seed` | Load the field catalog, taxonomies and committed search vectors, then publish the 5 reviewed lender policies, all from `packages/db/seed-data/` (no OpenAI key needed). Seeding again changes nothing unless a seed file changed |
| `pnpm db:export-lender <slug> <guideline-file.md>` | Write a lender's published policy to `packages/db/seed-data/lenders/<slug>.json`, after reviewing it in the app (D-063) |
| `pnpm seed:embed` | Regenerate `packages/db/seed-data/embeddings.json` after changing seed labels, descriptions, synonyms or questions (needs `OPENAI_API_KEY`; a test fails until it's run) |
| `pnpm extract <file.pdf> [--expected key.json]` | Extract one policy end to end, outside Hatchet: store the PDF, run the model with lookup tools, check the result, save it under `.data/extractions/`, and score it against an answer key if given. Options: `--lender`, `--model`, `--effort` |
| `pnpm ingest <file.pdf> [--lender "Name"] [--fail-once step]` | Upload a PDF (filed under the named lender, created if new) and run the `ingest-policy` workflow on the running worker, printing each status until the draft is saved. `--fail-once extract-text\|llm-extract\|read-back` makes that step fail once, to show a retry in the dashboard |
| `pnpm review:text` | Store the sample PDFs and compare their extracted page text with `.data/lender_guidelines/` (local only; needs `.data/`) |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc` in every package |
| `pnpm infra:up` / `pnpm infra:down` | Start or stop Postgres and Hatchet Lite |
| `pnpm hatchet:token` | Create a Hatchet API token and write it into `.env` |
| `pnpm dev` | Start the API, the worker and the web app together (run `pnpm infra:up` first) |
| `pnpm web` | Run the web app on port 5173; it talks to the API through `/api` |
| `pnpm api` | Run the HTTP API on port 3001, with OpenAPI docs at `/docs`. See [docs/api.md](docs/api.md) |
| `pnpm worker` | Run the Hatchet worker (reloads on code changes). See [docs/hatchet.md](docs/hatchet.md) |
