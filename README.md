# Lender Matching Platform

## Start here

Lender Match reads equipment-finance lenders' credit policy PDFs into rules a person reviews, then checks loan requests against every published lender: eligible or not, the best program, a 0–100 fit score, and the reason for every criterion beside the lender's own sentence. The model only drafts rules; matching is plain, tested code.

**Watch:** [the video walkthrough](https://drive.google.com/file/d/13WI1olQYqv7eiIIOkG5c2ZPhhF1MnntH/view?usp=sharing) (40 min): 00:00 architecture · 03:51 policy schema · 05:53 reading a PDF (ingest workflow) · 17:42 demo: onboarding a lender · 27:35 matching code · 35:55 demo: checking a loan request

**Run it** (Docker and Node 22): `pnpm quickstart`, then `pnpm dev`, then open http://localhost:5173. That loads the 5 reviewed lenders and 3 demo businesses; [A five-minute tour](#a-five-minute-tour) shows what to try. Uploading new PDFs needs `OPENAI_API_KEY` in `.env`; everything else works without it.

**Read the code:**

| To see | Open |
|---|---|
| How a rule is shaped | `packages/core/src/policy/rule.ts`, `rule-parts.ts`, `rule-checks.ts` |
| How one rule is decided | `packages/core/src/matching/evaluate-rule.ts` |
| Programs, eligibility and the fit score | `packages/core/src/matching/select-program.ts`, `fit-score.ts` |
| The two main workflows on Hatchet | `packages/workflows/src/ingest-policy/workflow.ts`, `underwrite/workflow.ts` |
| How a PDF is read and checked | `packages/ingestion/src/extraction/run-extraction.ts`, `checks/run-checks.ts` |

**Five decisions that shape everything** (all in [DECISIONS.md](DECISIONS.md)):

1. **The model drafts, a person approves, code decides.** The LLM is used only to read PDFs, never in matching (D-018).
2. **Rules are typed rows, with JSONLogic only for conditions,** so every check gives an exact reason and a margin for the fit score (D-009, D-011).
3. **A missing answer means "can't tell yet", never a silent no,** and the app asks only the questions that could change an answer (D-016, D-094).
4. **Policies are versioned and never change once published;** every result records the version that decided it, and publishing re-checks only the requests a change can affect (D-010, D-084).
5. **Every extracted rule is checked in code** (its quote and numbers are on the page) **and read back** by a second model call, so reviewers only look where something is flagged (D-007, D-044).

What we'd build next is in [docs/user-stories.md](docs/user-stories.md#what-comes-next).

Turns equipment-finance lender credit policies (PDFs) into structured, editable rules, then matches loan applications against them. Design decisions are in [DECISIONS.md](DECISIONS.md).

The web app has three areas (D-073):

- **`/`**, a landing page: what the platform does and how, with a button into each portal.
- **`/lenders`**, the lender portal: upload a lender's PDF, watch it being read, and review the draft rules beside the PDF: fix them, search them, decide on sentences that need a new question, and approve in bulk. Rules that contradict each other are flagged (D-097). **Review and publish** shows what needs a look, then the policy in plain sentences with its changes as a git-style diff (D-096). Then publish it as a version. The 5 sample lenders are reviewed and committed as seed data.
- **`/businesses`**, the business portal: one operator manages many businesses. Add a business with only the core questions, start a loan request, and click **Check lenders**. Every published lender is checked in parallel on Hatchet. Each one says **Eligible**, **Needs more information** or **Not eligible**, with its best program, a fit score from 0 to 100, and one plain sentence per criterion beside the lender's own words. Further questions are offered by how many lenders' answers they could change. Answering one re-checks only the lenders that read it, and the business page keeps offering questions only while they could still change an answer (D-094). When a lender publishes a new policy, the open loan requests it affects are re-checked automatically.

What each kind of user can do today, and what comes next, is written as user stories in [docs/user-stories.md](docs/user-stories.md).

## Quick start

You need **Node.js 22+**, **pnpm 9** (`corepack enable`, or `npm i -g pnpm@9`) and **Docker Desktop** running.

```sh
git clone https://github.com/shaurya2612/kaaj-assignment.git && cd kaaj-assignment
pnpm quickstart   # install, .env, Postgres + Hatchet, Hatchet token, migrations, seed data (about 2 minutes)
pnpm dev          # API, worker and web app
```

Open **http://localhost:5173**. The 5 reviewed lender policies and 3 demo businesses are already loaded, so you can check lenders, read results and edit policies right away. **No API key is needed for any of that.**

<details>
<summary>The same steps one by one</summary>

```sh
pnpm install
cp .env.example .env
pnpm infra:up        # Postgres 16 (with pgvector) + Hatchet Lite, waits until both are healthy
pnpm hatchet:token   # creates a Hatchet API token and writes it into .env
pnpm db:migrate      # applies database migrations
pnpm db:seed         # field catalog, taxonomies, search vectors, the 5 reviewed lender policies and 3 demo businesses
pnpm dev             # open http://localhost:5173
pnpm check           # lint + typecheck + tests (database tests need infra:up)
```
</details>

### Reading new lender PDFs

Only **uploading a new PDF** (and the check on a new question) needs an OpenAI API key (D-072). Add `OPENAI_API_KEY=sk-…` to `.env` and restart `pnpm dev`. Everything else — the 5 seeded lender policies, reviewing/editing drafts, and matching loan requests — works with no API key. Everything the model produces is a draft that a person reviews before it's used (D-038).

### A five-minute tour

1. **Business portal → Cedar Landscaping:** its loan request needs more information from Apex and Falcon. Answer **PayNet** under "Answer more questions" and watch only those lenders re-check.
2. **Harbor Auto Repair:** every "Not eligible" comes with reasons, such as "minimum is 680, and yours is 600", beside the lender's own sentence.
3. **Lender portal → Citizens Bank → Edit as new draft:** change a rule, search the rules, then **Review and publish** to see the change as a git-style diff before publishing. Open loan requests affected by the change are re-checked.
4. **Hatchet dashboard** (http://localhost:8888): each check is one `underwrite` run with a child per lender. To see retries, set `ENABLE_FAULT_INJECTION=1` in `.env`, restart, then:
   `curl -X POST localhost:3001/applications/<id>/submit -H 'content-type: application/json' -d '{"failOnceLender":"citizens-bank"}'`

### If something goes wrong

| Problem | Fix |
|---|---|
| `Docker isn't running` | Start Docker Desktop and run `pnpm quickstart` again. |
| A port is in use (5432, 7077, 8888, 3001, 5173) | Stop whatever uses it, or change `API_PORT` in `.env`. Postgres and Hatchet ports are in `docker-compose.yml`. |
| Checks stay "Checking lenders…" | The worker isn't connected: run `pnpm hatchet:token`, then restart `pnpm dev`. |
| Start again from an empty database | `docker compose down -v`, then `pnpm quickstart`. |
| Changed a question's validation in `packages/db/seed-data/` | `pnpm db:seed:fields` reloads questions and codes without touching lenders or businesses. |

| Service | URL | Notes |
|---|---|---|
| Postgres | `localhost:5432` | App database `lender_match` (user/password `lender_match`). Hatchet uses a separate `hatchet` database on the same server. |
| Hatchet dashboard | http://localhost:8888 | Default login `admin@example.com` / `Admin123!!` |
| Hatchet gRPC | `localhost:7077` | Used by the worker |
| API | http://localhost:3001 | `pnpm api`; OpenAPI docs at `/docs` |
| Web app | http://localhost:5173 | `pnpm web` (or `pnpm dev` for everything) |

Stop everything with `pnpm infra:down`. Add `-v` to `docker compose down` to also delete the data volumes.

## Architecture

```
  Web app (React)  ──/api──▶  API (Fastify)  ──▶  Postgres (policies, versions, fields, businesses, runs, results)
   /lenders                        │ upload · submit · publish        ▲
   /businesses                     ▼                                  │
                         Hatchet ─────────────────────▶  Worker  ─────┘
                         ingest-policy:   extract-text → llm-extract → validate → read-back → save-draft
                         underwrite:      validate-application → derive-features → evaluate-lenders
                                          (one evaluate-lender child per lender, retried) → rank-and-persist
                         recheck-lender:  on publish, diff the policy → re-check only the affected requests
                                                  │
                                                  └──▶ OpenAI (only ingest-policy calls it; matching never does)
```

- **Policy model** (`packages/core`): a policy is ranked **programs** plus **rules**. Each rule is one typed check (`min`, `max`, `in`, `lookup`, `expression`…) on a field from the catalog, with a strictness (required, preferred, documents, pricing, underwriter review), an optional condition in JSONLogic, and the sentence it was read from (D-009, D-011, D-026, D-029).
- **Reading a PDF** (`packages/ingestion`, run as the `ingest-policy` Hatchet workflow, D-049): page text is extracted, then one model call reads the whole PDF, using lookup tools to find field keys and taxonomy codes (D-036). Code then validates the result, runs checks on every rule (is its number in its quote? does its field exist?), and asks the model to read each rule back (D-044, D-047). Every step retries on its own and is safe to run twice.
- **Review and publishing** (`apps/web`, `apps/api`): drafts are edited in place; publishing archives the previous version (D-010, D-050). Nothing in a draft changes what anyone else sees until it's published (D-056).
- **Matching** (`packages/core/src/matching/`, pure and deterministic, D-018): features such as years in business, equipment age and the comparable-credit ratio are derived once per check. Each rule then gives pass, fail, can't tell yet (a missing answer), not applicable or info (documents and pricing never decide anything). Each kind of check is its own file in one operator registry, so a new one is a file plus a test (D-076). A program with a hard fail is out, and one with a hard "can't tell yet" is pending. A lender is **eligible** when a program is confirmed, and a better pending program is shown beside it ("Tier 1 if you confirm the PayNet score", D-078). The fit score is 50 for headroom over each threshold, 30 for program position and 20 for preferred rules met (D-079).
- **Checking lenders** (`underwrite` on Hatchet, D-083): one parallel child per lender, retried 3 times. A lender that still fails shows "Try again" without holding up the others. A new check cancels one in progress. Follow-up answers start a check scoped to the lenders that read them, and `recheck-lender` re-checks requests when a lender publishes, using the policy diff (D-084).
- **Questions** (D-080, D-088): the forms ask only core questions, and the API and the forms check answers with the same rules (D-089). Extended questions are offered later, ranked: before a check, by how many lenders ask them; after one, by how many lenders' answers they could change.
- **Seed data** (`packages/db/seed-data/`): the field catalog, the industry and equipment taxonomies, and the 5 reviewed lender policies, so a fresh clone works without the PDFs or an OpenAI key (D-023, D-063).

## Demo data

`pnpm db:seed` ends with `pnpm seed:demo`, which adds three made-up businesses, each with a loan request already checked against the 5 lenders (D-091):

| Business | What it shows |
|---|---|
| Rivera Excavation | Eligible at 4 lenders. Advantage+ says no: its maximum is $75,000, and the request is $120,000 |
| Cedar Landscaping | No PayNet score: Apex and Falcon need more information, and PayNet tops "Answer more questions". Answering it decides both |
| Harbor Auto Repair | Credit score 600: not eligible at 4 lenders, with reasons. Citizens' Tier 3, which sets no credit-score minimum and asks for full financials, stays open |

The check runs the same `underwrite` steps in-process, so seeding doesn't need Hatchet. Seeding again leaves existing businesses alone.

## API

`pnpm api` serves the HTTP API on http://localhost:3001, with interactive OpenAPI docs at **http://localhost:3001/docs**. The routes, the error shape and a curl walk-through are in [docs/api.md](docs/api.md).

## Environment variables

Copy `.env.example` to `.env`. The defaults work with `pnpm infra:up`.

| Variable | Needed for | Default / notes |
|---|---|---|
| `DATABASE_URL` | Everything | The compose Postgres. Tests use the same server's `lender_match_test` database, recreated on every run |
| `HATCHET_CLIENT_TOKEN` | The worker and uploads | Filled in by `pnpm hatchet:token` |
| `HATCHET_CLIENT_TLS_STRATEGY`, `HATCHET_CLIENT_HOST_PORT` | The worker and uploads | `none`, `localhost:7077` for Hatchet Lite |
| `OPENAI_API_KEY` | Reading PDFs and checking new questions; `seed:embed`, `eval:extraction --live` | Not needed to seed, review, match or run the tests |
| `OPENAI_MODEL` | Reading PDFs | Optional; defaults to `gpt-6-luna` |
| `ENABLE_FAULT_INJECTION` | Demos only | `1` lets the submit route force a lender check to fail, to show retries |
| `STORAGE_DIR` | Uploads | `./storage` (gitignored, D-021) |
| `API_PORT` | The API | `3001` |

## Extraction quality

`pnpm eval:extraction` scores each lender's latest extraction against its reviewed seed policy, rule by rule (D-071). On the 5 sample lenders:

| Lender | Reviewed rules | Extracted | Exact | Precision | Recall |
|---|---|---|---|---|---|
| Advantage+ Financing | 23 | 17 | 17 | 100% | 74% |
| Apex Commercial Capital | 57 | 48 | 44 | 92% | 77% |
| Citizens Bank | 52 | 31 | 26 | 84% | 50% |
| Falcon Equipment Finance | 23 | 19 | 15 | 79% | 65% |
| Stearns Bank | 30 | 27 | 23 | 85% | 77% |
| **All lenders** | **185** | **142** | **125** | **88%** | **68%** |

Most of the missing recall is rules the reviewer added: Citizens' seven term tables, which the model left out, and the new questions created while deciding on sentences. "Exact" means the same program, field, operator, value, condition and strictness.

## Repository layout

```
apps/
  api/          Fastify HTTP API: routes only
  worker/       Hatchet worker process
  web/          React app: landing page, lender portal, business portal (Vite, Tailwind, shadcn/ui)
packages/
  core/         Policy schema, answer rules and the pure matching engine, with no I/O
  ingestion/    PDF → draft policy; the only module that calls an LLM
  db/           Drizzle schema, migrations, seeds
  workflows/    Hatchet workflows (ingest-policy, underwrite, recheck-lender) and the demo seed
docker/                Container init scripts
.data/                 Local only, gitignored: lender PDFs and their extracted text
```

## Sample lender PDFs (local only)

The 5 lender PDFs aren't committed, because they're real lender documents with contact details. The app and its tests run from the committed seed policies without them. To run live PDF ingestion or the extraction evaluation, put them here:

```
.data/sample-pdfs/          the original PDFs
.data/lender_guidelines/    a cleaned-up text of each PDF (used to check quotes and extraction results)
.data/extracted/            the PDFs' own page text, kept for tables that the cleaned-up text rebuilt
```

## Scripts

| Command | What it does |
|---|---|
| `pnpm quickstart` | First run in one command: install, `.env`, Postgres and Hatchet, Hatchet token, migrations and seed data. Safe to run again |
| `pnpm check` | Lint, typecheck and run the tests |
| `pnpm test` / `pnpm test:watch` | Vitest: unit tests, plus database tests against a throwaway `lender_match_test` database that's recreated and migrated on every run |
| `pnpm db:generate` | Generate a migration after changing `packages/db/src/schema/` |
| `pnpm db:migrate` | Apply migrations to the app database |
| `pnpm db:seed` | Load the field catalog, taxonomies and committed search vectors, then publish the 5 reviewed lender policies, all from `packages/db/seed-data/` (no OpenAI key needed), then run `seed:demo`. Seeding again changes nothing unless a seed file changed |
| `pnpm db:seed:fields` | Refresh only the questions (with their validation), the industry and equipment codes and the search vectors from the seed files. Use it after changing `field-definitions.json`, `industries.json` or `equipment-types.json`: it never touches lender policies or businesses, so a policy you've edited and published stays as it is |
| `pnpm seed:demo` | Add the 3 demo businesses and check their loan requests against every published lender, in-process (no Hatchet needed). Businesses that already exist are left alone |
| `pnpm db:export-lender <slug> <guideline-file.md>` | Write a lender's published policy to `packages/db/seed-data/lenders/<slug>.json`, after reviewing it in the app (D-063) |
| `pnpm seed:embed` | Regenerate `packages/db/seed-data/embeddings.json` after changing seed labels, descriptions, synonyms or questions (needs `OPENAI_API_KEY`; a test fails until it's run) |
| `pnpm extract <file.pdf> [--expected key.json]` | Extract one policy end to end, outside Hatchet: store the PDF, run the model with lookup tools, check the result, save it under `.data/extractions/`, and score it against an answer key if given. Options: `--lender`, `--model`, `--effort` |
| `pnpm ingest <file.pdf> [--lender "Name"] [--fail-once step]` | Upload a PDF (filed under the named lender, created if new) and run the `ingest-policy` workflow on the running worker, printing each status until the draft is saved. `--fail-once extract-text\|llm-extract\|read-back` makes that step fail once, to show a retry in the dashboard |
| `pnpm eval:extraction [--live]` | Per-rule precision and recall for each lender, against the reviewed seed policies. Scores each lender's latest stored run, with no model calls; `--live` reads the PDFs in `.data/sample-pdfs/` again (needs `OPENAI_API_KEY`) |
| `pnpm review:text` | Store the sample PDFs and compare their extracted page text with `.data/lender_guidelines/` (local only; needs `.data/`) |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc` in every package |
| `pnpm infra:up` / `pnpm infra:down` | Start or stop Postgres and Hatchet Lite |
| `pnpm hatchet:token` | Create a Hatchet API token and write it into `.env` |
| `pnpm dev` | Start the API, the worker and the web app together (run `pnpm infra:up` first) |
| `pnpm web` | Run the web app on port 5173; it talks to the API through `/api` |
| `pnpm api` | Run the HTTP API on port 3001, with OpenAPI docs at `/docs`. See [docs/api.md](docs/api.md) |
| `pnpm worker` | Run the Hatchet worker (reloads on code changes). See [docs/hatchet.md](docs/hatchet.md) |
