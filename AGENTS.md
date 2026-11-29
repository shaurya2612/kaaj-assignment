# AGENTS.md

These instructions apply to **any** AI coding agent or person working in this repo. The project is built with several different AI tools, so it doesn't depend on any one vendor.

## Project

A take-home assignment for Kaaj: a **lender matching platform**. It turns equipment-finance lender credit policies, which arrive as PDFs, into structured, editable rules, then checks loan applications against them. For each lender it returns whether the application is eligible, the best program or tier, the reason for each criterion passing or failing, and a fit score from 0 to 100.

## Read these first

| File | What it is |
|---|---|
| `.agent-context/assignment-brief.md` | The original assignment brief. |
| `.agent-context/milestones/M<n>-<name>.md` | One file per milestone: goal, scope, done-when criteria, build order. Agreed with the user before code is written. Work toward the current one. |
| `DECISIONS.md` | Every high-level design and business-logic decision. A required deliverable. |
| `.data/lender_guidelines/*.md` | Text extracted from the 5 lender PDFs (originals are in `.data/sample-pdfs/`). The ground truth for policy rules. `.data/` is gitignored (D-023). |

`.agent-context/` holds planning material. It is **local to this machine and gitignored**, so it never ships with the repo. Anything a reviewer of the repo needs to see, such as design rationale, goes in `DECISIONS.md`, the README or `docs/`.

## Rules

### Vendor neutrality
- Put shared agent knowledge only in plain Markdown: this file, `.agent-context/`, `docs/` and `DECISIONS.md`.
- Don't create files that only one tool reads (such as `CLAUDE.md`, `.cursorrules` or `.github/copilot-instructions.md`) to hold project knowledge. If a tool needs its own file, it must only point back here.

### Decision log (DECISIONS.md)
Whenever you make or change a decision in **high-level design or business logic**, add an entry to `DECISIONS.md` §4 **in the same change**, using the format given there. This includes:
- architecture, or where responsibilities sit between components
- the policy schema or how rules are represented
- matching semantics: eligibility, how missing data is treated, choosing a program or tier, fit-score formula
- how you interpreted any lender rule that is ambiguous, conditional or approximated (always cite the lender file and section)
- workflow or orchestration design (steps, parallelism, retries)
- API contracts, and important UX behavior
- anything dropped or simplified

Also keep DECISIONS.md §1–3 up to date. The brief requires those sections:
1. which lender requirements were prioritized
2. simplifications made and why
3. what we'd add with more time

Every entry needs a **Why** and a **Source**. Don't change what a past entry decided. To reverse a decision, add a new entry that says "Supersedes D-###". Wording-only fixes are fine, such as removing references to local planning notes.

Not decision-log material: naming, formatting, refactors that don't change behavior, and choosing a library for a small task.

### Lender policy accuracy
- Every rule in the system must trace back to a line in `.data/lender_guidelines/`. Don't invent thresholds.
- If a rule is ambiguous, pick a reading, log it in DECISIONS.md, and add a test for it.

### Drafts stay inside themselves
Nothing written while a policy is a draft may change what anyone else sees: other lenders' extractions, other drafts, applicants, or the matcher. Write to the draft's version, or mark shared data provisional until the version is published (DECISIONS.md D-056). Applicant-facing features and matching read only published versions and active fields.

### Code standards
- **Source files stay at or under 100 lines of code.** Comments and blank lines don't count. ESLint (`max-lines`) enforces this, so `pnpm lint` fails on a bigger file. **Test files are exempt** and can be as long as they need to be.
- **One responsibility per file.** When a module grows past the limit, split it by responsibility into a folder with an `index.ts` that re-exports the parts (e.g. `jsonlogic/check.ts`, `vars.ts`, `evaluate.ts`; `db/src/schema/` with one file per table group). Don't split arbitrarily just to get under the limit.
- **Write testable code.** Prefer small pure functions, keep I/O (database, network, LLM) at the edges, and pass dependencies in rather than reaching for globals.
- **A Zod schema and its type share one name, with no `Schema` suffix:** `export const Rule = z.object(…)` and `export type Rule = z.output<typeof Rule>`. Add `RuleInput` (`z.input`) when callers need the pre-default shape.
- Run `pnpm check` before finishing any change. It runs lint, typecheck and the tests.

### Testing
- Matching logic must have tests. When you change a rule or how it is evaluated, update the tests in the same change.
- **Every source file with logic (a function, arrow function or class) has a test file in a `__tests__` folder next to it, with the same name.** Files that only hold types, constants, re-exports or setup calls don't need one.

  | Source | Test | When |
  |---|---|---|
  | `fields/taxonomy.ts` | `fields/__tests__/taxonomy.test.ts` | unit test, no external services |
  | `src/schema.ts` | `src/__tests__/schema.db.test.ts` | needs Postgres (runs against `lender_match_test`) |
  | `components/RuleRow.tsx` | `components/__tests__/RuleRow.test.tsx` | React component |

- Name each top-level `describe()` after the module or exported function it tests, e.g. `describe('lenderFieldImpact', …)`.
- Don't test two source files from one test file. Shared fixtures and helpers go in the package's `test/` folder.
- Code, comments and committed docs (including DECISIONS.md) must not mention planning notes outside the repo (milestone or step numbers). Point to DECISIONS.md entries (`D-0xx`) or describe the behaviour instead.

<!-- Sections below to be filled in once the stack and setup are decided: Stack, Repo layout, Commands, Conventions. -->

### Web app (`apps/web`)
- **Users are not technical.** Reviewers are credit and operations staff. Everything on screen uses plain words: a **policy rule** (what the system checks, with a strictness pill such as Required or Preferred) and the **sentence from the policy** (the lender's quoted words) are always labelled as such, never operators or JSON; "Reading the policy", not "extracting". Each tab and card section says in one line what it is (D-057). Errors say what happened and what to do next. Raw technical text (error strings, ids, field keys) only goes under a collapsed "Details for support". See DECISIONS.md D-052 and D-057.
- **Use shadcn/ui** for any control or surface it provides (Button, Badge, Card, Alert, Dialog, Popover, Command, ToggleGroup, Tabs, Table…). Add components with `pnpm dlx shadcn@latest add <name> -y` from `apps/web`; the CLI currently imports `cn` from a wrong `"cn"` package, so repoint it to `@/lib/utils` and remove `cn` from `package.json` if it gets added. Generated files in `src/components/ui/` stay as generated and are exempt from `max-lines`. Build custom pieces from the same tokens.
- **Both themes.** Colours come only from the tokens in `src/index.css` (`bg-background`, `text-muted-foreground`, `text-flag`…), never raw hex in components. Amber (`flag`) is only for things needing the reviewer's attention; red (`destructive`) only for failures.
- **Check screens in a real browser** in light and dark with Playwright (installed in `apps/web`; a small script calling `chromium.launch()` and `page.screenshot()` with `colorScheme: 'light' | 'dark'`), and fix what looks wrong before finishing.
- **Tests:** components are tested with Testing Library in jsdom (the `web` Vitest project). Use `test/render.tsx` (`renderApp`, `stubApi`) for providers and a fake API.

### Git workflow
- Each piece of work goes on its own branch (`feature/<short-name>`), split into a few logical commits, then merged into `main` with `git merge --no-ff` so it shows as one group.
- Commit, merge and push only when the user asks. The repo is public on GitHub: never commit `.env`, `.data/`, `storage/` or `.agent-context/`.
