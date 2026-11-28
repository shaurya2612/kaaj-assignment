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

Every entry needs a **Why** and a **Source**. Don't rewrite past entries. To reverse a decision, add a new entry that says "Supersedes D-###".

Not decision-log material: naming, formatting, refactors that don't change behavior, and choosing a library for a small task.

### Lender policy accuracy
- Every rule in the system must trace back to a line in `.data/lender_guidelines/`. Don't invent thresholds.
- If a rule is ambiguous, pick a reading, log it in DECISIONS.md, and add a test for it.

### Testing
- Matching logic must have tests. When you change a rule or how it is evaluated, update the tests in the same change.

<!-- Sections below to be filled in once the stack and setup are decided: Stack, Repo layout, Commands, Conventions. -->
