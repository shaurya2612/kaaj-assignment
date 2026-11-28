# Decisions

This file is a required deliverable (see the assignment brief). It records every high-level design and business-logic decision made on this project, whether by a person or an AI agent.

**Rules for adding entries:** see `AGENTS.md`, under "Decision log".

---

## 1. Lender requirements prioritized

Which criteria from the lender PDFs we model, and why. Sources are in `.data/lender_guidelines/` (local only, D-023).

**Priority key:** P0 means named in the brief and present in most PDFs, so it's a core field that every extraction is checked for (D-013). P1 means used by several lenders. P2 means specific to one lender, so it's an extended field asked only when needed (D-012, D-015).

| Requirement | Lenders | Priority | Modeled as | Notes |
|---|---|---|---|---|
| Guarantor credit score (FICO) minimum | All 5 | P0 | `min` on `guarantor.fico`, per program/tier | Citizens uses TransUnion and Advantage+ uses FICO v5 (Equifax). Whether to treat these as one field is an open question. |
| PayNet minimum | Stearns, Apex, Falcon | P0 | `min` on `credit.paynet`; missing gives UNKNOWN, or switches to the lender's fallback tier (Stearns "If no Paynet") | |
| Minimum time in business | Stearns, Apex, Citizens, Falcon | P0 | `min` on `business.years_in_business` | Apex Medical uses *time licensed* instead (P2 field). |
| Min/max loan amount | All 5 | P0 | `min` / `max` / `between` on `loan.amount`, per program or amount band | Includes app-only caps (Apex, Citizens, Falcon). |
| Geographic restrictions | Apex, Citizens | P0 | `not_in` on `business.state` (and `dealer.state` for Citizens) | |
| Industry exclusions | Stearns, Apex, Citizens, Advantage+, Falcon (trucking overlay) | P0 | `not_in` / `in` on `business.industry` using the curated taxonomy (D-017) | |
| Equipment type | Apex, Citizens | P0 | `not_in` / `in` on `equipment.type` using the taxonomy | |
| Equipment age / mileage | Apex, Citizens, Falcon | P1 | `max` on derived `equipment.age_years` and `equipment.mileage`; Citizens' term matrices use `lookup` | |
| Loan term | Apex, Advantage+, Citizens | P1 | `between` / `max` on `loan.term_months`; Citizens uses `lookup` by equipment class and year/mileage | |
| Bankruptcy and other derogatory items | Stearns, Advantage+, Citizens, Falcon | P1 | `min_or_none` on years since discharge; `is_false` on judgments, liens, foreclosures, repossessions, collections | |
| Comparable credit | Stearns, Apex, Falcon, Advantage+ | P1 | `ratio_min` (comparable ÷ requested amount); Stearns' three alternatives use JSONLogic `expression` | |
| Startup / corp-only / trucking variants | Stearns, Apex, Advantage+, Citizens, Falcon | P1 | JSONLogic `applies_when` on rules and programs (D-011) | |
| Private party / sale-leaseback / refinance | Apex, Citizens, Falcon | P1 | `is_false` (hard), or `pricing` for Falcon | |
| US citizenship | Advantage+, Citizens | P1 | `is_true` on `guarantor.us_citizen` | |
| Required documents (app-only limits, bank statements, full financials) | Apex, Citizens, Falcon, Advantage+ | P1 | `doc_requirement` severity: listed on the result, never a reject | |
| Pricing adjustments | Falcon, Apex | P2 | `pricing` severity: recorded, never affects eligibility | |
| Lender-specific checks (revolving available %, years licensed, fleet size, CDL, homeownership, years at residence, industry experience, trade history, down payment, soft costs) | One or two lenders each | P2 | Extended fields in `field_definitions`, asked as follow-up questions (D-015) | |
| Subjective conditions (underwriting call, "lender discretion", insurance terms) | Various | — | `manual_check` rule or a stored unmapped clause; shown on the result, never evaluated | |

## 2. Simplifications made and why

| Simplification | Why | Impact / risk |
|---|---|---|
| One LLM call per PDF; no section splitting | The sample PDFs are 1–3 pages, and splitting breaks context that crosses sections (D-006) | Long credit manuals (20+ pages) will extract less well until splitting is added |
| No separate OCR step | A multimodal model reads page images directly (D-006) | Exact-quote checks are weaker on image-only PDFs, which have no text layer |
| Matching never uses an LLM | Eligibility must be deterministic, testable and explainable (D-018) | Clauses we can't model become manual checks, not automated decisions |
| Pricing is recorded, not quoted | The brief asks for eligibility and fit; rate quoting is out of scope | No rate is shown on the result beyond the program's rate note |
| Unmapped clauses aren't evaluated | Extraction can't safely invent logic; a reviewer has to promote a clause to a field and rule (D-014) | Until promoted, they appear as "not evaluated by the system" |
| Per-lender fan-out even though one evaluation takes milliseconds | Demonstrates Hatchet parallelism and retries as the brief asks, and isolates failures per lender (D-004) | The retries mainly protect the database reads and writes around the pure engine |

## 3. What we would add with more time

- Split long policy documents into sections, extract each one in parallel, and merge with de-duplication.
- Embedding search (`pgvector`) to suggest taxonomy codes for applicant free text and for reviewers. Suggestions only; never used for matching (D-017).
- A visual builder for JSONLogic expressions, so reviewers don't edit raw JSON.
- Test extraction on lender PDFs it hasn't seen, beyond the 5 hand-labelled ones.
- Move PDF storage to S3 or another object store, behind the existing storage interface (D-021). Supabase is one option: its hosted Postgres works with Drizzle by changing `DATABASE_URL`, and Supabase Storage can serve as the object store.
- Data enrichment so fewer questions are asked: credit bureau, PayNet, business registry and bank connections, filling the fields marked `enrichableFrom` (D-030).
- A NAICS crosswalk: give each industry code the NAICS prefixes it covers (e.g. `otr_trucking` → 484121, 484122), so an industry returned by a business-registry or KYB lookup fills `business.industry` and the applicant only confirms it. NAICS stays a lookup aid; lender rules and matching keep our own codes, because lenders don't write in NAICS and some of their categories (cannabis, "Fad Medical", vocational trucks) have no clean NAICS code (D-017).
- Rank fields by how often they actually decided outcomes in real match runs, not just how often lenders check them (D-031).
- Rebuild table grids from the PDF's text positions (pdf.js gives x/y for every piece of text), and check that each table value the LLM extracts sits in the cell named by its row and column labels. This would catch a value placed in the wrong row or column, which today only the reviewer catches (D-035). Add OCR for scanned pages, and optionally a commercial layout parser (Azure Document Intelligence, Reducto) behind the same interface.
- Lookups whose output feeds other rules, like GoRules decision-table outputs (e.g. Falcon's app-only limit by industry), and `contains_any` / `excludes_all` once a field can hold several values (D-029).
- Learn fit-score weights from funded-deal outcomes. The current score measures policy fit, not the probability of approval.

## 4. Decision log

Newest first. Each entry uses this format:

```
### D-### — <short title>  (YYYY-MM-DD)
- **Area:** architecture | policy-model | matching | workflow | api | ui | data | process
- **Decision:** what we chose.
- **Alternatives considered:** what we didn't choose.
- **Why:** the reasoning, including any lender or brief text it rests on.
- **Consequences:** what it makes easy or hard; follow-ups.
- **Source:** user direction | discussion | lender PDF (file + section) | brief | implementation finding
```

### D-035 — Uploads are stored by content hash; page text is for checking quotes, not for extraction  (2026-11-28)
- **Area:** architecture / data
- **Decision:**
  - **Storage key.** A PDF is stored under `policies/<sha256>.pdf`, its content hash. Writes go to a temporary file first and are then renamed into place, so a half-written file is never visible.
  - **Duplicates.** Uploading the same bytes again returns the existing `policy_documents` row instead of storing a second copy, even under a different filename. If two identical uploads race, the unique constraint decides and both callers get the winning row. A duplicate upload still starts a **new extraction run**, so re-uploading a PDF produces a new draft that can be compared with the published version.
  - **Page text.** Text is extracted per page with `unpdf` (pdf.js) and stored in `policy_documents.pages`. Layout is not reconstructed.
  - **Database access.** `packages/ingestion` reaches the database only through a `DocumentRepo` interface. `packages/db` implements it with `createDocumentRepo`, and tests use an in-memory fake.
- **Alternatives considered:** storage keys from the filename or a random id; rejecting duplicate uploads; layout-aware text extraction to rebuild tables.
- **Why:**
  - **Content hashing** makes "same file?" a lookup and writing idempotent, and the filename lenders use isn't stable.
  - **Measured against `.data/lender_guidelines/`:**
    - Advantage+, Apex and Stearns match 100% of words on every page.
    - Falcon matches 99%. The only difference is a typo in the guideline file itself.
    - Citizens pages 2–3 match 100%. Its page 1, with three tables side by side, keeps every word but interleaves the columns, and puts the headings after the numbers.

    So the text is reliable for quote checks (D-007) and for display, but not for reading tables. The LLM reads the PDF file itself (D-006).
  - **The injected repo** keeps ingestion free of database code and testable without Postgres (AGENTS.md "Write testable code").
- **Consequences:** Extraction is checked by comparing two readings. The LLM reads the PDF (page images plus text) and understands the structure. The stored page text is an exact copy of the PDF's characters, with nothing guessed. Each quote must be found on its cited page, and each number in a rule must be in its quote (D-007). That catches misread digits and invented values. A value placed in the wrong row or column of a table is left to the reviewer (§3). Quote checks on table cells should match loosely, because cell text can be out of order. `pnpm review:text` reruns this comparison and writes the extracted text to `.data/extracted/`.
- **Source:** implementation finding; D-021

### D-033 — How lender terms are placed in the starting taxonomies  (2026-11-28)
- **Area:** data / policy-model
- **Decision:** The starting industry list (37 codes) and equipment list (42 codes) in `packages/db/seed-data/` cover every industry and equipment term in the 5 guideline files. Each entry cites the quotes it comes from. These placements are interpretations:
  - **Dump trucks sit under vocational trucks.** So Apex A+ "Vocational Trucks" covers them, while Citizens' "Class 8 Truck Terms (excludes dump)" stays a separate code (`class_8_truck`).
  - **CDL flags** (`requiresCdl`) are set on Class 8 trucks, dump trucks and Class 8 trailers, including reefers, because they're pulled by a CDL tractor. They are not set on medium- or light-duty trucks.
  - **Titled flags** (`isTitled`) are set on trucks, trailers, electric vehicles, aircraft and boats.
  - **Aesthetics and med spas sit under personal care, not healthcare.** So Apex's eligible "Medical/Dental/Veterinarian" doesn't take in Stearns' excluded "Aesthetic".
  - **Compound terms map to several codes.** Stearns' "Beauty/Tanning Salons" becomes `beauty_salon` and `tanning_salon`. A synonym is never shared by two codes.
  - **Grouping nodes and fallbacks.** Codes like `transportation`, `trucks` and `other` have no source quote; they exist only to group codes or catch anything unlisted.
  - **Undefined classes stay undefined.** Citizens' heavy, medium and light construction classes, and Apex's "Fad Medical", get codes, but the PDFs don't define them, so the applicant or a reviewer has to choose.
- **Alternatives considered:** a flat list with no parents; flags inferred by the LLM at match time.
- **Why:** Matching compares codes and their parents (D-017), so where a term sits in the tree decides which lender rules apply to it.
- **Consequences:** A test checks that every quote appears in its guideline file. It runs only where `.data/` is present, because the files are gitignored (D-023). The placements above are tested in `starting-data.test.ts`.
- **Source:** lender PDFs (`apex_commercial_capital.md` p1–2, `citizens_bank.md` p1–2, `stearns_bank.md` Restrictions, `falcon_equipment_finance.md`); discussion

### D-032 — Starting field catalog: bankruptcy as a yes/no plus a date, and a derived titled-asset flag  (2026-11-28)
- **Area:** data / matching
- **Decision:** Amends D-022 and D-024. The starting catalog in `packages/db/seed-data/field-definitions.json` has 23 asked core fields and 8 derived ones, and every entry cites the guideline quotes it comes from. Two additions:
  - **`guarantor.has_bankruptcy`** (core, yes/no) comes before `guarantor.bankruptcy_discharge_date`. The date is asked only when the answer is yes (`ask_when`, D-025). It means discharged *or* dismissed, and it's left blank if the case is still open.
  - **`equipment.is_titled`** (derived from the equipment type's flag).

  D-022's "21 core fields" was a miscount: its own list had 23.
- **Alternatives considered:** a discharge date alone, where blank means "never filed".
- **Why:**
  - With a date alone, a blank answer can't tell "never filed" from "didn't answer". The first should pass, the second should be UNKNOWN. Advantage+ needs "never" (`advantage_plus_financing.md`: "Do you finance bankruptcies? … No"); Stearns, Citizens and Falcon need the date.
  - `equipment.is_titled` is needed for Falcon's "Titled assets + 0.50%" pricing and for Citizens' "Private Party Transactions on non-titled equipment is not offered", a hard rule (`citizens_bank.md` p2).
- **Consequences:** Rules on years since bankruptcy apply only when `has_bankruptcy` is true. A still-open bankruptcy leaves the date blank, so those rules return UNKNOWN and go to follow-up or manual review.
- **Source:** lender PDFs as cited; discussion

### D-031 — Rank fields by matching impact to keep sign-up short  (2026-11-28)
- **Area:** matching / ui
- **Decision:** `fieldImpact` in `packages/core/src/policy/field-impact.ts` ranks fields by how decisive they are across published lenders. Sign-up asks the top `profile` fields; everything else becomes a follow-up question (D-015).
  - **Per lender** (`lenderFieldImpact`): a field takes its highest weight across its uses, capped at 1, so 20 FICO rules still count as one lender. Weights:
    - a lender-wide hard rule counts 1;
    - a hard rule in some programs counts the share of programs it gates;
    - fields in a rule's `applies_when` count like that rule; fields in a program's `applies_when` gate that program;
    - soft rules count 0.25, document and pricing rules 0.1, manual checks 0.
  - **Across lenders** (`rankFieldImpact`): derived fields pass their weight to the input fields they're computed from (`equipment.age_years` → `equipment.year`), recapped at 1 per lender, then summed. Sorted by score, then hard-rule count, then core before extended.
  - **Cost:** each lender's summary is computed when a version is published, in O(rules in that policy), and stored on `policy_versions.field_impact`. Published versions never change, so it can't go stale. Ranking adds up the summaries, so it grows with lenders × fields per lender, not with rules, and can be cached by the set of published version IDs.
- **Alternatives considered:** a hand-picked sign-up list; recomputing from every rule each time (O(all rules)); a running total per field, which is fragile under re-publishing; ranking by how often a field actually decided outcomes, which needs match history (§3).
- **Why:** The goal is the fewest sign-up questions with the most matching impact. Computing the ranking from the policies means it updates itself when a lender is added or changed.
- **Consequences:** It measures how often lenders *check* a field, not how often it *decides* an outcome. The sign-up threshold is a setting. Tested in `field-impact.test.ts`.
- **Source:** user direction; discussion

### D-030 — Fields record their scope and where they could be fetched  (2026-11-28)
- **Area:** data / ui
- **Decision:** Amends D-012. Each asked field has a `scope`:
  - `profile` fields describe the business and guarantor. They're asked once at sign-up and reused for every loan request.
  - `deal` fields describe one loan request (amount, term, equipment).

  Derived fields have no scope. Each field also lists `enrichableFrom` (`credit_bureau`, `paynet`, `business_registry`, `bank_data`, `document`), meaning where its value could be fetched instead of asked. No integrations are built; the list shows which questions will disappear once they exist.
- **Alternatives considered:** one flat application form per request; leaving enrichment out of the model.
- **Why:** Lending marketplaces keep forms short by fetching data (credit pulls, business registry lookups, bank connections) and by asking more only when needed (SBA Lender Match asks "a few relevant questions"). Separating profile from deal means a returning business answers only the deal questions.
- **Consequences:** Enforced by a CHECK constraint (asked fields need a scope; derived fields have none). The application tables, built with matching, split into a business profile and loan requests.
- **Source:** user direction (minimal sign-up questions); research on lending platforms (Lendflow, Lendio, SBA Lender Match)

### D-029 — Smaller operator set; `whenMissing` on every rule  (2026-11-28)
- **Area:** policy-model / matching
- **Decision:** Amends D-011 and D-026. Removes `ratio_min` and `min_or_none`. The checks are now `min`, `max`, `between`, `in`, `not_in`, `is_true`, `is_false`, `lookup` and `expression`, plus `require_docs`, `rate_adjustment` and `manual`.
  - **Ratios** become derived fields (e.g. `credit.comparable_ratio` with `min 0.7`) or an `expression` using the `ratio` function.
  - **Every rule has `whenMissing`:** `unknown` (default, D-016), `pass` or `fail`. "No bankruptcy in 7 years" is `min guarantor.years_since_bankruptcy 7` with `whenMissing: pass`. A required field can use `fail`.
  - These values are named outcomes rather than true/false, because there are three of them and `true` would be ambiguous on yes/no fields.
- **Alternatives considered:** keeping special-case operators for ratios and "pass if absent"; storing every rule as raw JSONLogic.
- **Why:** A comparison with rule engines (json-rules-engine, GoRules ZEN, Taktile) and the usual operator categories (comparison, sets, matrix lookup, aggregates, conditionals, ratios) showed:
  - every category is covered by these operators;
  - aggregates and ratios belong in derived fields, computed before rules run, as those engines do.

  New lender conditions add rows and fields, not operators.
- **Consequences:** When matching is built, the matcher can turn typed rules into JSONLogic so there's a single evaluator. The typed form stays for clear messages and fit-score headroom. Not yet covered: a lookup whose output feeds other rules, and `contains_any` for multi-value fields (§3).
- **Source:** user direction; research on rule engines

### D-028 — A missing field inside a deliberate null test isn't UNKNOWN  (2026-11-28)
- **Area:** matching
- **Decision:** When a JSONLogic condition or expression reads a field that's missing, the result is UNKNOWN (D-016), except for fields the expression **compares with null on purpose** (`==`/`!=` against `null`). For those, missing is the answer. This is detected automatically (`nullTestedVars` in `packages/core/src/jsonlogic/vars.ts`).
- **Alternatives considered:** a manual per-rule list of fields that may be missing; treating every missing field as UNKNOWN.
- **Why:** Stearns' "If no Paynet" tiers are written as `{"==": [{"var": "credit.paynet"}, null]}`. With no PayNet score, that condition must be true so the no-PayNet cutoffs apply, not UNKNOWN (`stearns_bank.md`, "If no Paynet").
- **Consequences:** Tested in `jsonlogic/__tests__/vars.test.ts`. Other fields in the same expression are still reported as missing.
- **Source:** lender PDF (`stearns_bank.md`); implementation finding

### D-027 — Derived fields are computed in code; the catalog only describes them  (2026-11-28)
- **Area:** policy-model / data
- **Decision:** Refines D-012. `field_definitions.tier` is `core`, `extended` or **`derived`**. For derived fields, `derived_from` is `{fields, description}`, recording which fields it's computed from and how in words, rather than a JSONLogic formula. The computation lives in the feature-derivation code, built with matching.
- **Alternatives considered:** a JSONLogic formula per derived field, as D-012 suggested.
- **Why:** The derived fields need date arithmetic against the run date (years in business from `business.start_date`, equipment age, years since bankruptcy) or taxonomy lookups (industry group, CDL-required equipment), which plain JSONLogic can't do. A third tier also makes "never ask this" explicit.
- **Consequences:** Adding a derived field needs code. Adding core or extended fields still doesn't.
- **Source:** implementation finding

### D-026 — Document, pricing and manual rules are their own operators, each tied to one severity  (2026-11-28)
- **Area:** policy-model
- **Decision:** Alongside the typed checks and `expression` (D-011), three operators carry the non-check severities. Each pairs with exactly one severity, enforced by Zod and by a database CHECK constraint:
  - `require_docs` with `doc_requirement`;
  - `rate_adjustment` with `pricing`;
  - `manual` with `manual_check`.

  Every other operator must be `hard` or `soft`. Their trigger goes in `applies_when`, for example `loan.amount > 200000` for Apex's financials requirement. Typed checks must name a field; `expression`, `require_docs` and `rate_adjustment` must not.

  Supporting rules:
  - `lookup` returns the maximum allowed value from the first matching row, and `max: null` means "not offered".
  - A rule's program must belong to the same policy version (a composite foreign key).
  - Renaming a field cascades to its rules, and deleting a field that's in use is blocked.
- **Alternatives considered:** letting any operator take any severity.
- **Why:** "Documents needed over $200K" or "+1.00% for private party" aren't pass/fail checks, so giving them their own shapes stops a pricing note from rejecting an application. It also keeps the matcher's handling of each severity simple.
- **Consequences:** Tested in `rule.test.ts` and `schema.db.test.ts`.
- **Source:** lender PDFs (`apex_commercial_capital.md` p1 app-only limits, `falcon_equipment_finance.md` buy-rate adjustments, `advantage_plus_financing.md` underwriting call); implementation finding

### D-025 — Fields can be asked conditionally (`ask_when`)  (2026-11-28)
- **Area:** data / ui
- **Decision:** `field_definitions` gets an optional `ask_when` JSONLogic condition over other fields. A field is asked on the form, or included in follow-up questions, only when its `ask_when` is true or absent. Examples: `equipment.mileage` only when the equipment type is in the vehicle group; `guarantor.has_cdl` only when the equipment needs a CDL; Advantage+'s startup security deposit only when the business is a startup. If a rule needs a field whose `ask_when` is false, the rule doesn't apply. That isn't UNKNOWN, because a truck's mileage can't matter for a forklift deal.
- **Alternatives considered:** asking every field always; hard-coding the show/hide logic in the form.
- **Why:** Lets commonly needed but context-specific fields be core without making the form long. The conditions are data like everything else, so a new lender's field can carry its own condition.
- **Consequences:** Adds the `ask_when` column, which is filled in for core fields in the starting field data. `ask_when` uses the same JSONLogic helpers and allow-list as rules (D-011). The application form and follow-up-question logic must evaluate it.
- **Source:** user direction; research on public lender criteria pages (mileage and CDL rules apply only to vehicle and trucking deals)

### D-024 — Store business start date; derive time in business and startup status  (2026-11-28)
- **Area:** data / matching
- **Decision:** Amends the core field list in D-022. The application stores `business.start_date` (core) instead of `years_in_business`. `business.years_in_business` becomes a derived field, computed as of the evaluation date, and `business.is_startup` becomes derived instead of entered, so it's no longer a core input. Lenders that define a startup threshold use `years_in_business` directly in their rules. Where a PDF says "start-up" without defining it, startup means **under 2 years in business**; this interpretation is logged here and gets a test.
- **Alternatives considered:** storing years in business as a number; a user-entered startup checkbox.
- **Why:** A stored number goes stale, while a start date doesn't. Lenders define startup differently: under 24 months at Crest Capital and North Mill (per the public sources checked), under 1 year at Five West, and undefined in Advantage+ (`advantage_plus_financing.md`, "700+ for Start-Ups") and Citizens (`citizens_bank.md` p2, "Start up Program"). A single checkbox can't represent that, and 2 years is the most common definition.
- **Consequences:** Feature derivation needs an "as of" date, which is the run date and is stored on the run, so results can be reproduced. The 2-year default is an approximation for Advantage+ and Citizens; it is listed in §5 so it can be revisited.
- **Source:** user direction; research on public lender criteria pages; lender PDFs as cited

### D-023 — Lender PDFs and their text stay local, not committed  (2026-11-28)
- **Area:** data
- **Decision:** The 5 lender PDFs and their extracted text live in a gitignored `.data/` folder: `.data/sample-pdfs/` and `.data/lender_guidelines/`. Paths written as `data/lender_guidelines/` in earlier entries (D-001) now mean `.data/lender_guidelines/`. What *is* committed: the reviewed seed policies (`packages/db/seed-data/<lender>.json`, holding rules with short source quotes but no contact details) and recorded LLM responses for tests. To run ingestion or the evaluation script, the README says to place the PDFs in `.data/sample-pdfs/`.
- **Alternatives considered:** committing them under `data/` and `sample-pdfs/`; keeping them in `.agent-context/`.
- **Why:** These are real lender documents, and they include named people's emails and phone numbers. They shouldn't be published in a public repo. `.agent-context/` is for planning notes, not app inputs.
- **Consequences:** A fresh clone runs the app and its tests from committed seed data, with no PDFs needed. Live ingestion and `pnpm eval:extraction` need the PDFs placed locally. Seed fixtures must not copy contact details into quotes.
- **Source:** user direction

### D-022 — Seed only core fields; extended fields come from the PDFs  (2026-11-28)
- **Area:** process / data
- **Decision:** The starting `field_definitions` hold only the 21 core fields (business: industry, state, years in business, annual revenue, startup flag; deal: has guarantor; guarantor: FICO, bankruptcy discharge date, judgments, foreclosures, repossessions, tax liens, collections in the last 3 years, US citizen; credit: PayNet, largest comparable credit, trade-line count; loan/equipment: amount, term, equipment type, equipment year, private party, sale-leaseback) and 5 derived fields (equipment age, comparable-credit ratio, years since bankruptcy, industry group, CDL-required equipment). Extended fields are created while reviewing the 5 seed lenders: the LLM proposes them from unmapped clauses, and the reviewer approves them or merges them into an existing field.
- **Alternatives considered:** pre-seeding all ~45 fields the 5 PDFs touch.
- **Why:** Tests the onboarding loop on real PDFs instead of a pre-filled list, and guarantees every extended field traces to an actual lender rule (AGENTS.md "Lender policy accuracy").
- **Consequences:** More review work during seeding, about 20 field approvals or merges. Field names proposed for different lenders must be merged (for example `industry_experience_years` for Advantage+ and Citizens). Falcon's credit rating (A–E) and Citizens' "total relationship" exposure are not modeled as fields (see §5).
- **Source:** user direction

### D-021 — PDFs stored on local disk for now  (2026-11-28)
- **Area:** architecture
- **Decision:** Uploaded PDFs are stored under `STORAGE_DIR` (default `./storage`, mounted into Docker), with the path recorded in `policy_documents.storage_path`. Storage sits behind a small interface (`read`, `write`, `exists`) so S3 can be swapped in later.
- **Alternatives considered:** storing the bytes in Postgres; S3 or MinIO from the start.
- **Why:** The simplest option for a local demo, and it keeps the database small.
- **Consequences:** Not suitable for several machines or production. S3 is listed in §3.
- **Source:** user direction

### D-020 — Flat, ranked programs; no separate tiers table  (2026-11-28)
- **Area:** policy-model
- **Decision:** Programs stay a flat list per policy version, each with a `rank` (1 is best) and an optional `applies_when`. A "tier", such as Stearns Tier 1–3 or Apex A+/A/B/C, is just a program. There is no `tiers` table and no rule overriding by `key`.
- **Alternatives considered:** a lender → program → tier hierarchy where a tier rule overrides a program rule with the same `key`.
- **Why:** The LLM has one less level to get right, there are no silent override failures from mismatched keys, and lender-wide rules (`program_id` NULL) already handle shared requirements.
- **Consequences:** A rule shared by some, but not all, programs is repeated on each of them, as with Apex's 50% revolving rule on A+, A and B. Display grouping, such as Apex "Standard" vs "Medical", can be added later as a label on programs. This resolves the open question in §5.
- **Source:** user direction

### D-019 — OpenAI for extraction  (2026-11-28)
- **Area:** process
- **Decision:** This resolves the provider question left open in D-006. Extraction uses the OpenAI **Responses API**:
  - the PDF is sent as an `input_file`; vision-capable models receive both the extracted text and an image of each page;
  - output uses **Structured Outputs** (strict JSON schema) generated from Zod with `zodTextFormat`;
  - the model name is set through `OPENAI_MODEL`, so it isn't hard-coded.

  Strict mode requires every property to be present, so the extraction schema uses `.nullable()` rather than `.optional()`. JSONLogic expressions are returned as strings and parsed in code (D-011). It is a separate, simpler schema than the stored rule model, and is mapped to it during normalization.
- **Alternatives considered:** Claude, Gemini.
- **Why:** User choice. OpenAI's PDF input matches the "whole PDF, checked against the text" approach in D-006.
- **Consequences:** `OPENAI_API_KEY` is needed for ingestion only. Seeds and matching work without it (D-008, D-018). Some reasoning models ignore `temperature`; reproducibility instead comes from recording the model and prompt version on every extraction run.
- **Source:** user direction

### D-018 — The LLM is used only in ingestion, never in matching  (2026-11-28)
- **Area:** architecture
- **Decision:** Eligibility, program selection and fit score are computed by a pure function in `packages/core`, `evaluate(features, policyVersion) → LenderMatch`, with no database, network or LLM calls. The LLM only drafts policies from PDFs and proposes new fields, and a person reviews both.
- **Alternatives considered:** asking an LLM to judge eligibility; using an LLM for fuzzy clauses at match time.
- **Why:** The brief grades "accuracy and clarity of eligibility decisions". A deterministic engine can be unit-tested and gives the same answer every time.
- **Consequences:** The matching engine doesn't need an API key. Clauses that can't be modeled become manual checks.
- **Source:** discussion

### D-017 — Curated taxonomy for industries and equipment; embeddings never decide a match  (2026-11-28)
- **Area:** policy-model
- **Decision:** Keep our own taxonomy tables for industries and equipment types, with a code, label, parent (for example Trucking → OTR, Vocational) and synonyms. During extraction the LLM gets the whole taxonomy and returns codes. Code then checks that each code exists, unmapped terms are flagged for review, and each confirmed mapping is saved as a synonym. Matching compares exact codes, using the parent/child links.
- **Alternatives considered:** NAICS codes; free text with fuzzy matching; vector-embedding similarity at match time.
- **Why:** Apex excludes "Trucking (Local & Long Haul)" but lists "Vocational Trucks" as eligible for A+. Those terms embed close together, but they mean opposite things for this lender. Terms like "OTR", "MSBs" and "Fad Medical" have no clean NAICS code. A similarity cutoff can't be defended or tested. (`apex_commercial_capital.md` p1–2, `stearns_bank.md` Restrictions)
- **Consequences:** Someone has to maintain the taxonomy. Embeddings may be added later, but only to suggest codes (§3).
- **Source:** discussion

### D-016 — Missing data gives UNKNOWN, not a fail  (2026-11-28)
- **Area:** matching
- **Decision:** A rule evaluates to PASS, FAIL or UNKNOWN. If the lender defines a fallback for missing data (Stearns' "If no Paynet" tiers), `applies_when` sends the deal to it. Otherwise a missing field gives UNKNOWN. A lender with no hard FAILs but at least one hard UNKNOWN is **needs review** and lists the fields it needs. Soft UNKNOWNs don't change the status.
- **Alternatives considered:** treating missing data as a fail; making every field required.
- **Why:** Avoids misleading rejections such as "PayNet 0 is below 685", and keeps the main form short. Follow-up questions (D-015) depend on it.
- **Consequences:** Results have three states, which the UI and fit score must handle.
- **Source:** discussion

### D-015 — Follow-up questions for a chosen lender  (2026-11-28)
- **Area:** matching / ui
- **Decision:** The first match uses core fields only. When a user is interested in a lender, `GET /applications/:id/lenders/:lenderId/questions` works out what to ask:
  1. Drop programs that have already hard-failed.
  2. Ask first for fields used in unresolved `applies_when` conditions.
  3. Add the fields of rules that returned UNKNOWN, minus anything already answered.
  4. Order by the best program each answer could unlock, with hard rules before soft ones.
  5. Render each question from `field_definitions`. The text is fixed, with no LLM at runtime.

  Answers are saved through `POST /applications/:id/answers`, which starts an underwriting run for that lender only. A combined view orders questions by how many lenders each one affects.
- **Alternatives considered:** one long form with every possible field; LLM-generated questions at runtime.
- **Why:** Lender-specific requirements, such as Apex's "50% revolving available" or Citizens' "5 years at current residence", only matter to applicants pursuing that lender. Asking them up front makes the form long for everyone.
- **Consequences:** Built together with matching. It depends on D-012 and D-016.
- **Source:** user direction (asking applicants about lender-specific checks later) and discussion (the algorithm)

### D-014 — Unmapped clauses become fields, manual checks or notes  (2026-11-28)
- **Area:** process
- **Decision:** Every clause the extractor can't map to an existing field and operator is saved in `unmapped_clauses` with its page and quote. In review, each one is resolved as either:
  - a **new extended field** plus a rule. The LLM proposes the key, label, question, input type and validation; the reviewer edits it, or merges it into an existing field to avoid duplicates; or
  - a **`manual_check`** rule or note, shown on match results as "not evaluated by the system".
- **Alternatives considered:** dropping clauses that can't be mapped; treating each one as a backlog item for a new rule type in code.
- **Why:** New lenders bring new requirements. This handles most of them at runtime, as data, without code changes.
- **Consequences:** Code is needed only when the logic itself is new and JSONLogic can't express it.
- **Source:** discussion

### D-013 — Core-field checklist during extraction  (2026-11-28)
- **Area:** process
- **Decision:** After each extraction, the validator produces a checklist of every core field. Each field is marked as having a rule, not mentioned, or ambiguous. For any field not mentioned, the reviewer confirms either "lender doesn't require this" or "extraction missed it".
- **Alternatives considered:** reviewing only the rules that were extracted.
- **Why:** Not every PDF covers every core field; Advantage+ and Citizens have no PayNet rule. The checklist catches rules that were silently missed, which plain rule-by-rule review can't.
- **Consequences:** Core means "checked in every PDF", not "present in every PDF".
- **Source:** user direction (priority fields in every PDF) and discussion

### D-012 — A field registry that doubles as the question catalog  (2026-11-28)
- **Area:** policy-model / data
- **Decision:** `field_definitions` is the single list of every field a rule can reference. Columns: `key`, `label`, `question`, `help_text`, `input_type`, `unit`, `options_source`, `validation`, `tier` (`core` | `extended`), `group_key`, `derived_from` (JSONLogic for computed fields such as `equipment.age_years`) and `created_from_document_id`.
  - `rules.field` must reference a row in this table.
  - The LLM extraction schema is **built at runtime** from these rows, not from a hard-coded enum.
  - Core fields are typed columns on the application tables. Extended fields' answers go in `application_field_values (application_id, field_key, value, source, answered_at)`.
- **Alternatives considered:** a field enum in code, which needs a deploy for every new field; new columns for each new field, which needs a migration.
- **Why:** Adding a new kind of lender check should mean adding a field row and a rule row, and the field is then automatically askable. That is the extensibility the brief grades.
- **Consequences:** Feature derivation merges typed columns and the extended answers into one flat map. Rendering the form from the registry is built with the application form.
- **Source:** user direction (priority fields plus questions asked later) and discussion; it also adopts the `field_definitions` idea from a shared architecture draft

### D-011 — Typed operators, with JSONLogic for conditions and as a fallback  (2026-11-28)
- **Area:** policy-model
- **Decision:**
  - **Main path:** typed operators: `min`, `max`, `between`, `in`, `not_in`, `is_true`, `is_false`, `min_or_none`, `ratio_min`, `lookup`.
  - **`applies_when`** on every rule and program is a **JSONLogic** condition.
  - **Fallback:** an **`expression`** operator holds a JSONLogic check for rules the typed operators can't express, such as Falcon's app-only limit by industry with +$100K for clean history, or Citizens' "CDL for 5 years if trucking, else 5 years of industry experience". Expression rules need a hand-written message and don't contribute headroom to the fit score.
  - **Missing values:** before evaluating, code collects every `var` in the expression; if any is missing, the result is UNKNOWN.
  - **Allowed fields:** every `var` must exist in `field_definitions`.
  - **Custom functions** (`years_since`, `ratio`) are registered once in code.
  - **LLM output:** the LLM emits expressions as strings, which code parses, checks and flags for review.
- **Alternatives considered:** typed operators only; JSONLogic for every rule; CEL or other expression languages.
- **Why:** Typed operators give precise failure messages ("FICO 712 is below 725"), headroom for scoring, simple editing forms and accurate extraction. JSONLogic is plain JSON, safe (nothing in a rule can execute code), fits JSONB, and covers the conditional and compound rules in the 5 PDFs.
- **Consequences:** JSONLogic expressions are edited as JSON for now; a visual builder is in §3. The library choice (`json-logic-js` or `json-logic-engine`) will be settled when we build it.
- **Source:** user direction (asked for JSONLogic) and discussion; lender PDFs: `falcon_equipment_finance.md` (app-only bullets), `citizens_bank.md` p2 (Start up Program), `stearns_bank.md` (If no Paynet / If Corp only)

### D-010 — Versioned, immutable policies  (2026-11-28)
- **Area:** policy-model
- **Decision:** Each lender has `policy_versions` with status `draft`, `published` or `archived`. A published version can't be edited, so any change creates a new draft. Match results record the `policy_version_id` they were evaluated against. Re-uploading a lender's PDF creates a new draft, which is shown as a diff against the published version.
- **Alternatives considered:** editing rules in place; storing a snapshot of the policy on each match result instead.
- **Why:** You can always answer "why was this application rejected last Tuesday?". Reviewing a draft fits the extraction workflow naturally.
- **Consequences:** Publishing archives the previous version. Editing a published policy means cloning it into a draft first.
- **Source:** discussion

### D-009 — Policy model: rules as rows  (2026-11-28)
- **Area:** policy-model
- **Decision:** lender → `policy_versions` → `programs` (with `rank`, where 1 is best, and an `applies_when`) → `rules`.
  - A rule is `{program_id (NULL = applies to the whole lender), field, operator, value (JSONB), applies_when (JSONLogic), severity, message, source_page, source_quote, review_status, flags}`.
  - Severity is one of: `hard` (reject), `soft` (flag and penalize), `doc_requirement` (more documents needed, never a reject), `pricing` (recorded only) or `manual_check` (shown to an underwriter, never evaluated).
  - Unmapped text is stored in `unmapped_clauses`.
- **Alternatives considered:** fixed criteria columns per lender; checks hard-coded per lender; rules that must belong to a program, which would copy Apex's state and industry exclusions into all 7 of its programs.
- **Why:** A new criterion means a new row, not a schema change. Lender-wide rules are written once. `applies_when` handles Stearns' variants without multiplying programs. Every rule traces back to a quote, as `AGENTS.md` requires.
- **Consequences:** Messages are generated from the field label and operator, not written by the LLM. Fit-score weights live in config, not in extracted rules.
- **Source:** brief (Policy Modeling, Extensibility) and discussion; lender PDFs: `stearns_bank.md`, `apex_commercial_capital.md`, `citizens_bank.md`

### D-008 — A person reviews every extraction before it's published  (2026-11-28)
- **Area:** process
- **Decision:** Extracted rules always land in a draft version. Reviewers see the PDF beside the draft rules, with flags highlighted, and accept, edit or reject each rule. Before publishing, the draft is run against a fixed set of test applications and against saved applications ("N applications would change eligibility"). The 5 sample PDFs go through this same pipeline, and the reviewed output is exported as seed fixtures.
- **Alternatives considered:** auto-publishing LLM output; writing the seed policies by hand.
- **Why:** The brief asks for a defined workflow for onboarding lenders from PDFs. Running the seed lenders through it proves it works, and review keeps matching accurate.
- **Consequences:** Seeds are reproducible without an API key. Extraction quality is measured against the hand-checked fixtures (precision and recall per rule) whenever the prompt or model changes.
- **Source:** discussion

### D-007 — Validate extractions in code, not with LLM confidence  (2026-11-28)
- **Area:** process
- **Decision:** After extraction, code runs these checks:
  - the output matches the Zod schema;
  - each field exists in `field_definitions`;
  - each taxonomy code exists;
  - each `source_quote` appears in the text of its cited page (fuzzy match);
  - each number in a rule appears in its quote;
  - range checks: min < max, real state codes, FICO between 300 and 850;
  - the core-field checklist (D-013);
  - words like "prefer", "generally" and "case by case" are flagged, because they suggest soft or manual severity.

  Flags come from these checks, not from the LLM's own confidence score.
- **Alternatives considered:** LLM self-reported confidence; schema validation only.
- **Why:** The main risk is a plausible mistake, such as 685 read as 665 or a rule attached to the wrong tier. Checks in code catch invented or misread thresholds, and an LLM's confidence in itself is poorly calibrated.
- **Consequences:** Needs the per-page text from the PDF, which D-006 already extracts.
- **Source:** discussion

### D-006 — Extraction: send the whole PDF to a multimodal LLM, use the text to check it  (2026-11-28)
- **Area:** process
- **Decision:** Send the PDF itself, together with its extracted per-page text, to a multimodal LLM in **one structured-output call per document**, at temperature 0. The output schema is built from `field_definitions` and the operator list. Each rule carries `source_page` and an exact `source_quote`. Store the model and prompt version on every `extraction_run`. Split documents into sections only above about 10 pages, which isn't needed for the samples.
- **Alternatives considered:** text extraction only (pdfplumber) followed by the LLM; one call per section; layout-parsing services such as LlamaParse or Textract; hand-written parsers per lender.
- **Why:** Plain text loses layout in these PDFs. Apex's two columns interleave (Standard vs Corp-Only bullets), Citizens' page-1 tables had to be rebuilt by hand, and Stearns' name is an image. Splitting into sections breaks cross-references such as Apex's "See Standard Guidelines on Page 1" and Stearns' "If no Paynet" table that modifies the tiers above it.
- **Consequences:** The LLM provider is still open: Claude or Gemini, both of which accept PDFs. Ingestion needs an API key; matching doesn't (D-018).
- **Source:** discussion; lender PDFs: `apex_commercial_capital.md` p1, `citizens_bank.md` p1, `stearns_bank.md`

### D-005 — Build lender onboarding first: upload a PDF and extract a normalized policy  (2026-11-28)
- **Area:** process
- **Decision:** The first build phase is an app where a user uploads a lender PDF, the system extracts a normalized draft policy (D-006, D-007), a person reviews and edits it (D-008), and publishes it as a version (D-010). The application form and matching come in the next phase.
- **Alternatives considered:** building matching first against hand-written seed policies.
- **Why:** Onboarding lenders from PDFs is the brief's hardest requirement, and everything after it depends on having good policy data.
- **Consequences:** This phase delivers the policy schema, the field registry, the taxonomy and the ingestion workflow on Hatchet.
- **Source:** user direction

### D-004 — Use Hatchet for orchestration  (2026-11-28)
- **Area:** workflow
- **Decision:** Hatchet Lite runs in Docker, and a worker process uses `@hatchet-dev/typescript-sdk` (v1). There are two workflows:
  - `ingest-policy`: `extract-text` → `llm-extract` (most retries, exponential backoff, shared LLM rate limit) → `validate-draft` (no retries) → `save-draft-version`.
  - `underwrite`: `validate-application` (no retries) → `derive-features` → `evaluate-lenders`, which starts one `evaluate-lender` child per lender in parallel, each with retries, and uses `allSettled` so one failure doesn't sink the run → `rank-and-persist`.

  Both workflows have an on-failure task that marks the run failed. `underwrite` allows one run per application at a time, and a newer run cancels the older one. Running it with `lenderIds` re-checks a single lender after follow-up answers.

  Operating rules:
  - the API starts runs with `runNoWait` and returns 202;
  - **our** database is the source of truth for status, and the UI polls our API;
  - task inputs and outputs carry IDs, not data;
  - every task is safe to run twice, using upserts on keys such as `(run_id, lender_id)`.
- **Alternatives considered:** running the workflow in-process without Hatchet; background jobs in the API.
- **Why:** The brief asks to "demonstrate proper use of Hatchet features including parallelization and retry logic". Retries matter most for LLM calls during ingestion.
- **Consequences:** Docker and a running worker are needed for local development. The Hatchet dashboard (`localhost:8888`) shows runs, retries and timings. SDK method names must be checked against the version we install.
- **Source:** user direction, brief

### D-003 — One repo, a modular monolith  (2026-11-28)
- **Area:** architecture
- **Decision:** A single pnpm monorepo:
  - `apps/api`: Fastify routes only;
  - `apps/worker`: the Hatchet worker;
  - `apps/web`: the React app;
  - `packages/core`: the pure matching engine and policy schema, with no I/O;
  - `packages/ingestion`: PDF → draft rules, the only module that calls the LLM;
  - `packages/db`: schema, migrations and queries;
  - `packages/workflows`: Hatchet workflow definitions.
- **Alternatives considered:** separate services, separate repos.
- **Why:** The brief grades clean separation of concerns, not separate deployments. One repo is easier to set up, review and demo, and nothing needs to scale independently.
- **Consequences:** Module boundaries are enforced by package dependencies; `core` depends on nothing.
- **Source:** discussion

### D-002 — TypeScript end to end  (2026-11-28)
- **Area:** architecture
- **Decision:** TypeScript throughout:
  - API: Fastify with `@fastify/multipart`, Zod and an OpenAPI/Swagger spec;
  - database: Postgres 16 with Drizzle ORM;
  - frontend: React with Vite and Tailwind;
  - tests: Vitest.

  One set of Zod schemas is shared by the API, the worker, the UI and the LLM structured output.
- **Alternatives considered:** Python with FastAPI and Pydantic, as the brief suggests.
- **Why:** The author's preference, and one schema language across every layer. The brief allows any stack.
- **Consequences:** The design maps directly onto FastAPI, Pydantic and SQLAlchemy, and the README should say so.
- **Source:** user direction

### D-001 — Convert lender PDFs to text for reference  (2026-11-28)
- **Area:** data
- **Decision:** Each lender PDF's text was extracted (keeping the layout) into `data/lender_guidelines/<lender>.md`, with tables rebuilt by hand where the layout scrambled them (Citizens page 1). These files are the ground truth for checking rules and for the hand-labelled extraction test set.
- **Alternatives considered:** reading the PDFs directly each time.
- **Why:** Text is cheap to re-read, can be diffed, and works with any tool.
- **Consequences:** "EF Credit Box" is Stearns Bank; its heading is an image, and the user confirmed the name. Still to check against the PDF: the Citizens construction row for 2006–2014 has only two values, read as Heavy and Medium, with Light blank.
- **Source:** implementation finding

---

## 5. Open questions (not yet decided)

- **Guarantors:** one per application, or several with the weakest evaluated? Citizens requires every owner with 10%+ ownership to guarantee (`citizens_bank.md` p2).
- **Term above the lookup maximum** (Citizens): reject, or mark eligible and counter-offer at the maximum term?
- **Best program with a hard UNKNOWN:** show it as pending plus a fully confirmed fallback (as Apex A pending, C confirmed in the draft walkthrough), or drop straight to the best confirmed program?
- **Fit-score formula:** the draft gives single-program lenders full points for program position, which flatters Falcon.
- **Credit-score providers:** treat TransUnion (Citizens) and FICO v5 (Advantage+) as one field, `guarantor.fico`?
- **Advantage+ "Non-Trucking":** read as excluding trucking (`advantage_plus_financing.md` header).
- **Falcon credit rating (A–E):** the PDF doesn't say how a rating is assigned, so the "A/B credits only" trucking rule can't be evaluated yet (`falcon_equipment_finance.md`).
- **Applicant picks a group code** (e.g. `trucking`) and a rule names only a child (`otr_trucking`): parent coverage only flows downward, so today that rule passes. Either let the form offer only the most specific codes plus "Other", or return UNKNOWN when the applicant's code is an ancestor of a code in the rule (D-017, D-033).
- **"Start-up" without a definition** (Advantage+, Citizens): read as under 2 years in business (D-024). Revisit if a lender clarifies.
