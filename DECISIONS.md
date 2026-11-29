# Decisions

This file is a required deliverable (see the assignment brief). It records every high-level design and business-logic decision made on this project, whether by a person or an AI agent.

**Rules for adding entries:** see `AGENTS.md`, under "Decision log".

---

## 1. Lender requirements prioritized

Which criteria from the lender PDFs we model, and why. Sources are in `.data/lender_guidelines/` (local only, D-023).

**Priority key:** P0 means named in the brief and present in most PDFs, so it's a core field that every extraction is checked for (D-013). P1 means used by several lenders. P2 means specific to one lender, so it's an extended field asked only when needed (D-012, D-015).

| Requirement | Lenders | Priority | Modeled as | Notes |
|---|---|---|---|---|
| Guarantor credit score (FICO) minimum | All 5 | P0 | `min` on `guarantor.fico`, per program/tier | Citizens uses TransUnion and Advantage+ uses FICO v5 (Equifax); all bureaus share the one field (D-077). Answers must be 300–850 (D-089). |
| PayNet minimum | Stearns, Apex, Falcon | P0 | `min` on `credit.paynet`; missing gives UNKNOWN, or switches to the lender's fallback tier (Stearns "If no Paynet") | Optional on the form (D-080); answers must be 0–800 (D-090). |
| Minimum time in business | Stearns, Apex, Citizens, Falcon | P0 | `min` on `business.years_in_business` | Apex Medical uses *time licensed* instead (P2 field). |
| Min/max loan amount | All 5 | P0 | `min` / `max` / `between` on `loan.amount`, per program or amount band | Includes app-only caps (Apex, Citizens, Falcon). |
| Geographic restrictions | Apex, Citizens | P0 | `not_in` on `business.state` (Citizens' dealer-location rule is not modeled) | |
| Industry exclusions | Stearns, Apex, Citizens, Advantage+, Falcon (trucking overlay) | P0 | `not_in` / `in` on `business.industry` using the curated taxonomy (D-017) | |
| Equipment type | Apex, Citizens | P0 | `not_in` / `in` on `equipment.type` using the taxonomy | |
| Equipment age / mileage | Apex, Citizens, Falcon | P1 | `max` on derived `equipment.age_years` and `equipment.mileage`; Citizens' term matrices use `lookup` | |
| Loan term | Apex, Advantage+, Citizens | P1 | `between` / `max` on `loan.term_months`; Citizens uses `lookup` by equipment class and year/mileage | |
| Bankruptcy and other derogatory items | Stearns, Advantage+, Citizens, Falcon | P1 | `min` on `guarantor.years_since_bankruptcy`, applying only when `guarantor.has_bankruptcy` is true (D-032); `is_false` on judgments, liens, foreclosures, repossessions, collections | |
| Comparable credit | Stearns, Apex, Falcon, Advantage+ | P1 | `min` on the derived `credit.comparable_credit_ratio` (comparable ÷ requested amount); Stearns' three alternatives use JSONLogic `expression` | |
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
| Text nothing quotes is shown, not blocking | After filtering, it is mostly titles and table headings (D-047) | A requirement the model drops is visible to the reviewer but can be published past |
| Reviewers change only a requirement's values, list, strictness or wording | The common fixes are small, and a full editor would show operators and conditions to non-technical reviewers (D-053) | A requirement needing a different field, operator or condition is rejected and its sentence decided on instead |
| Publishing doesn't require every rule to be approved | Only open unmapped requirements block it; publishing counts as approval, and rejected rules are deleted (D-050) | A reviewer can publish without opening every rule |
| Only rule quotes are checked against the page | Rules decide outcomes; programs and clauses are read by the reviewer anyway (D-047) | A wrong quote on an unmapped clause isn't flagged |
| Mappings are never learned automatically | A reviewer's mistake would otherwise spread to every later lender (D-038) | Every mapping is reviewed, including ones seen before; confirmed wording only improves search |
| Lenders' own credit grades aren't computed | Falcon's A–E and Advantage+'s A to B- aren't defined in their PDFs (D-066, D-067) | Grade-dependent terms are underwriter checks; Falcon results show its whole rate table |
| Citizens' "total relationship" is the requested amount | We don't ask about an applicant's other debt with each lender (D-069) | An applicant with existing Citizens debt can pass a tier the bank would decline |
| One operator manages every business; no sign-in or per-business accounts | The brief asks for matching, not onboarding; the business portal mirrors the lender portal (D-073) | Anyone who can open the app sees every business |
| Only core questions up front; extended questions offered afterwards, ranked | A long form loses applicants, and most extended questions matter to one lender (D-080) | A first check often says "Needs more information" until the top one or two questions are answered |
| One guarantor per business | Most deals in the sample policies have one owner-guarantor (D-081) | Citizens' "every 10%+ owner guarantees" is read as "has a guarantor" |
| Re-checks on publish go by field, not by threshold | Simple to show correct: any request with an answer for a field the changed rules read is re-checked (D-084) | Raising a FICO minimum by 10 points re-checks every request, not just those near the old limit |
| The demo seed and the end-to-end test run the `underwrite` steps in-process | Neither needs a Hatchet engine; the steps are the same code (D-091) | Hatchet's retries and concurrency are shown in the dashboard, not in those runs |
| The fit score measures how comfortably a request clears a lender's policy | No funded or declined deals exist to learn from; headroom, program position and preferred rules are explainable from the policy alone (D-079) | A high score doesn't mean a better rate or a likelier approval; two lenders' scores compare policy comfort, not offers |
| Per-lender fan-out even though one evaluation takes milliseconds | Demonstrates Hatchet parallelism and retries as the brief asks, and isolates failures per lender (D-004) | The retries mainly protect the database reads and writes around the pure engine |

## 3. What we would add with more time

Grouped by the brief's evaluation areas.

**System architecture and scale**
- **Match in memory, keep Hatchet for outside calls.** Local rules take under a millisecond per lender, so a request could be matched synchronously (under 20 ms) for instant results at high volume. Hatchet's per-lender fan-out would then be kept for work that waits on others: credit-bureau, PayNet and business-registry pulls, bank data, and live lender APIs (D-004).
- **Typed columns for the busiest answers, lean results.** Move the most-checked core answers into typed, indexed columns, keeping extended ones in `field_values` (D-081). Store a compact summary per lender and rebuild the criteria sentences from `policy_version_id` when read, instead of a full criteria list on every run.
- **Lazy re-checks and impact previews.** Re-check a request when it's next opened, and let open requests expire, instead of re-checking every affected one at publish (D-084). Keep past requests in an analytics store (DuckDB, ClickHouse) to preview a draft: "12 requests would change answer".
- **Narrower re-checks:**
  - threshold-range re-checks (a minimum moving from 700 to 710 re-checks only scores from 700 to 709);
  - a per-rule outcome cache keyed by the rule's content and the answers it reads;
  - a knockout index of lender-wide hard limits (amount, states, industries), stored at publish time, so a query drops clear rejections before any rules load. Worth it at hundreds of lenders; at 5, a check takes under a millisecond.
- **Infrastructure:**
  - Move PDF storage to S3 or another object store, behind the existing storage interface (D-021). Supabase is one option: its hosted Postgres works with Drizzle by changing `DATABASE_URL`, and Supabase Storage can serve as the object store.
  - Authentication and per-reviewer audit on the API (who approved, edited or published what); accounts for businesses and lenders.

**Policy modeling and extensibility**
- Split long policy documents into sections, extract each one in parallel, and merge with de-duplication.
- Rebuild table grids from the PDF's text positions (pdf.js gives x/y for every piece of text), and check that each table value the LLM extracts sits in the cell named by its row and column labels. This would catch a value placed in the wrong row or column, which today only the reviewer catches (D-035). Add OCR for scanned pages, and optionally a commercial layout parser (Azure Document Intelligence, Reducto) behind the same interface.
- Field aliases (TIB, BK, PG, Comp Debt) matched exactly, if extraction mismaps abbreviations; left out for now because the model reads them in the PDF's context (D-037).
- Auto-accept a mapping only after several independent reviewers confirm it for different lenders (D-038).
- Test extraction on lender PDFs it hasn't seen, beyond the 5 hand-labelled ones.
- The rest of D-039's new-field flow: have the model draft the whole question (help text, validation, when to ask it) before the reviewer edits it, save the reason when a repeat is added anyway, and the same checked flow for new industry and equipment codes. New questions are already checked for relevance, repeats and fair lending (D-055).
- Highlight the quoted text in the PDF (pdf.js text layer) instead of only opening its page, and edit a requirement's conditions in words (D-053).
- **Rules that feed other rules.** Model a policy as a graph, like GoRules decision tables, where one rule's output feeds others: Falcon's app-only limit by industry, or computing Falcon's A–E grade to give an exact rate. Add `contains_any` / `excludes_all` once a field can hold several values (D-029).
- **A test bench before publishing:** check a draft policy against saved requests and show whose answers would change.

**Matching logic**
- **Counter-offers.** When a lender's limit is the only failure, offer what it would approve, such as "Eligible up to 60 months" for Citizens' truck terms, or the program's maximum amount.
- **"How do I qualify" plans:** for a lender that says no, the smallest change that would make it yes (a lower amount, a shorter term, a newer machine).
- **Separate credit bureaus.** Ask for TransUnion, Equifax (FICO v5) and Experian scores separately, instead of one `guarantor.fico` (D-077).
- **Several guarantors:** check every owner with 10% or more (Citizens), using the lowest score and any owner's derogatory items.
- **Several machines on one invoice,** and a business's existing debt with a lender (Citizens' "$75,000 ALL IN", D-069).
- **A fit score learned from outcomes.** Replace headroom with the chance of approval, weighted by the deal's value, trained on funded and declined deals, plus each lender's capacity (D-079). The current score measures policy fit, not the probability of approval.

**User experience**
- **Questions ranked by effort as well as impact:** ask an easy yes/no (owns a home) before a number people have to look up (PayNet score). Rank by how often a question actually decided outcomes in real checks, not only by how many lenders read it (D-031).
- Reuse the extraction search (D-037) for applicant free text, so typing "semi" in the equipment picker finds Class 8 truck. Suggestions only; matching still compares codes (D-017).
- Let lenders see the loan requests that match them, with sign-in and a consent step for businesses.

**Data and enrichment**
- Data enrichment so fewer questions are asked: credit bureau, PayNet, business registry and bank connections (Plaid, Ocrolus), filling the fields marked `enrichableFrom` and replacing self-reported answers (D-030).
- A NAICS crosswalk: give each industry code the NAICS prefixes it covers (e.g. `otr_trucking` → 484121, 484122), so an industry returned by a business-registry or KYB lookup fills `business.industry` and the applicant only confirms it. NAICS stays a lookup aid; lender rules and matching keep our own codes, because lenders don't write in NAICS and some of their categories (cannabis, "Fad Medical", vocational trucks) have no clean NAICS code (D-017).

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

### D-099 — Remove unbounded `browse_taxonomy` and `list_fields` from extraction tools  (2026-11-30)
- **Area:** workflow / policy-model
- **Decision:** Amends D-036. Policy extraction now exposes only the two bounded search tools (`search_taxonomy` and `search_fields`, returning top-8 candidates per query) and caps `DEFAULT_OPTIONS.maxRounds` at **2** (one batched lookup round where the model emits its `search_taxonomy` and `search_fields` queries together, followed by the final answer round with `tool_choice: 'none'`). `browse_taxonomy` and `list_fields` are removed from `TOOL_DEFINITIONS`, `ExtractionTools`, and the extraction prompt instructions; when search returns no equivalent code or field, the item goes directly to `unmapped` for human review.
- **Alternatives considered:**
  - keeping `browse_taxonomy` and `list_fields` with a hard page limit;
  - capping `maxRounds` at 2 instead of removing the tools.
- **Why:** user direction: `browse_taxonomy` and `list_fields` return entire groups of codes or fields whose size grows linearly as new lenders add extended fields and taxonomy codes, bloating input tokens and adding extra sequential tool rounds (25–40s per upload). Bounded semantic/exact search stays O(1) as the catalog scales, and misses are already safely caught by `unmapped` (D-014, D-038).
- **Consequences:** Extraction stays fast and token-bounded as the catalog grows. The database helpers in `packages/db/src/search/browse.ts` remain available for non-LLM callers.
- **Source:** user direction; A/B extraction benchmark

### D-098 — Pass existing published program names into the extraction prompt on re-uploads  (2026-11-30)
- **Area:** workflow / policy-model
- **Decision:** When `llmExtractStep` reads a PDF filed under an existing lender, it loads the program names from that lender's **published** version (`publishedProgramNames`, in rank order) and appends them to the per-PDF user message (`buildInput`), instructing the model to reuse those exact names where the PDF refers to the same program, add a new name only for a genuinely new program, and omit any program no longer in the PDF. Draft versions are never read (D-056), and `buildInstructions` is unchanged so prompt caching stays intact.
- **Alternatives considered:**
  - matching programs in `diffPolicies` by fuzzy similarity or rank instead of name;
  - asking the reviewer to rename programs by hand on every re-upload (D-070 still allows that as a fallback).
- **Why:** user direction: `diffPolicies` (D-048) matches programs by name and `recheck-lender` (D-084) re-checks every open application when a program looks added or removed. When the model renames "Tier 1" to "Tier 1 Program" on a re-upload, every rule under that program shows up as removed and re-added, creating diff noise and unnecessary re-checks.
- **Consequences:** Re-uploads for existing lenders produce smaller, more accurate diffs and narrower re-checks. First-time uploads for a lender have no published version, so the prompt is unchanged.
- **Source:** user direction; implementation finding

### D-097 — Contradicting policy rules are found on every read and kept under "Flagged by checks"  (2026-11-29)
- **Area:** policy-model / ui
- **Decision:**
  - **What counts as a contradiction** (`findContradictions` in `packages/core/src/policy/contradictions.ts`): two **required** rules on the same field that no deal could pass together:
    - ranges that don't overlap (`min`, `max`, `between`);
    - two "is one of" lists with nothing in common;
    - an "is one of" list wholly inside an "is not one of";
    - "must be Yes" beside "must be No".
  - **When two rules count together:** they must apply to the same deals. That means the same program or one of them lender-wide, and the same condition or one with no condition. Rules under two different conditions may never meet, so they're left alone rather than guessed at.
  - **Rules left out:** preferred rules, which never rule a deal out, and rejected rules, which publishing deletes.
  - **The flag on each rule** (`contradicts`) names the other rule: "No deal can meet both this and "Gold — Required: Loan amount at least $300,000"."
  - **Where it's found:**
    - at extraction, in the code checks;
    - when a rule is added or edited;
    - **every time a version is read** (`GET /versions/:id`). Stored flags describe a rule as it was saved, so editing one rule into a clash would otherwise leave the other looking fine, and fixing one would leave a stale flag on the other.
  - **On screen:**
    - A contradicting rule stays in **Flagged by checks** even after it's approved or edited, until one of the pair is fixed or rejected.
    - **Review and publish** leads with an amber card: "2 rules contradict each other", with "Look at them", which opens the flagged rules.
    - Publishing isn't blocked. A reviewer may know better, such as a program the lender closed.
  - **Replaces** the narrower "minimum above maximum, same condition" check (`min_above_max`). Stored flags from that check are dropped when a version is read.
- **Alternatives considered:**
  - blocking publishing;
  - checking only the rule being edited;
  - treating parent and child taxonomy codes as overlapping (left out: an "is one of" with a child of an excluded parent isn't caught yet);
  - comparing rules under different conditions by solving the conditions.
- **Why:** user direction: a rule added or edited by hand, or read from a PDF, can contradict another and silently make every deal ineligible for a program. The reviewer should see it where they already look.
- **Consequences:** None of the 5 reviewed seed policies has a contradiction (a test checks this). Three-way contradictions, where every pair overlaps but all three don't, aren't found.
- **Source:** user direction

### D-096 — "Review and publish": a screen that says what needs a look, then the policy with its changes  (2026-11-29)
- **Area:** ui
- **Decision:**
  - **A draft's Publish button becomes "Review and publish".** It opens `/lenders/versions/:id/publish`, a screen of its own with the PDF still beside it. It replaces the publish dialog and the Final review tab (D-092). From top to bottom:
    1. **"Before you publish"** has four cards:
       - the number of changes since the version used for matching ("First version" when nothing is published);
       - unclear checklist items;
       - rules not reviewed yet (they go in as read);
       - sentences still to decide.
       Each card says where to look: "Read the changes", "Show the checklist", or "Review them" and "Decide on them", which open the review page's tab (`?tab=`). Amber marks only unclear checklist items and open sentences; done items get a ✓.
    2. **The policy as it will be published,** as **one document**. That's "For every deal", then each program, with who it's for and how the program changed, and its rules under Required, Preferred and "The lender will also ask for". Every rule is a plain sentence (D-092), and a table rule shows its table (D-093).
       - When a version is used for matching, a switch offers **Changes** (the default), where each run of unchanged rules folds into "··· N unchanged rules" and opens in place like the context in a git diff, and **Whole policy**, which shows every rule with the changes still marked.
       - Changes are marked + (added, green tint), − (removed, struck through) and old-above-new with the changed words highlighted. A first version is simply the whole policy.
    3. **A program outline** beside the document on wide screens, with each section's number of changes. It jumps to that section.
    4. **A Publish bar** that stays at the bottom, saying what will happen ("52 policy rules will be published · 3 go in as read") or what's blocking it. Publishing opens the now-published version.
  - **The review page's tabs** are Policy rules, Sentences without a rule and Your decisions. The policy in plain sentences and the checklist are read on Review and publish, so a published or replaced version shows neither.
  - **Dropped:** the "Just changes" cards (D-060). The Changes view covers the same changes in the same words, so the policy isn't shown three ways.
- **Alternatives considered:**
  - keeping the Final review tab and reordering it;
  - a dialog before publishing;
  - side-by-side old and new documents.
- **Why:** user direction: the Final review "isn't feeling intuitive". It printed the whole policy twice, put what changed below a long document, and didn't say what needed doing. Publishing is now one step with one place to read the policy, and the reviewer sees at a glance whether the draft is ready.
- **Consequences:**
  - Supersedes D-092's tab layout and its "Just changes" view, and D-060's "What changed" cards.
  - Opening `/publish` for a version that isn't a draft goes back to its review page.
- **Source:** user direction

### D-095 — A portal switch beside the logo, a new logo, and search on a draft's policy rules  (2026-11-29)
- **Area:** ui
- **Decision:**
  - **Navbar:** right after the logo, a two-part switch, **Lender portal | Business portal**, with the current portal filled in. It replaces the small portal label and the "Switch to the … portal" link at the far right. The portal's own pages follow it, and the theme control stays at the right.
  - **Logo:** two overlapping circles, a business and a lender, with the overlap filled in: the match. It's also the browser-tab icon (`apps/web/public/favicon.svg`), with its own light and dark colours.
  - **Search on the Policy rules tab:** a rule matches when every word typed appears in what the reviewer reads about it:
    - its wording and its plain sentence (D-092);
    - the sentence from the policy;
    - where a reviewer-added rule comes from;
    - its question's label and wording;
    - its program's name.

    The search works together with the quick tabs and the Filters dialog. Escape or the × empties it. "No policy rules match …" offers "Clear the search".
- **Alternatives considered:**
  - a dropdown menu for switching portals;
  - keeping the switch at the far right;
  - searching only the PDF sentences;
  - a search across every lender's policies.
- **Why:** user direction. Which portal you're in should be the first thing in the bar. The old mark (a folded page) said "document", not "match". A long draft (Citizens has 52 rules) needs a quick way to find "the dump truck table" or "bankruptcy".
- **Consequences:** The landing page uses the same logo. The search runs in the browser over the loaded draft, with no API change.
- **Source:** user direction

### D-094 — The business page offers questions while they can still change a lender's answer, and re-checks when they're answered  (2026-11-29)
- **Area:** ui / api / matching
- **Decision:**
  - **`GET /businesses/:id/questions`** works out the useful profile questions across the business's open (submitted) loan requests. For each request it takes the `nextQuestions` of D-080 (the fields that could change a lender's answer, leaving out lenders that are already not eligible and questions not in play). Then it keeps the profile questions, adds each one's score and lenders up across the requests, and sorts them by score.
    - The reason reads "Could change 2 lenders' answers across 2 loan requests".
    - It also says how many requests have results (`checkedRequests`) and whether a check is running (`checking`).
  - **`POST /businesses/:id/answers`** saves the profile answers (source `follow_up`). On every open request it then starts a check scoped to the lenders whose rules read those answers (D-086). A request whose check is still running is skipped, and shows that its answers changed since that check.
  - **On screen:**
    - Once a loan request has results, the business page's "Answer more questions" offers only those useful questions, with their reasons.
    - The panel refreshes while the re-checks run. As they finish, answered questions drop out and newly useful ones appear: answering PayNet can confirm a tier, which then asks for something else.
    - When nothing could help any more, the panel goes away. While checks run, it says "more useful questions may appear".
    - A business with no checked request still sees the questions most lenders ask (D-031).
- **Alternatives considered:**
  - always the whole impact ranking, including trucking and medical questions for a landscaper (the earlier behaviour, D-088);
  - re-checking only when a request page is opened;
  - one combined check across requests.
- **Why:** user direction: "the extra questions should keep coming on the business page if they are going to be beneficial". The ranking already knew which questions could change an outcome; the business page just didn't use it, and its answers never started a check.
- **Consequences:**
  - Supersedes D-088's "the business page doesn't re-check open requests".
  - With many open requests, one answer starts one scoped check per request. Each is cheap (D-083).
- **Source:** user direction; `packages/core/src/matching/next-questions.ts`

### D-093 — Table rules are shown as tables, laid out like the lender's term tables  (2026-11-29)
- **Area:** ui
- **Decision:**
  - **A `lookup` rule is shown as a table:** on rule cards (and so in "Just changes"), in the Final review's policy text, and in its full-text diff. One long sentence ("at most 60 months for …; at most 48 months for …; not offered for …") is hard to read.
  - **Layout** (`lookupGrid` in `packages/core/src/policy/render/`):
    - When a table has two columns, and one holds 2 to 5 exact values (an equipment type, for example) with each pair of values on one line only, those values become the column headers and the other column (model year) becomes the rows. That's how the lenders print them (Citizens, `citizens_bank.md` p1).
    - Otherwise there's one row per line of the rule, with a "Most allowed" column.
    - Each cell is the most allowed ("60 months") or "Not offered". A pair the table has no line for shows "—": the matcher can't tell for it, so it asks an underwriter.
  - **The sentence above the table** says what it's for: "Term: the most allowed, by Equipment type and Model year."
  - **When a table rule changed,** the full-text diff shows the old table, then the new one with the changed cells highlighted. The highlighting only appears when both tables have the same shape.
- **Alternatives considered:**
  - one row per line of the rule always;
  - a sentence per line;
  - collapsing long tables behind "Show table".
- **Why:** user direction: the sentence was unreadable for Citizens' dump-truck term table. The column layout matches the PDF beside it, so the reviewer can check cell by cell.
- **Consequences:** The text used to check what the model extracted (`renderRule`, D-044) still writes tables as one sentence. Only the screens show tables.
- **Source:** user direction; `citizens_bank.md` p1 term tables

### D-092 — A Final review tab: the policy in words by program, what changed as full text or cards, and the checklist  (2026-11-29)
- **Area:** ui
- **Decision:**
  - **One "Final review" tab** on the review page replaces the "Checklist" and "What changed" tabs. It has three parts:
    1. **The policy as it will be published** (for a published or replaced version, "The policy in words"):
       - "For every deal" comes first, then each program in rank order, opening with who it's for ("For deals where Years in business is at least 3 years.") and its rate note.
       - Inside each section are three groups: **Required**, **Preferred** (missing these lowers the fit score) and **The lender will also ask for** (documents, pricing, underwriter checks).
       - Each rule is a full sentence (`ruleSentence` in `packages/core/src/policy/render/`), such as "Guarantor credit score must be at least 700.", "Past bankruptcy: not allowed." and "Term can be at most 60 months for Model year 2020–2026; not offered for …". Required rules use "must" and preferred ones "should".
       - Rejected rules are left out, as publishing leaves them out (D-050). Each sentence links to its page in the PDF.
    2. **What changed** (drafts only), against the version used for matching, with two views:
       - **Full text** (the default): the whole policy written out in the same sections, git-diff style. An added sentence has a **+** and a green tint. A removed one has a **−** and is struck through. A changed rule shows its old sentence above its new one, with the changed words highlighted.
       - Section headings say "New program", "Program changed" or "Program removed". A removed program keeps its heading and struck-through rules.
       - Removed rules are placed by program *name*, because program keys can differ between versions.
       - **Just changes:** the cards from D-060, unchanged.
       - Both views come from the same D-048 comparison, so they always agree.
    3. **Checklist:** the core-field checklist (D-013), as before.
  - **Publish is repeated at the end** of a draft's Final review, so a reviewer can publish after reading.
  - **Model years read as years:** a calendar-year field (a key ending `.year`) is never written with a thousands separator ("2024", not "2,024"). That applies to rule wording everywhere.
- **Alternatives considered:**
  - keeping separate Checklist and What changed tabs;
  - a separate page before publishing;
  - a side-by-side diff;
  - red for removed lines (red stays for failures only, D-052).
- **Why:**
  - **User direction:** a publisher should read the final rules as natural text, program by program, see a new version's changes like a git diff, and still have the cards and the checklist.
  - **Reading in sentences** catches what rule cards hide: an inverted yes/no ("Repossessions: required"), a condition on the wrong program, or a gap between tiers.
- **Consequences:**
  - Supersedes D-060's "What changed" tab: the comparison now lives in the Final review, and its cards are its "Just changes" view.
  - Reading isn't enforced before publishing; only open sentences block it (D-050).
  - The full-text view shows the whole policy, so a long policy makes a long page.
- **Source:** user direction

### D-091 — Three demo businesses, checked by the real `underwrite` steps run in-process  (2026-11-29)
- **Area:** data / workflow / process
- **Decision:**
  - **`pnpm db:seed` ends with `pnpm seed:demo`.** It adds three made-up businesses, each with a submitted loan request checked against every published lender. Each one tells a different story:
    - **Rivera Excavation** is eligible at 4 lenders. Advantage+ says no on amount.
    - **Cedar Landscaping** has no PayNet score, so Apex and Falcon need more information.
    - **Harbor Auto Repair** has a FICO of 600 and is not eligible at 4 lenders.
  - **The demo businesses answer the extended questions lenders check most** (home ownership, years at the address, industry experience), so the demo isn't all "Needs more information".
  - **Harbor stays eligible at Citizens' Tier 3.** The policy says deals "that don't fit in the above tiers will be considered with full financials" and sets no credit-score minimum for that tier (D-069). The demo shows that as it is, instead of changing the business to hide it.
  - **`runUnderwriteInline`** runs the four `underwrite` steps in-process: validate, derive, evaluate (children in parallel, without retries) and rank and persist. Like the workflow's failure handler, it marks the run failed with its message. The demo seed and the end-to-end API test both use it, so neither needs a Hatchet engine.
  - **Seeding again leaves an existing business alone,** matched by name.
  - **The demo seed is imported from `@lender-match/workflows/demo`,** which doesn't load the Hatchet client.
  - **The end-to-end test** (`apps/api/src/__tests__/app.db.test.ts`) runs, over HTTP: create a business → create a request → submit → run status → ranked results → answer PayNet → scoped re-check → withdraw.
- **Alternatives considered:**
  - writing match results straight into the database (they could drift from what the engine says);
  - requiring Hatchet for seeding;
  - a FICO 600 business with a loan over $1,000,000, so that Citizens' Tier 3 also says no.
- **Why:** A reviewer opening the business portal after `pnpm db:seed` should see all three outcomes at once. Running the real steps means the demo can't show a result the engine wouldn't give.
- **Consequences:** Hatchet's retries and concurrency are shown in the dashboard (`pnpm dev`, then Check lenders), not by the seed. If a seed policy changes, the demo test says which story broke.
- **Source:** the step functions in `packages/workflows/src/underwrite/steps.ts`; `citizens_bank.md` p2 (Tier 3).

### D-090 — A PayNet score is at most 800  (2026-11-29)
- **Area:** data / ui / api
- **Decision:** `credit.paynet` accepts whole numbers from 0 to 800. The form and the API say "Enter a number from 0 to 800." Supersedes D-089's "PayNet keeps only "0 or more"".
- **Alternatives considered:** no maximum (D-089); a 500–800 range.
- **Why:** user direction: the PayNet MasterScore tops out at 800 in the USA. A higher number is a typing mistake, and catching it stops a lender passing on a score that can't exist. The lowest published score isn't settled, so the minimum stays 0.
- **Consequences:** existing databases pick up the limit on the next `pnpm db:seed:fields` (or `pnpm db:seed`). Every PayNet minimum in the seed policies (660–685) is inside the range.
- **Source:** user direction; `packages/db/seed-data/field-definitions.json` (`credit.paynet`).

### D-089 — Answers are checked before saving, and a check that stops on missing answers links to where they go  (2026-11-29)
- **Area:** ui / api / data
- **Decision:**
  - **One set of answer rules** (`packages/core/src/applications/answer-rules.ts`), used by the forms in the browser and by the API (`validateFieldValues`), so both give the same plain message:
    - **Credit score** stays within the **base FICO range, 300–850**, as `guarantor.fico` already set. Industry-specific FICO scores (Auto, Bankcard) run 250–900, but the lender policies quote base scores.
    - **Numbers and amounts are never negative,** even on questions that set no minimum, such as years licensed and trucks operated.
    - **Dates can't be in the future.** Every date we ask is a past event: when a business started, when a bankruptcy ended.
    - **A model year can be up to next year,** through a new `validation.maxFromCurrentYear` (1 for `equipment.year`).
    - **PayNet keeps only "0 or more".** Public sources disagree on its scale (500–800 is the most quoted), so no maximum is invented.
    - **Messages** read like "Enter a number from 300 to 850.", "This date can't be in the future." and "Answer this question."
  - **Required answers:**
    - Core questions that apply are required, except PayNet and the bankruptcy discharge date, which are optional by design (D-080).
    - The new-business form, the loan request form and both edit forms block saving and mark each problem. A count at the top says "N answers need attention. Nothing has been saved yet."
    - Native browser validation is off, so the plain messages always show.
  - **The loan request form asks for missing profile answers:** a "Still needed from the business profile" card holds any required profile answers the business lacks. They're saved to the business before the request, so the check can't stop on them.
  - **When a check stops on missing answers:**
    - The page says "Lenders weren't checked: N answers are missing" and gives a button for each page with missing answers: **Add business details** and **Add loan details**. The questions aren't listed in the notice.
    - The button opens the edit page with those questions highlighted.
    - If only business details were missing, saving them checks lenders and returns to the loan request.
    - The run's own message is one sentence: "2 answers are missing: A and B. Answer them, then check lenders again."
  - **Two new edit pages:** **Edit business details** (`/businesses/:id/edit`) and **Edit loan request** (`/businesses/:id/applications/:appId/edit`, which checks lenders again on save). They're linked from the business page and the loan request header. Only changed answers are sent, and a cleared answer is sent as a clear.
- **Alternatives considered:**
  - listing the missing questions in the failed-check notice and answering them there (tried; the user preferred a link to the page they belong on);
  - per-field browser validation;
  - accepting the industry FICO range of 250–900;
  - a maximum PayNet score.
- **Why:**
  - **User direction:** a future start date and empty answers passed the forms, and a failed check showed a run-on sentence with no way forward.
  - **Shared rules:** they keep the browser and the API from disagreeing.
- **Consequences:**
  - The API's validation messages changed from "must be at least 300" to plain sentences.
  - Existing databases pick up the model-year limit on the next `pnpm db:seed:fields` (or `pnpm db:seed`).
  - A deal without a personal guarantor still asks the guarantor questions on the business profile form, which doesn't know the deal yet.
- **Source:** user direction; FICO ranges: [Experian, credit score ranges](https://www.experian.com/blogs/ask-experian/credit-score-ranges/), [myFICO, FICO Score versions](https://www.myfico.com/legal/fico-score-versions); PayNet range: [Credit Strong](https://www.creditstrong.com/what-is-a-good-paynet-score/)

### D-088 — Follow-up questions on screen: ranked panels, a per-lender dialog, and Withdraw  (2026-11-29)
- **Area:** ui / matching
- **Decision:** Puts D-015, D-080 and D-084 on screen:
  - **The business page's "Answer more questions":**
    - offers unanswered *extended* profile questions that published lenders check, ranked by D-031's impact (`GET /form-fields?scope=profile&tier=extended&ranked=true`), each with "Checked by N lenders";
    - saves to the business profile (`PATCH /businesses/:id`);
    - doesn't re-check open loan requests. Each one shows "Answers changed since the last check" (D-087) until the reviewer checks lenders again.
  - **The loan request page's "Answer more questions":**
    - offers the questions the last check ranked by what they could change for this request (`nextQuestions`), with "Could change N lenders' answers";
    - before such a ranking exists, falls back to the impact ranking of extended questions;
    - saves through `POST /applications/:id/answers`, which re-checks only the lenders those fields affect.
  - **On a card:** a lender that needs information, or is eligible with a better pending program, offers "Answer N questions to confirm" or "Answer N questions for <program>". The button opens a dialog with that lender's questions (`GET /applications/:id/lenders/:lenderId/questions`), each marked "Needed for <program>".
  - **Both panels:** show four questions at a time ("Show N more"), hide follow-on questions until their show-condition holds (D-025), and save only the answers given, so skipping a question never stores a blank. While a check runs, saving waits with "Wait for the current check to finish", matching the 409 `run_in_progress` (D-086).
  - **Withdraw:** a submitted request has **Withdraw**, confirmed in a dialog that says it won't be checked again, even on a policy change, and that its results stay for reference.
- **Alternatives considered:**
  - one long form of every extended question;
  - re-checking every open loan request when a profile answer is saved on the business page;
  - asking for a reason when withdrawing.
- **Why:** The user asked for core questions first, with more questions offered by rank on each business and loan request page. Ranking by what an answer could change for this request puts the questions that decide lenders first. Saving profile answers without re-checking keeps the reviewer in control of when lenders are checked.
- **Consequences:** A profile answer given on the business page reaches a loan request's results only after **Check lenders again**. A per-lender retry for a failed check is still left out (D-087).
- **Source:** user direction (core questions first, more by rank on each page; follow-ups in scope); D-015; D-031

### D-087 — The results page during a check, after edited answers, and after a lender's policy change  (2026-11-29)
- **Area:** ui
- **Decision:** Builds on D-085 and D-086. On the loan request page:
  - **While a check runs:** a banner shows "Checking 5 lenders… 3 done". If earlier results exist, they stay on screen, and the banner says they're from the last finished check. A first check says results appear when every lender has been checked. There are no partial results.
  - **Edited answers:** when answers changed after the results were worked out, an amber notice names them by label, counting any without a label instead of showing a field key. It offers **Check lenders again**.
  - **Checking again:** a submitted request offers **Check lenders again** in its header while no check is running. The changed-answers notice carries the button instead, so it appears once. A withdrawn request offers nothing. After a failed check, the red banner explains it and no empty results box contradicts it.
  - **A failed lender's card** shows its message once and no fit score.
  - **A lender's policy change:** a card whose result changed after a policy re-check says "Updated after <lender> changed its policy on <date>." Each card lists its earlier results under a collapsed "Earlier results (N)", in plain words.
  - **Failed checks:** the "Could not check" group tells the reviewer to check lenders again to retry.
- **Alternatives considered:**
  - streaming each lender's result in as it finishes;
  - checking again automatically whenever an answer changes;
  - a separate history page.
- **Why:** Results must always come from one finished check, as D-086 requires. A reviewer who edits an answer needs to know the results no longer match it, and an amber notice is the colour this app uses for things needing attention (D-052).
- **Consequences:** A failed lender is retried with a full new check. A per-lender retry is left out.
- **Source:** implementation finding; user direction (re-checks and plain language)

### D-086 — Results come from finished checks only; a scoped check waits for a running one; demo failures are opt-in  (2026-11-29)
- **Area:** matching / workflow / api
- **Decision:** Fixes found when reviewing the underwriting work (D-083, D-084):
  - **Finished checks only:** a lender's latest result, its earlier results, and the result a policy re-check carries over all come from `completed` runs. A cancelled run's partial results, or a run still checking lenders, never mix with finished ones.
  - **While a check runs:** `GET /applications/:id/results` keeps the last finished results and adds `checking` (`runId`, status, lenders done out of total).
  - **Answers edited after a check:** the same response lists them in `answersChangedSinceCheck`. It compares the current answers with the features the newest finished check saved, asked fields only, since derived values move with the date.
  - **A scoped check waits:** a follow-up check (`POST /applications/:id/answers`) is refused with **409** `run_in_progress` while another check on the same loan request is unfinished. The refusal comes before anything is saved. Only a full submit cancels a check in progress.
  - **One re-check per version:** a `recheck` run records `recheck_version_id`, unique per loan request (migration `0011`). A retried `recheck-lender-batch`, or a repeated publish trigger, finds the runs it already finished and skips them.
  - **Demo failures are opt-in:** the submit route accepts `failOnceLender` and `alwaysFailLender` only when the API runs with `ENABLE_FAULT_INJECTION=1`. Otherwise it answers **422** naming the setting.
  - **Viewing results loads no policy,** except for eligible lenders with a better pending program. Ranking the next questions needs their tier list.
- **Alternatives considered:**
  - showing a running check's results as they arrive, mixed with older ones;
  - letting a follow-up cancel the full check, or queueing it behind it;
  - ignoring the demo switches silently when the setting is off.
- **Why:**
  - **Mixed results mislead:** after an edit, a page could show some lenders checked with the new credit score and others with the old one, and nothing said so.
  - **Cancelling hurts:** a follow-up that cancels a full check leaves the lenders it hadn't reached unchecked.
  - **Retries:** a retried re-check batch wrote duplicate history.
  - **Shared servers:** anyone could make real checks fail on one.
- **Consequences:** A newly submitted loan request shows no results until its first check finishes. The screen shows progress from `checking` instead. A follow-up answer sent during a check has to be sent again after it finishes.
- **Source:** implementation finding (review of the underwriting work)

### D-085 — Business portal screens: registry-driven forms, live run progress, and plain-language match cards  (2026-11-29)
- **Area:** ui
- **Decision:** Builds the `/businesses/*` portal screens from the active field catalog and shadcn/ui components using only `src/index.css` colour tokens:
  - **`FieldInput` & `FieldFormList`:** renders one plain-language control per field type (number, currency, percent, date, yes/no toggle, searchable Command popover for US states / industry / equipment taxonomies / enums) and hides fields whose `askWhen` evaluates false via `isFieldAsked` from `@lender-match/core/browser`.
  - **Intake flow:** `/businesses/new` asks only core `profile` questions grouped into Business details, Personal guarantor, and Business credit; `/businesses/:id/applications/new` asks only core `deal` questions and immediately submits underwriting (`Check lenders`).
  - **Results page (`/businesses/:id/applications/:appId`):** polls `GET /runs/:id` while checking (`"Checking N lenders… M done"`), groups results into **Eligible**, **Needs more information** (amber `flag` token), **Not eligible** (red `destructive` token), and **Could not check**, shows a `0–100` fit-score meter (with `"Provisional"` badge when applicable), expandable plain-language criteria with quoted PDF sentences and page numbers, `"The lender will also ask for"`, `"Also noted by this lender"`, and a collapsed `"Details for support"` disclosure (D-052, D-057).
- **Alternatives considered:**
  - hand-coding static form inputs per field;
  - showing one giant profile + deal form on every loan request.
- **Why:** Registry-driven inputs stay automatically in sync as reviewers add new extended fields (D-055), and reusing business profiles keeps repeat loan requests short (D-030).
- **Consequences:** Extended follow-up sections, per-lender confirmation dialogs, policy-update banners, and withdrawal plug directly into `BusinessDetailPage`, `ApplicationPage`, and `ResultGroups`.
- **Source:** user direction; brief (loan application form, application detail view, matched/unmatched criteria with reasoning); D-052, D-057

### D-084 — Automated diff-scoped re-checking when a lender publishes a new policy version  (2026-11-29)
- **Area:** workflow / matching
- **Decision:** Publishing a policy version (`POST /versions/:id/publish`) triggers the `recheck-lender` Hatchet workflow with `{ lenderId, versionId, previousVersionId }`. For every open `submitted` application (skipping `draft` and `withdrawn`):
  - **First published version:** every open submitted application is re-evaluated.
  - **Updated version:** `classifyRecheckApps` computes `diffPolicies(previous, new)` (D-048):
    - Added/removed programs, program rank/condition/rate-note changes, added/removed non-info rules, or changes to `whenMissing`/`severity` re-check every open application with a prior result.
    - Value/message-only changes on unchanged rule identities re-check only open applications that have an answer for any field (or derived-field source via `askedSourcesFor`) read by the changed rules; unaffected applications carry over their prior result with `carried_from_version_id`.
    - Info-only changes (`doc_requirement`, `pricing`, `manual_check`) carry over the prior eligibility outcome with `carried_from_version_id` while refreshing `also_asks`.
  - Affected applications are fanned out into parallel `recheck-lender-batch` child tasks (3 retries) that write new `recheck` runs so earlier results remain visible in history.
- **Alternatives considered:**
  - a manual "Check again" button on every application;
  - eagerly re-evaluating every application on every publish regardless of what changed.
- **Why:** Keeps open deals current when a lender updates thresholds while avoiding unnecessary recomputation for unaffected deals and preserving audit history.
- **Consequences:** `GET /applications/:id/results` exposes `updatedAfterPolicyChange` and `earlierResults` per lender so the UI can highlight policy-driven changes.
- **Source:** user direction; D-048

### D-083 — The `underwrite` workflow: parallel per-lender children, retries, worker policy cache, and scoped follow-ups  (2026-11-29)
- **Area:** workflow / api
- **Decision:** Implements D-004's `underwrite` workflow as plain step functions with thin Hatchet wrappers (`packages/workflows/src/underwrite/`):
  1. `validate-application` (0 retries): checks core completeness (`checkCompleteness`); incomplete applications throw `NonRetryableError` so the run fails immediately with the missing field messages.
  2. `derive-features`: derives features once as of `as_of`, saves the snapshot and `total_lenders` on `underwriting_runs`, and resolves published targets (all published lenders or scoped `lenderIds`).
  3. `evaluate-lenders`: chunks targets by `LENDERS_PER_CHILD` (default `1`) and fans out `evaluate-lender` child tasks in parallel via `Promise.allSettled`. Each child retries up to 3 times (`factor: 2, maxSeconds: 4`), uses a per-worker cache (`createPolicyCache`) of precompiled policies (`compilePolicy`) and taxonomy indexes keyed by immutable `policy_version_id`, upserts results on `(run_id, lender_id)`, and increments `completed_lenders`. Optional `failOnceLender` and `alwaysFailLender` inputs support reproducing retries and isolated partial failures.
  4. `rank-and-persist`: persists `status: 'error'` rows (`"We couldn't check this lender right now. Try again."`) for any exhausted child without affecting other lenders, then marks the run `completed`.
  - **Concurrency:** `1` per `input.applicationId` with `CANCEL_IN_PROGRESS`; `startUnderwriting` also marks prior open DB runs `cancelled`.
  - **API:** `POST /applications/:id/submit` (202 `{ runId, hatchetRunId }`), `GET /runs/:id` (progress), `GET /applications/:id/results` (ranked latest results, history, and `nextQuestions`), `GET /applications/:id/lenders/:lenderId/questions` (D-015), `POST /applications/:id/answers` (routes profile/deal answers to their owners and triggers a scoped `follow_up` run for only the affected lenders), and `GET /form-fields?ranked=true`.
- **Alternatives considered:**
  - evaluating all lenders inside a single monolithic workflow step;
  - failing the entire underwriting run when one lender child exhausts retries;
  - passing full policy and criteria payloads through Hatchet task outputs.
- **Why:** Demonstrates Hatchet parallelism, retries, cancellation, and failure isolation while keeping Hatchet payloads small (IDs only) and Postgres the source of truth.
- **Consequences:** Pure local rule evaluation could run synchronously at high QPS (§3), while this boundary provides the natural seam for future bureau pulls and live lender APIs.
- **Source:** brief (Hatchet parallelism and retry logic, underwriting API); D-004, D-010, D-015

### D-082 — Businesses and loan-applications REST API with grouped answers and brief models  (2026-11-29)
- **Area:** api / data
- **Decision:** Exposes business profile and loan request CRUD endpoints (`/businesses`, `/businesses/:id`, `/businesses/:id/applications`, `/applications`, `/applications/:id`, `/applications/:id/withdraw`, plus active-only `/form-fields?scope=&tier=`). Core validates submitted values against active `field_definitions` and returns 422 `{ error: { code: "validation_failed", fields } }` on invalid options, ranges, dates, derived keys, or mismatched scopes. Read endpoints return flat `answers`, `grouped` (`{ business, guarantor, credit, loan, equipment, extended }`, where `deal.*` shares the `loan` bucket and `extended` holds `tier === 'extended'` keys), and typed brief models (`BusinessProfile`, `Guarantor`, `BusinessCredit`, `LoanRequest`, `MatchResult` in `packages/core/src/applications/`):
  - `BusinessProfile` ← core `business.*` fields + `extra`
  - `Guarantor` ← core `guarantor.*` fields + `extra`
  - `BusinessCredit` ← core `credit.*` fields + `extra`
  - `LoanRequest` ← core `deal.*`, `loan.*`, and `equipment.*` fields + `extra`
  - `MatchResult` ← persisted `match_results` row extending `LenderMatch` with `error` status support and `carriedFromVersionId`
- **Alternatives considered:**
  - flat key/value responses only without grouped brief models;
  - separate endpoints for saving extended follow-up fields before applications exist.
- **Why:** Matches the data model entities asked for in the brief while keeping the API's dynamic catalog write path and validation uniform.
- **Consequences:** `DELETE /applications/:id` refuses submitted or withdrawn applications (`409 not_draft`); editing a withdrawn request returns `409 withdrawn`. `loadPublishedPolicies(db, lenderIds?)` loads published lender policies in at most three SQL queries so matching never touches drafts or archived versions (D-056).
- **Source:** brief (API specification and data model considerations); D-050, D-056

### D-081 — Registry-driven `field_values` table and single guarantor per business  (2026-11-29)
- **Area:** data / policy-model
- **Decision:** Supersedes D-012's proposal to store core application attributes in typed columns and settles the §5 guarantor question. All profile answers (`owner_type = 'business'`) and request answers (`owner_type = 'application'`) live in one `field_values` table keyed by `(owner_type, owner_id, field_key)` referencing `field_definitions.key`, alongside `businesses`, `loan_applications`, `underwriting_runs`, and `match_results`. Each business models one primary personal guarantor for now; supporting multiple equity-holder guarantors is deferred to §3.
- **Alternatives considered:**
  - typed SQL columns on `businesses` and `loan_applications` for the 23 core fields plus a JSONB overflow bag;
  - a child `business_guarantors` array table from day one.
- **Why:** Forms are generated dynamically from `field_definitions` and reviewers add new extended fields when onboarding lenders (D-055). One `field_values` write path validates every field uniformly and lets new questions work without database migrations, while keeping per-business profile fields reusable across requests (D-030).
- **Consequences:** Cross-applicant SQL filtering on arbitrary fields would require JSONB expressions or materialized columns later (§3). Only active fields are accepted for writes and form listings (D-056).
- **Source:** user direction; D-012, D-030, D-056

### D-080 — Core questions first (with PayNet and open bankruptcy date optional) and impact-ranked follow-up questions  (2026-11-29)
- **Area:** matching / ui
- **Decision:** Application completeness requires every active `core` field that is in play (`askWhen` holds; `guarantor.*` skipped when `deal.has_guarantor` is `false`), except `credit.paynet` and `guarantor.bankruptcy_discharge_date` which stay optional so missing PayNet triggers fallback tiers and open bankruptcies stay open (D-032). After a match run, `rankNextQuestions` ranks unanswered fields in play for non-ineligible lenders: `1.0` if blocking the pending program of a `needs_info` lender, the program-position score gain (`[0, 1]` as a share of 30 points) if blocking a `pendingBetter` program on an `eligible` lender, and `0.25` for soft `unknown` rules, capped at `1` per lender and summed across lenders. Per-lender follow-ups (`lenderFollowUps`, D-015) drop failed programs and order unresolved `appliesWhen` conditions first, then hard unknowns, then soft unknowns by best program rank.
- **Alternatives considered:**
  - asking all core and extended fields up front;
  - ranking follow-up questions only by static lender count rather than live match impact.
- **Why:** Keeps initial intake short while prioritizing the single unanswered question most likely to turn a pending lender into eligible or unlock a better tier.
- **Consequences:** Derived unknowns expand to their missing askable inputs (`askedSourcesFor`), so `credit.comparable_credit_ratio` or `guarantor.years_since_bankruptcy` map directly to the question the user needs to answer.
- **Source:** user direction; D-015, D-016, D-031, D-032

### D-079 — Fit-score formula: 50% headroom, 30% program position (redistributed for single-program lenders), 20% soft rules  (2026-11-29)
- **Area:** matching
- **Decision:** Settles the §5 fit-score question. `ineligible` lenders score `0`. Otherwise, `computeFitScore` scores the winning program (`bestConfirmed`, or `pendingBetter` marked `provisional` for `needs_info`) out of `100`:
  - **Multi-rank lenders (`distinctRanks > 1`):**
    - **50 × average headroom** across passing `min`, `max`, `between`, and `lookup` checks, each normalized and clamped to `[0, 1]` (scales: `100` for `guarantor.fico` and `credit.paynet`, `5` for `years` fields, `1.0` for `ratio` fields, and `max(|limit|, 1)` for amounts, equipment ages, terms, and mileage; `0.5` if none apply).
    - **30 × program position:** `1 − rankIndex / (distinctRanks − 1)` where `rankIndex` is 0-based among distinct ranks (so best rank = `1.0`, worst rank = `0.0`, and shared ranks such as Apex `Standard A` and `Medical A` tie cleanly).
    - **20 × soft-rule share:** passed applicable `soft` rules divided by total applicable `soft` rules (`1` when none).
  - **Single-program / single-rank lenders (`distinctRanks === 1`, e.g. Falcon, Advantage+):** redistribute the 30 program-position points proportionally across headroom and soft rules — `((50 × headroom + 20 × soft) / 70) × 100` — so they are not artificially capped at `85/100`.
- **Alternatives considered:**
  - fixing single-program lenders at `0.5` program position (which capped their maximum score at `85/100` even on ideal deals);
  - giving single-program lenders `0` (which unfairly penalized them) or `1.0` (which inflated weak deals).
- **Why:** Proportional redistribution lets single-program lenders reach up to `100` on strong deals while multi-rank lenders span the full `0.0–1.0` tier scale.
- **Consequences:** Threshold headroom measures policy comfort (margin above published minimums), not rate quality or approval probability, so a lenient credit box can outscore a prime lender until funded-deal weights replace it (§2, §3). Tested in `fit-score.test.ts` and `seed-scenarios.test.ts`.
- **Source:** discussion; implementation finding (Falcon and Advantage+ single-program scoring)

### D-078 — Program selection shows a better pending program beside the best confirmed one; `eligible` is true only when confirmed  (2026-11-29)
- **Area:** matching
- **Decision:** Settles the §5 best-program question. For each policy (`policy.programs`, or one implicit `Standard` program at rank `1` when empty), lender-wide and program rules combine and classify candidate programs whose `appliesWhen` is not `false`: `out` (any hard fail), `pending` (no hard fail, at least one missing condition field or hard `unknown`), or `confirmed` (all hard checks pass).
  - **`eligible` is `true` only when `status === 'eligible'`** (a confirmed program exists). `bestConfirmed` is the lowest-rank confirmed program (tie-break: highest fit score), and `pendingBetter` is the best `pending` program ranked strictly above `bestConfirmed` (e.g. `Standard B` confirmed, `Medical A` pending).
  - **`needs_info` sets `eligible: false`, `provisional: true`**, `bestConfirmed: null`, `pendingBetter` to the top pending program, and summarizes `"We need N more answer(s)"`.
  - **`ineligible` sets `eligible: false`, `fitScore: 0`**, taking its reasons from the closest `out` program (fewest hard fails, tie-break lowest rank).
- **Alternatives considered:**
  - dropping pending tiers silently whenever a lower fallback tier passes;
  - setting `eligible: true` when `status === 'needs_info'`.
- **Why:** Users want both a conservative yes/no (`eligible`) and visibility into a better rate tier unlocked by one missing answer (such as PayNet or years licensed).
- **Consequences:** `rankMatchResults` orders `eligible` → `needs_info` → `ineligible`, then by `fitScore` descending, then `lenderName`.
- **Source:** user direction; lender PDFs (`apex_commercial_capital.md`, `stearns_bank.md`)

### D-077 — Credit-score bureaus share one field, `guarantor.fico`  (2026-11-29)
- **Area:** policy-model / matching
- **Decision:** Settles the §5 credit-score provider question. TransUnion (`citizens_bank.md`), FICO v5 Equifax (`advantage_plus_financing.md`), and general FICO scores are all evaluated against the single core field `guarantor.fico`.
- **Alternatives considered:** separate per-bureau credit score fields (`guarantor.transunion`, `guarantor.equifax_v5`).
- **Why:** Collecting separate bureau scores up front would triple credit-score questions on the application form when applicants typically know only one personal score.
- **Consequences:** A lender-specific bureau check becomes a single-field approximation; bureau selection can be added later as enrichment sources (`D-030`) integrate.
- **Source:** discussion; lender PDFs (`citizens_bank.md`, `advantage_plus_financing.md`)

### D-076 — Typed operators are checked directly through a registry; JSONLogic handles conditions and expressions  (2026-11-29)
- **Area:** matching / architecture
- **Decision:** Check operators (`min`, `max`, `between`, `in`, `not_in`, `is_true`, `is_false`, `lookup`, `expression`) are evaluated directly via a strongly typed registry (`OPERATOR_EVALUATORS` in `packages/core/src/matching/operators/registry.ts`), one module per operator, rather than compiling typed rules into JSONLogic. JSONLogic (`evaluateJsonLogic` / `evaluateCondition`) handles `appliesWhen`, `askWhen`, and `expression` rules with Kleene 3-valued short-circuiting (`true OR unknown → true`, `false AND unknown → false`, e.g. Stearns' Comp Debt) and taxonomy hierarchy matching. `toNested(features)` is built once per evaluation, and `compilePolicy` / `buildTaxonomyIndex` precompile expressions (`engine.build()` + cached vars) and ancestor maps for worker reuse.
- **Alternatives considered:** converting typed rules into JSONLogic before evaluation (considered in D-029).
- **Why:** Direct typed evaluation preserves exact `actual` and `limit` values for plain-English explanations (`explainCriterion`), keeps normalized headroom calculation clean, and enforces at compile time that every check operator has an implementation and test.
- **Consequences:** Adding a new check operator means adding one enum entry, one Zod variant, one operator file + test, and registering it in `OPERATOR_EVALUATORS`.
- **Source:** discussion; D-011, D-029; lender PDF (`stearns_bank.md` Comp Debt)

### D-075 — A requested term above a lookup table's maximum fails and names the maximum  (2026-11-29)
- **Area:** matching
- **Decision:** Settles the §5 lookup-maximum question. In `lookup` rules (such as Citizens Bank's term matrices), the first row whose dimension matchers all hold sets the maximum allowed value. `max: null` ("not offered") fails; a requested value above `max` fails and its criterion explanation names the maximum (e.g. `"Term not met: maximum allowed is 48 months, and yours is 60 months"`). Missing dimension inputs or rows with no match yield `unknown`.
- **Alternatives considered:** marking the deal eligible and returning a counter-offer at the table's maximum term.
- **Why:** Counter-offers change the applicant's requested loan terms and belong in a dedicated counter-offer feature rather than turning an ineligible term request into `eligible: true`.
- **Consequences:** Counter-offers remain deferred; Citizens rejects requests exceeding the row's term cap with an actionable maximum.
- **Source:** brief; lender PDF (`citizens_bank.md` p1 term tables)

### D-074 — An applicant's group code that is an ancestor of a rule's code gives UNKNOWN  (2026-11-29)
- **Area:** matching
- **Decision:** Settles the §5 group-code question. Matching uses `ancestorsAndSelf` so a rule naming a parent code (`trucking`) matches any child (`otr_trucking`, D-017). When an applicant selects a parent/group code (such as `trucking` or `medical_equipment`) and a rule (`in`, `not_in`, `lookup`, or taxonomy condition) names a stricter child code (`otr_trucking`, `fad_medical`), the evaluator returns `unknown` (`ancestor_ambiguous`) naming the field rather than silently passing or failing.
- **Alternatives considered:** hiding group codes in the form picker, or silently treating a broad parent code as non-matching.
- **Why:** Silently passing `trucking` past an `otr_trucking` exclusion would send ineligible OTR trucking deals to Stearns, while rejecting it outright would turn away local trucking deals. Returning `unknown` prompts the operator to pick the specific type.
- **Consequences:** Tested in `in.test.ts`, `not-in.test.ts`, `lookup.test.ts`, and `seed-scenarios.test.ts`.
- **Source:** D-017, D-033; implementation finding (`stearns_bank.md` Restrictions, `apex_commercial_capital.md` `fad_medical`)

### D-073 — Three areas in the web app: landing page, lender portal and business portal  (2026-11-29)
- **Area:** ui
- **Decision:** The web app is split into three areas, with every browser route centralized in `apps/web/src/lib/paths.ts`:
  - **`/` (landing page):** slim header (`Lender Match` home link, portal links, theme toggle), hero with a static example match preview, a three-step "How it works" section, eight feature cards in plain words, and direct links to both portals.
  - **`/lenders/*` (lender portal, `LenderShell`):** holds all policy management screens moved from the root: `/lenders` (list), `/lenders/upload` (was `/`), `/lenders/uploads/:id` (was `/documents/:id`), `/lenders/:id`, and `/lenders/versions/:id` (was `/versions/:id`, keeping the wide split-pane review layout). Nav: `Lenders` and `Upload a policy`, with a `Switch to the business portal` link in the header.
  - **`/businesses/*` (business portal, `BusinessShell`):** starts with `/businesses` and `/businesses/new` placeholders while the matching engine and business flows are built. Nav: `Businesses` and `Add a business`, with a `Switch to the lender portal` link in the header.
  - Unknown paths (`*`) redirect to `/`. API routes (`/api/documents`, `/api/versions`, `/api/lenders`) stay unchanged.
- **Alternatives considered:**
  - keeping policy upload at `/` and adding a Businesses nav tab alongside Upload and Lenders;
  - keeping `/documents/:id` and `/versions/:id` at the top level outside `/lenders/*`;
  - showing businesses' loan applications inside the lender portal.
- **Why:**
  - **User direction:** policy management and business underwriting serve different workflows, and lenders do not see businesses' applications.
  - **Clear entry point:** a dedicated landing page explains how the platform turns PDFs into approved rules and matches applications before asking the user to pick a portal.
  - **Centralized paths:** defining `lenderPaths` and `businessPaths` in one file prevents route drift as more business and application pages are added.
- **Consequences:**
  - Old top-level bookmarks (`/documents/:id`, `/versions/:id`) redirect to `/` rather than being aliased.
  - Any new web screen adds its route and link helper to `apps/web/src/lib/paths.ts`.
- **Source:** user direction

### D-072 — The app starts and reviews without an OpenAI key  (2026-11-29)
- **Area:** architecture / api
- **Decision:** The API creates its model client only when the one action that needs it first runs: checking a reviewer's new question (D-055). Without `OPENAI_API_KEY`, that request answers **503** `model_unavailable`, and the app tells the reviewer to pick an existing question. Everything else works: the lenders, review, publishing and seeding. The worker already builds its client on its first task. A PDF read without a key fails with a plain message saying the server isn't connected to the reading service.
- **Alternatives considered:**
  - requiring the key at startup;
  - a fake reviewer that approves every question.
- **Why:** A fresh clone should run from the README with only Docker. The seed data exists so the app works without the model (D-063).
- **Consequences:**
  - Found while checking a fresh clone, along with an ignore rule for uploads (`storage/`) that also hid the PDF storage source folder. It's now anchored to the repo root (`/storage/`).
  - A fresh clone is checked by hand: clone, install, migrate, seed, start the API.
- **Source:** implementation finding

### D-071 — Extraction is scored against the reviewed seed policies; one smoke test covers upload to draft  (2026-11-29)
- **Area:** process
- **Decision:**
  - **`pnpm eval:extraction`** compares the model's output for each lender with that lender's reviewed seed policy (D-063), rule by rule, using the scorer that compared prompt versions.
    - A rule is **exact** when program, field, operator, value, condition and strictness all match, after aligning program keys by name and rank. It's **close** when program, field and operator match.
    - **Precision** is exact rules over rules extracted; **recall** is exact rules over rules in the reviewed policy.
    - By default it scores each lender's latest stored run, so it costs nothing and needs no PDFs. `--live` reads the PDFs again.
  - **The smoke test** (`steps.db.test.ts` in workflows) runs an uploaded PDF through every ingest-policy step against a real Postgres, the real repositories and local storage. Only the model calls are faked, with the prompt's worked example as the answer. It checks that a draft ready for review comes out, with the run marked ready.
- **Alternatives considered:**
  - a separate hand-labelled answer key;
  - scoring on every `pnpm test` (needs the model, or committed model outputs that contain lender contact details);
  - an HTTP-level smoke test through Hatchet.
- **Why:**
  - **The reviewed policy is the truth we ship,** so scoring against it measures how much review work the model leaves.
  - **Rules the reviewer added count as misses on purpose**: they're work the model didn't do.
  - **Hatchet is left out of the smoke test** because each step is a plain function (D-049). Running it would need the Hatchet engine in CI without testing anything of ours.
- **Consequences:** Recall is lowered by review choices as well as model misses, e.g. Falcon's five rating programs folded into one (D-066). Results from 2026-11-29 are in the README.
- **Source:** user direction; implementation finding

### D-070 — Edited rules can be approved, programs can be renamed, and long pages have "Back to top"  (2026-11-29)
- **Area:** ui
- **Decision:**
  - **Approving an edited rule:** a rule a reviewer changed (status "Edited") now offers **Approve**, alongside Reject, on its card and in the bulk bar (D-061). Approving it confirms the change. "Your decisions" still lists it under the rules that were changed, because it keeps the rule as read (D-054). Every status badge explains itself on hover or focus.
  - **Renaming a program:** each program on a draft has **Rename**, a small dialog with the name filled in. It refuses a blank name, or one another program in the policy already has (ignoring case and spacing). It saves through `PATCH /programs/:id`, and the rules stay as they are.
  - **Back to top:** after scrolling about a screen down, any page shows a **Back to top** button in the bottom-right corner.
- **Alternatives considered:**
  - treating "Edited" as already approved, with no action;
  - editing a program's other details (description, rate note, conditions) in the same dialog;
  - a sticky header with the tabs instead of a back-to-top button.
- **Why:**
  - **User direction.** A second reviewer, or one checking seeded policies, needs to confirm a change someone else made, and couldn't.
  - **Names only:** conditions are JSONLogic, which reviewers don't edit (D-053).
- **Consequences:** "What changed" matches programs by name (D-048), so a renamed program shows as one removed and one added.
- **Source:** user direction

### D-069 — Citizens Bank: how the policy was read  (2026-11-29)
- **Area:** policy-model
- **Decision:** Readings made while reviewing Citizens (`citizens_bank.md` p1–2):
  - **Total relationship ("$75,000 ALL IN"):** approximated by `loan.amount`: Tier 1 at most $75,000, both Tier 2 programs at most $50,000. Existing exposure with the bank isn't asked.
  - **Tier 3** ("$75,000 - $1,000,000 or those that don't fit in the above tiers") is at most $1,000,000 with no minimum, because it also takes smaller deals that miss Tiers 1–2.
  - **Term tables** are `lookup` rules on `loan.term_months`, one per equipment group. A new question, `equipment.mileage`, drives the Class 8, medium-duty and light-duty mileage rows and the dump, medium and light mileage limits. Model years older than a table's last row are **not offered**. "New" means model year 2025 or later. The Class 8 row "601,001 - Above" is read as from 600,001, which closes the gap the typo leaves. In the construction table, Light 2006–2014 is blank in the source, so it's not offered.
  - **"Over 5 years' discharged"** is at least 6 whole years since the bankruptcy.
  - **Homeownership** is required on Tier 1 and the Start up Program, through a new question `guarantor.owns_home`. The Non Homeowner Program instead needs **5 years at the current residence** (`guarantor.years_at_residence`).
  - **Start-up industry experience:** "5 years verifiable industry experience if other industry" is `guarantor.industry_experience_years` ≥ 5 when the industry isn't trucking. The Class A CDL for trucking is an underwriter check.
  - **Owners with 10%+ must guarantee** is covered by "has a guarantor"; one guarantor per application for now (§5). **"Customers must be US Citizen"** is the guarantor's citizenship.
  - **Cannabis "not desired"** is a hard rule (D-041). GPS, insurance, hours, condition, restaurant franchises, medical doctors and refinances are underwriter checks.
- **Alternatives considered:** a total-relationship question; Tier 3 as $75,000–$1,000,000 only; allowing models older than a table lists.
- **Why:** Each reading follows the lender's words as closely as the fields allow. Where they're silent (older models, blank cells), the safer reading is "not offered", which an underwriter can override.
- **Consequences:** A deal with other Citizens debt can pass Tier 1 here but fail at the bank. Four new questions: mileage, owns home, years at residence, and industry experience (shared with Advantage+).
- **Source:** lender PDF (`citizens_bank.md` p1 term tables, p2 tiers and other credit guidelines)

### D-068 — Apex Commercial Capital: how the policy was read  (2026-11-29)
- **Area:** policy-model
- **Decision:** Readings made while reviewing Apex (`apex_commercial_capital.md` p1–2):
  - **"With personal guarantee":** the Standard, Medical and A+ grids apply only when there's a guarantor. **Corp. Only** applies only when there isn't.
  - **Medical** programs apply to the healthcare industry group, and need **time licensed** (5 years for A, 2 for B) through a new question, `guarantor.years_licensed`, in place of time in business.
  - **Amount ranges** come from each rate grid: from $10,000 to the grid's top band (A, Medical A and A+ $500,000; B and Medical B $250,000; C $100,000).
  - **App-only limits** ("App-only up to $200,000") are document requirements above the limit (D-026), as the grids' own "required over $200,000" lines say.
  - **A+ "Eligible Industries/Equipment Types"** is one list: the deal qualifies if its industry **or** its equipment is on it.
  - **Ranks:** A+ first (best rates), then A and Medical A (shared rank, D-020), B and Medical B, then C. Corp. Only never competes with the guarantee grids.
  - **"50% revolving available"** and "25% Max soft costs" are underwriter checks; commissions and "90 days deferred" aren't requirements.
- **Alternatives considered:** separate required industry and equipment lists for A+; no amount ranges; Medical open to every industry.
- **Why:** The grids name their audience in their titles ("WITH PERSONAL GUARANTEE", "MEDICAL"), and a rate grid's bands are the amounts it offers.
- **Consequences:** Conditions name group codes such as `healthcare` and `trucking`. As D-017 says, matching must treat a group code as covering its children.
- **Source:** lender PDF (`apex_commercial_capital.md` p1 Standard and Corp. Only, p2 Medical and A+)

### D-067 — Advantage+ Financing: how the policy was read  (2026-11-29)
- **Area:** policy-model
- **Decision:** Readings made while reviewing Advantage+ (`advantage_plus_financing.md`). This settles the §5 question:
  - **"Non-Trucking Applications"** in the title is a hard rule excluding the trucking group.
  - **"Minimum industry experience (years)? 3 years"** uses a new question, `guarantor.industry_experience_years`, shared with Citizens.
  - **"Prefer secondary source(s) of income: working spouse/PG, pension"** isn't used: preferring a working spouse screens on marital status, a protected characteristic (D-039).
  - **Credit range A to B-, 10% down, the start-up security deposit and the preferred 7 years' trade history** are underwriter checks: they're the lender's own grading or deal terms, not facts the applicant gives.
- **Alternatives considered:** ignoring the title; a soft rule for the income preference.
- **Why:** The title states who the profile is for. The fair-lending check (D-039) already blocks questions about marital status.
- **Consequences:** None beyond the readings.
- **Source:** lender PDF (`advantage_plus_financing.md`)

### D-066 — Falcon Equipment Finance: how the policy was read  (2026-11-29)
- **Area:** policy-model
- **Decision:** Readings made while reviewing Falcon (`falcon_equipment_finance.md`). This settles the §5 question on the credit rating:
  - **Credit ratings A–E** are Falcon's own grading, which the sheet doesn't define. They aren't programs: there's one program, "Standard rates", whose rate note holds the A–E table.
  - **"All Trucking: A/B CREDITS ONLY"** is an underwriter check on trucking deals. The trucking FICO, PayNet, time-in-business and equipment-age rules apply to every trucking deal.
  - **App-only limits** are document requirements (D-026): full financials over $150,000 for trucking and logging, over $350,000 for manufacturing (including machine tools and woodworking equipment), and over $250,000 for every other ("Commercial") deal. The +$100,000 for clean payment history is an underwriter check.
  - **"Currently operating 5+ trucks"** uses a new question, `business.trucks_operated`.
  - **"Reefer trailers under 7 years old"** is equipment age at most 6, because ages are whole years (D-027).
  - **"Subject to credit approval"** stays an underwriter check (D-041).
- **Alternatives considered:** five programs A–E (the matcher would always pick A, since nothing tells them apart); a hard loan cap at the app-only limits.
- **Why:** Programs must be choices an applicant can be placed in; a rating nobody can compute isn't one. App-only limits change the paperwork, not the answer.
- **Consequences:** Results can't quote Falcon's exact rate, only the table.
- **Source:** lender PDF (`falcon_equipment_finance.md`)

### D-065 — Stearns Bank: how the policy was read  (2026-11-29)
- **Area:** policy-model
- **Decision:** Readings made while reviewing Stearns (`stearns_bank.md`):
  - **"If Corp only"** means a deal with no personal guarantor (D-041). Its PayNet and TIB grid applies only then.
  - **The main grid's PayNet minimums** apply only when the applicant has a PayNet score. Without one, the "If no Paynet" grid applies instead.
  - **Comp Debt** is met by **any one** of its three bullets: one open account at least the requested amount, one account closed in the last 12 months at least the requested amount, or 3+ contracts of $10K or more with payments in the last 12 months. It's one `expression` rule. The first two bullets both use `credit.largest_comparable_credit`, whose question covers accounts in good standing, open or closed.
  - **Revolver utilization** and the revolving-debt amounts are underwriter checks: the sheet gives no consequence.
  - **"Foreign Country", "No Physical Location" and "Non-Essential Use"** in Restrictions are underwriter checks, not new questions for one lender.
  - **"These are only guidelines and are subject to lender discretion"** stays one underwriter check (D-041).
- **Alternatives considered:** making each Comp Debt bullet required; new questions for location and essential use.
- **Why:** Listing alternatives under one heading means any one qualifies. Requiring all three would reject applicants the lender takes.
- **Consequences:** An applicant who meets Comp Debt only through a closed account is judged by their largest comparable credit.
- **Source:** lender PDF (`stearns_bank.md` grids, Comments and Restrictions)

### D-064 — A yes/no rule the model writes as a list is repaired before validation  (2026-11-29)
- **Area:** workflow / policy-model
- **Decision:** When the model writes a yes/no rule as a one-item list ("no sale-leasebacks" as `not_in [1]` on a yes/no field, with wording that maps to no code), `toPolicy` rewrites it as `is_true` or `is_false` before the core schema checks it. Any other rule is left alone.
- **Alternatives considered:** retrying the extraction; refusing the draft as before.
- **Why:** Apex's first run failed this way on two rules. The meaning is unambiguous, and a retry costs a model call with no promise of a different answer.
- **Consequences:** Tested in `boolean-list.test.ts` and `to-policy.test.ts`.
- **Source:** implementation finding (`apex_commercial_capital.md` p1 "Private Party Sales", "Sale-Leasebacks")

### D-063 — Reviewed lender policies are committed as seed files and published by `pnpm db:seed`  (2026-11-29)
- **Area:** data / process
- **Decision:** Each of the 5 lenders is run through the real pipeline, reviewed against its guideline file, and published. Its published version is then exported with `pnpm db:export-lender <slug> <guideline-file.md>` to `packages/db/seed-data/lenders/<slug>.json`.
  - **What a seed file holds:**
    - the policy in portable form (D-009);
    - the decision on each sentence that had no rule (resolution, note, and the rule it added, by position);
    - notes on rules a reviewer added without a sentence (D-059);
    - the extended questions the policy reads, which don't exist in a fresh catalog (D-022);
    - the guideline file its quotes come from.
  - **What `pnpm db:seed` does:** after the starting catalog, it adds each seed's missing questions as active, and saves the policy as the lender's next version, with no source document, since the PDFs aren't committed (D-023). Then it publishes it the usual way (D-050).
  - **Seeding twice changes nothing:** a lender whose published policy already equals its seed is left alone. A changed seed is published as the next version, archiving the previous one.
  - **Only decided sentences are kept:** "other text" (headings, boilerplate, broker terms, contact details) is left out of the seed, since it never blocks or decides anything. That keeps names, phone numbers and addresses out of the repo (D-023). Questions lose their link to the upload that introduced them, since uploads aren't seeded.
  - **Quotes are checked:** a test finds every program, rule and clause quote in the lender's text, and refuses quotes or messages with an email address or phone number. The text is the curated guideline file or the PDF's own extracted text (`.data/extracted/`), which keeps Citizens' original table layout. Like the starting-data check, it runs only where `.data/` is present.
  - **Readings are pinned:** a test checks each ambiguous reading below (D-065 to D-069) in the committed seeds, so a re-export can't change one silently.
- **Alternatives considered:**
  - a SQL dump;
  - writing the seed policies by hand;
  - re-running extraction on every setup.
- **Why:**
  - **The brief wants all 5 lenders working from a fresh clone**, without an OpenAI key or the PDFs.
  - **Real extraction, then review:** this tests the whole onboarding loop on real documents. The committed result doubles as the answer key for `pnpm eval:extraction`.
  - **Portable form, not a dump:** it survives schema changes, reads well in a diff, and is the same shape the API and matcher use.
- **Consequences:**
  - Seeded versions show no PDF on the review page.
  - Re-running the export after a fix and seeding again publishes a new version on machines that already had the old one.
- **Source:** user direction (all 5 lenders as committed seed data); brief

### D-062 — ⌘-click or Ctrl-click selects a policy rule  (2026-11-29)
- **Area:** ui
- **Decision:** Adds to D-061. On a draft's Policy rules tab, ⌘-click (Mac) or Ctrl-click (Windows) anywhere on a rule's card selects it, or unselects it if it's already selected. Clicks on the card's own buttons, links and checkbox keep their usual meaning. The tab's intro says so. The selection checkbox sits at the top right, beside the review status, so the rule's text lines up with the rest of the card.
- **Alternatives considered:**
  - Shift-click to select a range;
  - a plain click selecting the card.
- **Why:**
  - **User direction:** it's how reviewers select several items in other tools.
  - **No plain-click selection:** a plain click on a card has to stay free for reading and selecting text.
- **Consequences:** Ranges (Shift-click) aren't supported. Select all, with the filters, covers the common bulk case.
- **Source:** user direction

### D-061 — Filters and bulk review on the policy rules  (2026-11-29)
- **Area:** ui
- **Decision:** The Policy rules tab gets a **Filters** dialog, a checkbox on each rule, and a bulk action bar. The quick tabs (All, Flagged by checks, Not reviewed yet) stay.
  - **Filters:** program ("For every deal" or each program), how strict, review status, and checks ("Flagged by checks" or "No flags"; the reading's own notes don't count as flags). Ticks within a group widen; groups and the quick tab narrow together. Each choice shows how many rules it has, the Filters button shows how many choices are set, and "Clear filters" resets them. Program groups with nothing shown are hidden while the list is narrowed.
  - **Selecting:** each rule on a draft has a checkbox; **Select all N shown** selects exactly what the tab and filters show. Only shown rules count as selected, so changing a filter drops hidden rules from the selection, and a bulk action never touches a rule the reviewer can't see.
  - **Bulk actions:** the bar offers an action only when every selected rule allows it on its own card: Approve (not reviewed), Undo approval (approved), Reject (anything not rejected), Undo reject (rejected). One function decides this for both the card and the bar. With nothing in common, the bar says so. Each rule is changed with the same request its card sends; the result says how many went through and how many didn't.
  - **The common case:** approving every rule the checks didn't flag is Not reviewed yet → Filters: No flags → Select all → Approve.
- **Alternatives considered:**
  - an "Approve all unflagged" button;
  - offering every action and skipping rules it doesn't apply to;
  - a bulk API route in one transaction.
- **Why:**
  - **User direction:** reviewers want to approve the unflagged rules quickly, and to narrow by program.
  - **Filters, not a special button:** the same steps cover other cases, such as rejecting a program's rules.
  - **Only common actions:** a bulk action then means exactly what clicking it on each card would mean, with no rules silently skipped.
  - **One request per rule:** it reuses the per-rule route and its checks (D-050). Drafts have tens of rules, not thousands.
- **Consequences:** A bulk action isn't atomic. If some requests fail, the others stay saved, and the reviewer is told how many failed. Filters reset when the page is reloaded.
- **Source:** user direction

### D-060 — The lenders pages, one draft at a time, and "What changed" on a draft  (2026-11-29)
- **Area:** ui
- **Decision:** The web app gets a **Lenders** section (`/lenders`, `/lenders/:id`), and the review page gets a **What changed** tab. Both use routes that already exist (`GET /lenders`, `GET /versions/:id/diff`, `POST /versions/:id/clone`).
  - **Lenders list:** each lender with the version used for matching, how many versions it has, and an amber "Draft N to review" when a draft is waiting.
  - **Lender page:** where the policy stands in one sentence, and the version history, newest first. Each version opens on the review page: drafts to review, published and replaced versions read-only (D-053). Statuses are said in words: "Used for matching", "Replaced", "Draft in review", and "Old draft, never published" for a draft older than the published version.
  - **One draft at a time:** the main button is **Continue draft N** when a draft newer than the published version exists, and **Edit as new draft** otherwise. Edit as new draft copies the published version (D-010) and opens the copy. The same button is on the review page of a published or replaced version.
  - **A draft older than the published version** is a leftover from before that publish, so it doesn't count as the draft in progress and doesn't block a new one.
  - **What changed:** on drafts only. It shows the D-048 comparison with the published version: policy rules added, changed (what changed in words, then the rule before and now) and removed, then programs added, removed and changed. The tab shows the number of changes. It says when nothing changed, and when there is no published version to compare with. Every edit to the draft refreshes it.
  - **Navigation:** the top bar has **Upload** (was "Policies") and **Lenders**. The review page's back link goes to the lender's page instead of the uploads list.
- **Alternatives considered:**
  - always cloning on Edit as new draft, allowing several drafts at once;
  - blocking a second draft in the API;
  - showing the diff as a side-by-side text comparison.
- **Why:**
  - **One draft at a time:** two drafts of the same lender would each be compared with the same published version, and publishing one would silently replace the other's base. Steering reviewers to the open draft avoids that without an API rule that would also block re-uploads (D-051), which create drafts too.
  - **Rule by rule, in words:** a re-issued guide usually changes a few thresholds (D-048). Reviewers aren't technical (D-052), so changes are policy rules in the same sentences as everywhere else, never JSON.
- **Consequences:** The API still allows several drafts, and a re-upload while a draft is open creates another one. The lender page then shows the newest as "Draft in review" and older drafts as old drafts, never published. Program changes show rank and conditions in words, not as a diff of the condition's parts.
- **Source:** user direction (lenders list, version history, Edit as new draft, diff view)

### D-059 — Reviewers can add a policy rule that has no sentence in the PDF  (2026-11-29)
- **Area:** ui / api / data
- **Decision:** Amends D-053, where new rules could only come from deciding on a sentence. The Policy rules tab has an **Add a policy rule** button for rules the lender gave outside the PDF, such as an email or a call.
  - **Where it comes from:** the dialog asks "Where does this rule come from?", and the answer is required. It is stored on the rule as `rules.reviewer_source`.
    - The card shows it under "Added by a reviewer" in place of the sentence from the policy, with an "Added by you" status.
    - "Your decisions" lists it under "Policy rules you added", with **Remove this rule**, which deletes it and any provisional question only it used (D-056).
  - **The rest of the dialog is the same** as for a sentence: an existing or new question, the answer, strictness, program and preview.
    - A new question is checked against the reviewer's note instead of a sentence (`POST /versions/:id/new-field`), through the same checks as D-055, now in one shared service.
  - **API:**
    - `POST /versions/:id/rules` refuses a rule with neither a `source` nor a `reviewerSource` (422).
    - Re-checks drop the "no quote from the policy" flag for rules that have a `reviewerSource`.
    - The note isn't part of the portable policy (diffs and seeds), and is kept when a version is cloned.
  - **Fixed on the way:**
    - Cloning a version copied each rule's kept original. D-054 says a new draft starts without them, so they're cleared.
    - The PATCH content comparison now ignores the reviewer note.
- **Alternatives considered:**
  - let rules have no provenance at all;
  - store the note as the rule's message, which the matcher shows to applicants;
  - require a page and quote from the PDF anyway.
- **Why:**
  - **User direction:** lenders change or add terms outside their written guide, and reviewers need to record them.
  - **The note matters:** without one, a later reviewer can't tell an invented rule from a real one. It also gives the new-question relevance check (D-055) something to judge against.
- **Consequences:** Rules added this way can't be traced to the PDF. The note is the only record, and it is shown wherever the sentence would be.
- **Source:** user direction

### D-058 — Table rules can be edited row by row  (2026-11-29)
- **Area:** ui
- **Decision:** Amends D-053, where a table (`lookup`) rule could only be switched between Required and Preferred. The inline editor now shows the table itself:
  - one row per band;
  - each condition as "from … to …" (an empty box means no limit), or as a list when the question has fixed options;
  - the most allowed, or a **Not offered** checkbox (`max: null`);
  - adding and removing rows (at least one stays).
  - **Overlaps:** headers name the question and its unit ("Equipment age (years)", "Term at most (months)"). Rows whose conditions overlap get an amber note, because the first matching row wins: e.g. Northwind's "11–12 years" and "12 years or more" both cover 12.
  - **Saving:** a row missing its limit, a "from" above its "to", or a box that isn't a number blocks saving, with the row named. The whole table is sent as the rule's new value, re-checked and kept as an original like any other change (D-050, D-054).
  - **Not editable:** a table's dimensions (which questions it looks up). That still needs rejecting the rule and deciding on its sentence.
- **Alternatives considered:**
  - keep tables to approve or reject only;
  - edit the table as text;
  - block saving when rows overlap.
- **Why:**
  - **Small fixes:** term and amount tables are where readings most often need a small fix, like one boundary or one value. Rejecting the whole table to fix one cell was the only option.
  - **Overlap warns, doesn't block,** because some lenders do write overlapping bands, and first-match is how a lookup table is defined (`LookupTable` in core).
- **Consequences:** none for stored data. The table shape is unchanged (`LookupTable`).
- **Source:** user direction (couldn't change the numbers of the Northwind term table)

### D-057 — "Policy rule" and "sentence from the policy", labelled on every card  (2026-11-29)
- **Area:** ui
- **Decision:** Amends D-052's wording ("requirements, not rules").
  - **Two named things:**
    - A **policy rule** is what the system checks, built from the lender's text and published.
    - A **sentence from the policy** is the lender's own words, quoted from the PDF with its page.
    - These names are used everywhere: tabs, buttons ("Add a policy rule"), the status summary, the publish confirmation and errors.
  - **Labelled sections:** every card labels its parts with a small heading and an ⓘ that explains it in one line.
    - Policy rule card: "Policy rule", "Sentence from the policy".
    - Sentence card: "Sentence from the policy", "Why there's no rule yet".
    - Changed rule: "Policy rule now", "Policy rule before your change".
    - Decided sentence: "Your decision", "Policy rule added".
    - The add dialog previews its result under "Policy rule".
  - **Strictness pills:** the strictness is a pill instead of a "Required:" prefix, each with a tooltip saying what it does.
    - **Required:** fails the application.
    - **Preferred:** lowers the fit, doesn't fail.
    - **Documents** and **Pricing:** never reject.
    - **Underwriter review:** a person decides.
    - Required is solid pine and Preferred is outlined; the rest are quiet. Amber and red keep their meanings. The program is a pill too where cards aren't grouped under it. The review status stays on the right, so strictness and review state don't mix.
    - Core's new `ruleParts()` gives the strictness, body and condition separately; `renderRule()` is built from it, so stored text and the read-back check are unchanged.
  - **Tabs and filters renamed so they can't be confused:**
    - "Requirements" → **Policy rules**; its filter "Need a closer look" → **Flagged by checks** (rules the automatic checks question).
    - "Needs a decision" → **Sentences without a rule** (text the system couldn't turn into a rule).
    - Every tab opens with a one-line explanation of what it holds and what to do there.
- **Alternatives considered:**
  - keep "requirement" and label sections "Requirement" and "Sentence";
  - a legend once at the top of the page instead of labels on every card;
  - colour-coding strictness with amber or red.
- **Why:**
  - **Users mixed up two things:** new users couldn't tell the system's check from the lender's words, or a flagged rule from a sentence without a rule.
  - **The words came from the user,** and pairing "policy rule" with "sentence from the policy" makes the system-versus-PDF split explicit.
  - **Pills** make strictness scannable.
- **Consequences:** The domain docs still say "rule" and "clause" internally. Only screen text changed, plus `ruleParts()` in core.
- **Source:** user direction (label policy rule vs sentence, pills for strictness, explain each section, confusion between the two "look/decision" sections)

### D-056 — A draft changes nothing outside itself until it's published  (2026-11-29)
- **Area:** architecture / data / policy-model
- **Decision:** Supersedes the part of D-055 that saved a checked question straight into the shared catalog.
  - **The principle:** reviewing a draft must not change what anyone else sees: other lenders' extractions, other drafts, reviewers elsewhere, or (once built) applicants and the matcher. Everything a review writes belongs to the draft version, or is provisional until that version is published. Matching and the application form read only published versions and active fields.
  - **What reviewing writes:** an inventory of every database write showed only one shared table, `field_definitions`, through questions added during review. Requirements, decisions and the kept original wording (D-054) all belong to the version. Lenders and documents are created at upload, and a lender with no published version is never matched.
  - **Provisional questions:**
    - A new column `field_definitions.status` (`active` or `provisional`) and `introduced_in_version_id`, which is set exactly when the field is provisional (a database check) and is removed with its draft.
    - A question added on the review screen (`POST /unmapped/:id/new-field`) is saved as provisional in that draft.
    - It is visible only to that draft: `GET /field-definitions?versionId=…`, the draft's re-checks (`loadCatalogContext(db, versionId)`) and the review screen's picker, where it's labelled "(new in this draft)".
    - The extraction's prompt fields, field search, field browsing and the plain `GET /field-definitions` return active fields only.
  - **Lifecycle:**
    - Publishing activates every provisional field the version's rules use, after rejected rules are deleted.
    - A provisional field that no rule uses is deleted when a decision is undone, a rule is deleted, or the draft is published, so an abandoned question leaves nothing behind.
    - Keys and labels must still be unique across active and provisional fields.
  - **In the UI:** a decision that added a new question says "“X” is a new question. Only this draft uses it until you publish; undoing this decision removes it."
- **Alternatives considered:**
  - leave new questions shared at once and rely on the D-055 check;
  - keep new questions only in the draft's own data and copy them into the catalog on publish (the rules table's foreign key needs the field to exist);
  - a separate table for proposed fields.
- **Why:**
  - **User direction:** data a reviewer writes while a policy is still a draft must not reach users.
  - **A real leak:** a question added in one draft was offered to the model reading other lenders' PDFs, and listed in every reviewer's picker.
  - **One status column** keeps the field's foreign key from rules and every existing query shape, with one visibility predicate (`visibleFields`).
- **Consequences:**
  - A draft can't reuse another unpublished draft's new question; the reviewer adds their own, or waits for that draft to be published.
  - Rules on a provisional field in a cloned draft activate it when that clone is published.
  - Questions created through the unchecked `POST /field-definitions` (scripts, seed data) are active at once.
  - The application form and matcher must apply the same rule; this is now in AGENTS.md.
- **Source:** user direction; implementation finding (inventory of review-time writes)

### D-055 — A reviewer's new question is checked before it's saved  (2026-11-29)
- **Area:** api / ui / policy-model
- **Decision:** Implements the field half of D-039, and adds a relevance check. A new question added while deciding on a sentence goes through `POST /unmapped/:id/new-field` (body: the field, and `useAnyway`), which saves nothing until it passes:
  1. **Catalog checks:** the key and label must be new (as before). The field is always `extended` and remembers the policy document.
  2. **Fixed fair-lending list (in code):** `protectedTermIn` checks the key, label and question for race or ethnicity, colour, religion, national origin, sex, marital status, receipt of public assistance and disability. Age only counts for questions about people, so "equipment age" passes. US citizenship is allowed. A hit refuses the question without calling the model.
  3. **One model call (low effort):** it gets the lender's sentence, why no existing question fit, the proposed question, and the six closest existing questions from field search (D-037). It judges:
     - whether the question is relevant: does its answer show whether the applicant meets the sentence, and is it a legitimate business-credit question?
     - whether it repeats one of the existing questions;
     - whether it raises a fair-lending concern;
     - better neutral wording.
  4. **One verdict, decided in code:** fair lending first, then irrelevant, then duplicate, else ok.
     - Irrelevant or fair-lending questions are refused, with the reason and the suggested wording; there is no override.
     - A duplicate offers the existing question, or "Add mine anyway" (`useAnyway`).
     - An ok question is saved and embedded, then the sentence is resolved with the reviewer's requirement as before.
  - **In the dialog:** "Add requirement" shows "Checking the question…". A refusal stays in the dialog as an amber note with buttons: use the suggested wording, use the existing question, or add anyway. Editing the form clears the note.
  - **Where it lives:** the model call is in the ingestion package (`reviewNewField`), still the only package that calls a model. The API gets it as an injected `fieldReviewer`, faked in tests. `POST /field-definitions` stays unchecked, for scripts and seed data. The review screen no longer uses it.
- **Alternatives considered:**
  - warn instead of refuse;
  - have the model draft the whole question before the reviewer writes anything (D-039 step 2);
  - check only the fixed list;
  - save the reason for adding a repeat anyway (D-039 step 1).
- **Why:**
  - **A new question is shared:** it goes into the catalog every lender uses, and is later asked of applicants. A question like "Do you like hamburgers?" was accepted and attached as a hard requirement to a Northwind sentence.
  - **D-039's checks aren't enough alone:** duplicate and fair-lending checks wouldn't catch an unrelated question, so relevance to the sentence is added.
  - **Repeats can be overridden** because the model can misjudge sameness. Fair lending and irrelevance can't, but the suggested wording gives an easy way forward.
- **Consequences:**
  - Adding a question takes a few seconds and needs `OPENAI_API_KEY` on the API.
  - Questions added before this check, such as `loan.do_you_like_hamburgers`, stay in the catalog until removed by hand.
  - D-039's model-drafted fields, the saved override reason, and the same flow for new taxonomy codes are still to do (§3).
- **Source:** user direction (an LLM check that a question is relevant and acceptable); D-039; implementation finding (the hamburger question)

### D-054 — "Your decisions": a reviewer's changes in one place, each undoable  (2026-11-29)
- **Area:** ui / api / data
- **Decision:** Amends D-053. The review page gets a fourth tab, **Your decisions**, listing everything the reviewer did on the draft so they can check it before publishing:
  - **Requirements you changed:** each shows its current sentence beside the one the reading found. "Put it back" restores the reading's version and returns it to "Not reviewed".
  - **Sentences you decided on:** "An underwriter checks it", "Not needed" with its reason, or "Became a requirement" with that requirement's sentence. "Undo this decision" opens the sentence again and removes any requirement the decision added.
  - **Requirements you rejected** and **requirements you approved**, each with Undo (back to "Not reviewed"). Requirements added by a sentence decision are listed with that sentence, not here.
  - The "Needs a decision" tab now only counts decided sentences and points here. The publish confirmation says where to find them.
  - **Storing the original:** a new nullable column, `rules.original_rule`, keeps the rule as the reading found it. It is written on the reviewer's first content change (`PATCH /rules/:id`), and cleared when the rule is changed back to match it. It isn't part of the portable policy shape, so diffs, impact and seed files ignore it. Clones start without it.
  - **Undoing a sentence decision:** `POST /unmapped/:id/reopen`, drafts only. It answers 409 `not_resolved` when there's nothing to undo. A field created for the decision stays in the catalog.
  - **Requirement list:** a flagged requirement is ranked first, and counted under "Need a closer look", only while it is "Not reviewed". Once approved, changed or rejected, the reviewer has dealt with it. Approved cards offer "Undo approval" in place of Approve.
  - **"Add a requirement" dialog:** changing the question, or a new question's answer type, now clears the answer. The amount box is labelled by the question's unit, ratios are entered as percentages, the chosen question's wording is shown, and a live "Will read: …" preview shows the requirement as a sentence.
- **Alternatives considered:**
  - show decisions only as badges in the requirement list;
  - rebuild the original from the stored extraction output (rule ids don't map back to it reliably);
  - keep a full edit history per rule.
- **Why:**
  - **User direction:** they want their own decisions in a separate place to review before publishing.
  - **Undo needs the original:** "what it said before" is what makes a change reviewable, and it can't be shown or restored without it.
  - **One snapshot, not a history:** a single original is all the review needs. A per-reviewer audit belongs with authentication (§3).
  - **The dialog bug:** the answer typed for one question carried over to another (a $500 loan amount became a credit score of 500).
- **Consequences:**
  - Rules changed before this migration show "The earlier wording wasn't kept".
  - Undo after publishing isn't possible; the published version is read-only (D-010).
- **Source:** user direction; implementation finding (stale answer in the dialog)

### D-053 — The review page: the PDF beside plain-sentence requirements  (2026-11-29)
- **Area:** ui / api
- **Decision:** `/versions/:id` is where a reviewer checks a draft and publishes it. It builds on D-050's API and D-052's style rules.
  - **Layout:** the lender's PDF on the left, in the browser's own viewer. It is served by a new route, `GET /documents/:id/file` (inline, `application/pdf`). Every quote has a "Page N" link that reopens the viewer at that page (`#page=N`, sidebar hidden, fitted to width). The right side has a header with Publish, then three tabs:
    - **Requirements:** grouped as the lender writes them, "For every deal" first and then each program in rank order, with its description, when it applies (rendered in words) and its rate note. Requirements a check flagged come first within a group. Filters: all, need a closer look, not reviewed.
    - **Needs a decision:** open `unmapped` clauses, then decided ones with their decision and note. Other text (`not_a_requirement`, `uncovered`) is folded away under "Other text in the policy", because it never blocks (D-047).
    - **Checklist:** the core-field checklist (D-013), with "Unclear" first.
    - The page opens on "Needs a decision" while anything there is open, because that is what blocks publishing.
  - **Requirements in words:** each rule is shown as its `renderRule` sentence (D-044), never as an operator or JSON. Its status is "Not reviewed", "Approved", "Edited" or "Rejected".
  - **Flags:** each check's code has a plain title ("A number isn't in the quote"). Its message follows, with field keys swapped for their labels. Messages that name operators or data types (`operator_mismatch`, `unknown_field`) are replaced by an explanation, and the original goes under "Details for support". The model's own notes are shown quietly as "Note from the reading", not in amber.
  - **Actions on a requirement:** Approve, Reject (undo returns it to "Not reviewed") and Change. The inline editor changes:
    - required or preferred, on any check;
    - the amount or range, on `min`, `max`, `between` and pricing ranges (ratios are edited as percentages);
    - the list, on `in` and `not_in`, keeping the lender wording (`terms`) in step: removed codes leave their term, and an added code gets its label as its term (D-043);
    - the instruction, on an underwriter review, and the documents, on a document requirement.
  - **Deciding on a sentence:**
    - "Add a requirement": pick an existing question or add a new one (what it's about, a short name, the question's wording, and a number, dollar amount or yes/no answer). Then choose what the answer must be, how strict, and for every deal or one program. A new question becomes an `extended` field keyed `group.snake_name`, remembering the document it came from. It is created first, then the clause is resolved with the rule, which quotes the clause's text and page.
    - "Underwriter checks it": `manual_check`.
    - "Not needed": requires a reason.
  - **Fair-lending concern:** a sentence the reading flagged this way can only be marked "Not needed", because a requirement or an underwriter check would still screen applicants on it. "This isn't a fair-lending issue" brings back the other choices, for when the flag is wrong.
  - **Publishing:** the button is disabled while sentences wait for a decision, and says how many. The confirmation says how many requirements will be published, how many unreviewed ones go in as read, and how many rejected ones are left out. Published and archived versions open read-only. The status page's summary links to the review page.
- **Alternatives considered:**
  - pdf.js with quote highlighting (kept for later, §3);
  - a full rule editor that changes field, operator and conditions;
  - showing the rule's JSON for advanced users;
  - blocking fair-lending sentences outright;
  - requiring every requirement to be approved before publishing (rejected in D-050).
- **Why:**
  - **The browser's viewer** needs no PDF library and gives search, zoom and page jumps for free.
  - **The common fixes are small:** reviewers mostly correct a threshold, a list or the strictness, or reject a requirement. A full editor would bring back operators and JSONLogic, which reviewers don't read (D-052). A requirement that needs a new shape can be rejected, and its sentence decided on instead.
  - **Fair lending:** steering away from screening on a protected characteristic follows D-039's fair-lending block on new fields. An override stays because the model can be wrong.
- **Consequences:**
  - Conditions (`appliesWhen`), the field and the operator can't be changed in the UI.
  - Requirements can't be added to a draft except through a sentence.
  - The PDF opens at the page but doesn't highlight the quote.
  - A new question created before a failed resolve stays in the catalog; adding it again is refused as a duplicate, so the reviewer picks it from the list.
  - Fixed on the way: `createdFromDocumentId` on new fields was dropped when saving, so it is now stored and returned.
- **Source:** brief (review and edit policies); user direction (non-technical reviewers, PDF beside the rules); D-038, D-039, D-043, D-044, D-050, D-052

### D-052 — The reviewer web app: shadcn/ui, two themes, plain language  (2026-11-29)
- **Area:** ui
- **Decision:** `apps/web` is React 19 with Vite, Tailwind 4 and **shadcn/ui**.
  - **Components:**
    - shadcn components live in `src/components/ui/` as generated code: Button, Badge, Card, Alert, ToggleGroup, Popover, Command, Skeleton, Sonner. They're kept as generated and exempt from the 100-line limit.
    - App code uses a shadcn component wherever one fits. Custom pieces (the PDF drop area, the pipeline track) are built from shadcn's tokens and styling.
  - **Data:** TanStack Query for data and polling, React Router for pages. In development, Vite proxies `/api` to the API.
  - **Themes:** light and dark, from one token set in `src/index.css`.
    - "Paper and pine": a faintly green paper (`#f6f7f5`) with ink text and a pine accent (`#1f5c4e`); dark mode is pine-black (`#0f1513`) with a mint accent (`#7fc8b2`).
    - Amber is used only for things that need a reviewer's attention, and red only for failures.
    - One typeface, Hanken Grotesk, with tabular numbers for timings.
    - The choice (light, dark, or follow the system) is saved in the browser and applied before first paint. Transitions pause while switching, so colours don't fade between themes.
  - **Plain language:** reviewers are credit and operations staff, not engineers.
    - Everything they see uses plain words: "Reading the policy", "Double-checking", "Ready for review", "Didn't finish"; requirements, not rules or operators.
    - Errors say what happened and what to do next.
    - Raw technical text only appears under a collapsed "Details for support".
  - **Upload page:**
    - The lender field suggests existing lenders while typing (picking one is a policy update) or adds a new name (D-051).
    - Then the PDF, then "Upload policy". Recent uploads with their status are listed beside it.
  - **Status page:**
    - The four stages as one track, with a live timer, refreshed every two seconds until the run ends.
    - It ends in a summary in words (requirements found, how many need a closer look, how many sentences need a decision) or, if the run didn't finish, a plain explanation and **Try again** (`POST /documents/:id/retry`, a new run on the stored file).
  - **Tests:** components are tested in jsdom with Testing Library (the `web` Vitest project). Screens are checked in both themes with Playwright screenshots.
- **Alternatives considered:**
  - a component library with its own look (MUI, Mantine);
  - hand-written components only;
  - the `next-themes` package, which assumes a Next.js server and logged errors in a plain React app;
  - showing raw statuses and error text.
- **Why:**
  - **shadcn:** gives accessible, well-tested components whose code we own and can restyle to our tokens.
  - **Plain language:** the people using the review screens aren't technical, and a confusing status or error makes them distrust the extracted rules.
- **Consequences:** shadcn updates are copied in by hand (`pnpm dlx shadcn add …`). The CLI currently adds a wrong `cn` import, which has to be pointed back at `@/lib/utils`.
- **Source:** user direction (shadcn and Tailwind, both themes, non-technical reviewers); brief

### D-051 — The reviewer names the lender when uploading  (2026-11-29)
- **Area:** api / ui
- **Decision:** Amends D-049's lender choice.
  - **Choosing the lender:** an upload can name its lender in one of two ways.
    - `lenderId` picks an existing lender: a policy update, so the new draft is compared with that lender's published version (D-048).
    - `lenderName` finds the lender with the same slug ("harbor point leasing" and "Harbor Point Leasing" are one lender) or creates it.
    - Giving both is refused. With neither, the lender still comes from the name the model reads in the PDF, as before.
  - **Recorded before extraction:** the lender is recorded on the document before extraction starts. Its name goes into the extraction prompt as context ("Lender: …"), and the draft is saved under it. The reviewer's choice wins over the model's reading.
  - **Same PDF, other lender:** the same PDF, already filed under a different lender, is refused (409 `lender_mismatch`) instead of being moved. Uploaded again with no lender or the same one, it starts a new run as before.
  - **In the UI:** the upload page's lender field will suggest existing lenders as the reviewer types, so picking an existing one (an update) is as easy as typing a new one.
- **Alternatives considered:**
  - always taking the lender from the PDF;
  - matching the typed name against lenders by similarity;
  - moving a document to the newly named lender.
- **Why:**
  - **Model reading is unreliable:** a lender's name in a PDF can be a logo image (Stearns), a parent company or a brand, so the model's reading is the weakest source.
  - **Re-issued guides are normal:** they must land on the existing lender, or the diff and version history break.
  - **Slugs, not similarity:** an exact slug match keeps "Stearns Bank" and "Stearns Bank Inc." apart unless the reviewer picks the existing one from the suggestions.
- **Consequences:** Two lenders differing only in punctuation or case are one lender. A document's lender can only be set once.
- **Source:** user direction

### D-050 — The review API: one policy shape, re-checked edits, publish rules  (2026-11-29)
- **Area:** api
- **Decision:** A Fastify API with Zod request schemas, which also produce the OpenAPI docs at `/docs`. The routes are listed in `docs/api.md`.
  - **One shape:** versions are read and written in the portable policy shape (D-009) plus row ids. Programs are referred to by key.
  - **Bodies:** rule, program and field bodies are validated against the core schemas in the handler. A PATCH merges into the stored object and validates the result.
  - **Editing a rule:**
    - A change to what the rule does re-runs the code checks (D-047) on it, against the version's other rules and its document's page text. The rule is then marked `edited`.
    - Model notes (`model_*`) are kept. Old check flags and the read-back verdict are dropped, because they described the rule before the edit.
    - A PATCH with only `reviewStatus` approves or rejects the rule as it is.
    - A rule must name a field in the catalog. The API answers 422 instead of failing on the database constraint.
  - **Resolving a clause:** `dismissed` needs a reason, which is stored. `manual_check` adds an approved underwriter-review rule quoting the clause. `new_field` adds the reviewer's rule on an existing field, so a new field is created first with `POST /field-definitions`. Each new rule is linked from its clause.
  - **Publishing:**
    - Refused (409 `publish_blocked`) while any `unmapped` clause is unresolved (D-038). `uncovered` and `not_a_requirement` clauses don't block (D-047).
    - Rules marked `rejected` are deleted, so a published policy holds only rules in effect. Pending rules are published as they are; publishing counts as the reviewer's approval.
    - The previous published version is archived, and the field-impact summary (D-031) is stored, all in one transaction.
  - **Other rules:**
    - Any change to a published or archived version answers 409 `not_draft` (D-010). Cloning copies a version into the next draft, with its review states and clause resolutions.
    - A program with rules can't be deleted (409 `program_in_use`).
    - A new field needs a new key and a new normalised label, and derived fields must name existing sources.
  - **Errors** use one shape, `{ error: { code, message, fields? } }`: 422 for validation (with a path per field), 404 for not found, 409 for state conflicts, and 500 with details only in the log.
  - **Uploads:** `POST /documents` takes multipart `file` and an optional `lenderId`, calls `startIngestion` (D-049) and answers 202.
- **Alternatives considered:**
  - per-operator request schemas in OpenAPI;
  - re-running the model read-back on every edit;
  - blocking publishing until every rule is approved;
  - keeping rejected rules in the published version for the matcher to skip;
  - the full new-field flow of D-039 (duplicate search, LLM draft) in this API.
- **Why:**
  - **One shape:** the review screen, seed files and matcher all speak the same shape, so nothing converts between them.
  - **Re-checking edits** keeps the D-007 safety net on reviewer changes. A typo like 7200 for 720 gets the same flags as a model mistake.
  - **Model read-back on edits** would add a model call to every keystroke-level change; the code checks are instant.
  - **Requiring every rule approved** would mean 20–40 clicks just to publish a clean draft. The blocking item that matters is a requirement with no rule at all.
  - **Deleting rejected rules** keeps "published" meaning "in effect", which keeps the matcher simple.
- **Consequences:**
  - The OpenAPI docs describe rule and field bodies as objects and point to the core schemas, rather than listing every operator's properties.
  - D-039's duplicate search and fair-lending check for new fields are not in the API yet (§3).
  - There is no authentication: the API is for local use.
- **Source:** brief (edit and version policies, API); D-010, D-038; implementation finding (curl walk-through in `docs/api.md`)

### D-049 — The ingest-policy workflow: five steps, IDs between them, safe to re-run  (2026-11-29)
- **Area:** workflow
- **Decision:** Implements D-004's `ingest-policy`, with one step added:
  1. `extract-text`: saves per-page text on the document; 2 retries; marks the run `extracting`.
  2. `llm-extract`: the extraction with lookup tools (D-036); 4 retries with exponential backoff (up to 60 s), a 5-minute timeout, and the shared `openai` rate limit (10 model steps started per minute). The raw output is saved on the extraction run, and a re-run reuses it instead of calling the model again.
  3. `validate-draft`: builds the draft (D-047) and marks the run `validating`. No retries: output that isn't a valid policy fails the run at once (`NonRetryableError`).
  4. `read-back` (new): the read-back check (D-044) as its own step, with 3 retries and the same rate limit. Verdicts are saved on the run and reused on a re-run. If the last attempt fails, the error is recorded and the draft is saved without read-back flags, because the draft is still worth reviewing.
  5. `save-draft-version`: one transaction that saves programs, rules and clauses as the lender's next draft and marks the run `pending_review`. A unique index allows one draft per extraction run, so a second save returns the first draft.

  More:
  - **On failure,** a task marks the extraction run `failed` with each failed task's error.
  - **Concurrency:** one run per document at a time; a second run waits (`GROUP_ROUND_ROBIN`) instead of cancelling the first.
  - **Data between steps:** steps pass only IDs. Each step that needs the draft rebuilds it from the stored output, page text and catalog, which is pure and deterministic.
  - **The lender** is the document's, or found or created from the extracted name (by slug), and is then recorded on the document.
  - **Rules on unknown fields** become unmapped clauses of kind `field`, because a rule's field must exist in the catalog to be stored.
  - **`startIngestion`** stores the PDF, creates the run, starts the workflow without waiting and records Hatchet's run id. If the start fails, the run is marked failed instead of staying `queued`. Uploading the same file again starts a new run on the same document.
  - **`failOnce`** in the input makes a retried step fail on its first attempt, for demonstrating retries.
- **Alternatives considered:**
  - passing the draft between steps as task output;
  - running the read-back inside `llm-extract` or `validate-draft`;
  - failing the whole run when the read-back fails;
  - dropping rules on unknown fields.
- **Why:**
  - **IDs between steps** keep Hatchet's stored outputs small, and keep our database the source of truth (D-004).
  - **A separate read-back step** retries a cheap call without repeating the expensive extraction. Its failure doesn't lose a minute of extraction work.
  - **Parking unknown fields** keeps the requirement in front of the reviewer, as D-038 requires that nothing is dropped.
  - **Measured locally:** a 2-page PDF with a forced `llm-extract` failure completed in 68 s, with 2 attempts of that step. Re-running the same run took 7 s and returned the same draft. A run on a missing document failed after 3 attempts in 7.6 s and was marked failed with the reason.
- **Consequences:**
  - The rate limit counts model *steps*, not API calls: one extraction makes up to 5 calls.
  - A task output of `{ skipped: true }` makes Hatchet skip all later tasks (`docs/hatchet.md`), so steps never return that shape.
  - The throwaway test workflow is deleted.
- **Source:** D-004; implementation finding (live runs)

### D-048 — A new draft is compared with the published policy rule by rule  (2026-11-29)
- **Area:** ui / policy-model
- **Decision:** When a lender's PDF is extracted again, the review screen shows what changed since the published version. `diffPolicies(published, draft)` in core:
  - **Matches programs by name** (ignoring case and spacing), because program keys are regenerated on each extraction. A renamed program shows as one removed and one added.
  - **Treats two rules as the same rule** when they have the same program (by name; lender-wide counts as its own program), operator, field and condition.
  - **Compares** value, severity, missing-data outcome and message. Review state, flags, quotes, confidence and lender wording are not compared.
  - **Pairs repeated rules** (several document or manual rules under one condition) with equal ones first, so a reordering isn't reported as a change.
  - **Reports** programs added, removed and changed (rank, condition, description, rate note), and rules added, removed and changed, plus a count of unchanged rules.
- **Alternatives considered:**
  - matching rules by their quote (quotes shift with any rewording);
  - a text diff of the two documents;
  - showing the new draft without comparison.
- **Why:** A lender re-issuing a guide usually changes a few thresholds. A reviewer should confirm those few, not re-read every rule. Identity by program, field and condition is what decides which deals a rule applies to (D-020, D-029), so a change there is a different rule.
- **Consequences:** A rule whose condition changes appears as removed plus added, not as a change. A renamed program does too.
- **Source:** discussion; brief (policies are edited and versioned)

### D-047 — Code checks on every extraction, and a coverage check for dropped text  (2026-11-29)
- **Area:** process
- **Decision:** Implements D-007's checks as pure functions. Each one adds flags to rules and never changes a rule:
  - **Quote on its page:** each rule's quote must be in its cited page's text, with words compared after normalising case, dashes, spacing and thousands separators. A quote with 90% of its words on the page also counts, because table text can come out of order. Otherwise the rule gets `quote_wrong_page` (with the page it is on) or `quote_not_found`.
  - **Numbers in the quote:** every threshold, rate adjustment and condition number must be readable from the quote, in the forms extraction writes (D-043): 60% as 0.6, "over N" as N + 1, "under N" as N − 1, years as months, "$1MM" and "75k", and number words. Zero is skipped ("no liens"). Lookup tables are skipped, since their quote is the table heading. Otherwise `number_not_in_quote`.
  - **Field exists and fits:** every field a rule reads, including in its condition, must be in the catalog (`unknown_field`), and the operator must suit the field's type (`operator_mismatch`).
  - **Valid options:** as in D-044 (`invalid_option`).
  - **Sane values:** each value within its field's `validation` range and whole when the field is (`out_of_range`, `not_whole_number`). Limits come from the field definitions, so FICO's 300–850 isn't hardcoded. A hard minimum above a hard maximum for the same field and deals is `min_above_max`.
  - **Wording:** a hard rule quoting "prefer", "generally", "typically" or "usually" gets `wording_soft`; a hard or soft rule quoting "case by case", "call to discuss" or "will be considered" gets `wording_manual`.
  - **Coverage:** each line of page text must be covered by some quote on its page (a rule, program or clause), by a program's rate note or description, or, for a table row, by rules that use all its numbers. Headings (short, no numbers, no closing full stop, no words like "no", "not" or "only") are skipped. Consecutive uncovered lines become one clause of a new category, **`uncovered`**, shown to the reviewer. Uncovered clauses **don't block publishing**.
  - Free-text model notes become `model_note` flags; only known notes, such as `not_desired`, get their own code.
- **Alternatives considered:**
  - a model call to find dropped requirements;
  - making uncovered text block publishing like unmapped clauses;
  - hardcoding range limits per field.
- **Why:**
  - **Measured on the three test policies:** the answer keys raise no rule flags. Two of the six v2 extractions had real mistakes, and both were caught: an invented field (`deal.has_down_payment`), and "Tax liens is not 1" (an `in` on a yes/no field, with a number not in the quote).
  - **Coverage noise:** with the filters, coverage reports 0–3 passages per document. They are titles and table headings, such as "Broker Credit Guidelines (effective March 1, 2026)". Dropping a rule from an answer key makes its sentence appear.
  - **Why uncovered text doesn't block publishing:** it is mostly headings, so blocking would add clicks without protecting much. The reviewer still sees each passage.
- **Consequences:**
  - Coverage can't catch a requirement filed as `not_a_requirement`, since that text is quoted. The reviewer sees those collapsed (D-038).
  - Only rule quotes are checked against the page; program and clause quotes aren't.
  - A migration adds `uncovered` to the clause category enum.
- **Source:** discussion; implementation finding (checks run on the saved v2 extractions and the answer keys)

### D-046 — Extraction runs at `medium` effort with prompt v2  (2026-11-29)
- **Area:** workflow
- **Decision:** Amends D-042's settings. Extraction runs `gpt-6-luna` at reasoning effort **`medium`**, with prompt **v2** (`extract-policy/v2`). Prompt v2 restructures the instructions:
  - it opens with **how the rules are used**: each program is checked separately, and lender-wide rules apply to every program;
  - it gives a **working procedure**: find programs, then go section by section in document order, then batch the lookups, then check nothing was missed;
  - rule scope comes from the section a rule sits in;
  - "named program" is defined as one of several alternatives, and the document's title isn't one;
  - code mapping has positive examples (map) and negative ones (don't widen);
  - it states valid values and canonical forms (one-code `in`, no parent together with its child, "over N" for whole numbers);
  - variants that *replace* thresholds are told apart from variants that *add* requirements;
  - the worked example covers all of these.
- **Alternatives considered:**
  - `high` effort;
  - `gpt-6.1-terra` at `medium` and `high`;
  - fewer tool rounds;
  - prompt v1.
- **Why:** The target is about a minute per policy. Measured on the three synthetic test policies:
  - **`high` effort.** It was the most accurate on v1, but took 150–175 s.
    - About 74% of that is the final answer, at around 168 output tokens per second.
    - Of the final answer, more than half is reasoning (about 10.7k tokens) and the rest is the JSON (about 8.2k tokens).
    - Tool rounds cost about 15 s at `medium`, and the lookups themselves take milliseconds, so capping tool calls would save little.
  - **`gpt-6.1-terra`.** It was less accurate on all three documents and no faster. It repeated lender-wide rules on each tier and left more known codes unmapped.
  - **v1 vs v2 at `medium`,** two runs per document:
    - exact rules: v1 134/158, v2 138/158;
    - missing: v1 9, v2 7;
    - extra: v1 13, v2 8;
    - time: 55 s vs 51 s on average;
    - output tokens: 12% fewer with v2.
    - v2 stopped inventing "PR", mapped "Weapons…" and "Check cashing…" correctly, stopped repeating lender-wide rules per tier, and stopped turning a document's title into a program.
- **Consequences:**
  - Some errors remain occasionally, and are left to checks and review:
    - a PayNet minimum without its "when present" condition;
    - a dropped lender-wide manual rule;
    - one invented field key.
  - An unknown-field check and a coverage check (sentences no item quotes) are the next safeguards.
  - The v1 prompt isn't kept in the repo.
- **Source:** user direction (about a minute is fine); implementation finding (timing and accuracy runs)

### D-045 — The model writes only what each operator uses; code builds the core checklist  (2026-11-29)
- **Area:** workflow / data
- **Decision:** Amends D-043.
  - **Per-operator schema.** The strict output schema gives each operator only the properties it uses: `message` for expression, document, pricing and manual rules; `terms` for `in` / `not_in`; no `value` for yes/no and manual rules; no `field` for expression, document and pricing rules. Leaving a property out means the model doesn't write it, and the core schema's defaults fill it in.
  - **No `whenMissing`.** The model no longer writes `whenMissing`; every rule starts as `unknown` (D-016) and the reviewer can change it.
  - **Core checklist built in code.** The model writes only `ambiguousCoreFields`, the core fields the document addresses that don't fit cleanly, with a note. Code builds the full checklist:
    - **covered** when any rule or program reads the field, directly or through a derived field (`business.years_in_business` covers `business.start_date`);
    - **ambiguous** when the model says so;
    - **not mentioned** otherwise.
- **Alternatives considered:** every property on every rule; the model writing all 23 checklist entries.
- **Why:**
  - Generating output is most of extraction time (D-046). In strict mode every listed property is written, even when empty, and empty properties were 23% of each rule.
  - "Covered" can be worked out exactly from the rules, so asking the model for it costs time and can disagree with the rules.
- **Consequences:** About 12% fewer output tokens. `toPolicy` takes the field catalog so it can build the checklist.
- **Source:** implementation finding (timing analysis)

### D-044 — Rules are read through one deterministic renderer; extraction is checked by reading rules back  (2026-11-29)
- **Area:** policy-model / ui / workflow
- **Decision:**
  - **One renderer.** Pure code in `packages/core` turns a rule into a plain-English phrase:
    - severity becomes the lead word: Required, Preferred, Documents, Pricing, Underwriter review;
    - values are formatted from the field's input type and unit ($, years, months, %, yes/no, code labels);
    - JSONLogic conditions become words ("when PayNet MasterScore is provided").
  - **The same phrase is used everywhere:**
    - verifying an extraction;
    - the review screen, where operators and JSONLogic stay behind an edit toggle;
    - later, match explanations.
  - **Phrases are never stored.** They're rendered on demand, so an edited rule can't show a stale phrase.
  - **Verification.** After extraction, one small model call (rules, quotes and rendered phrases only, no PDF, `low` reasoning) judges, for each rule, whether the phrase says what the quote says. Disagreements become reviewer flags with the reason, stored in `rules.flags`. Verification never changes a rule.
  - **Option check, in code.** Every value in an `in` / `not_in` rule must be a valid option for its field: a US state code, an existing taxonomy code, or one of the field's enum options. Anything else is flagged.
- **Alternatives considered:**
  - a model-written `meaning` per rule, shown to reviewers;
  - storing phrases;
  - a prompt rule about negative wording;
  - a code check that looks for words like "no" and "not".
- **Why:**
  - A model-written meaning shows what the model *intended*, which can hide an encoding mistake. The rendered phrase shows what the rule *does*.
  - In the first Northwind run, "Repossessions are not desired" was encoded as `is_true` at 96% confidence, and "PR" was invented as a state. Reading the rule back exposes the first: "Repossessions: must be Yes". The option check catches the second.
  - Reading rules back catches every kind of encoding mistake (min vs max, wrong column, flipped condition, 0.6 vs 60), not just negative wording.
  - Lenders and reviewers shouldn't have to read operators.
- **Consequences:** `credit.comparable_credit_ratio` gets the unit `ratio`, so 0.6 reads as 60%. Verification adds roughly 5–10 s per extraction.
- **Source:** user direction; implementation finding (first Northwind run)

### D-043 — Extraction output: the stored policy plus review information  (2026-11-29)
- **Area:** policy-model / data
- **Decision:** The model outputs the stored policy shape (D-040), with these additions:
  - **Every rule:**
    - `confidence` (0–100);
    - `terms`, which holds the lender's wording with its codes and its own confidence, for each code in an `in` / `not_in` value. Code checks that the value equals the union of the terms' codes, so no code lacks lender wording;
    - `modelNotes`, such as `not_desired`, which become reviewer flags.
  - **Unmapped clauses:** `kind` (`field`, `code` or `other`), `term`, `candidatesConsidered` (what the model looked at and rejected) and `fairLendingConcern`.
  - **Not requirements:** `notRequirements` lists boilerplate, broker terms and lender process text, each with its source and category.
  - **The core-field checklist:** `coreChecklist` gives covered, not mentioned or ambiguous for each of the 23 core fields.

  The model doesn't output review status, code-computed flags or `whenMissing` defaults; code sets those.

  **Storage (one migration):**
  - `rules.confidence` and `rules.terms`;
  - on `unmapped_clauses`: `category` (`unmapped` | `not_a_requirement`), `kind`, `term`, `candidates_considered` and `fair_lending_concern`;
  - `policy_versions.core_checklist`.

  Only `unmapped` items block publishing (D-038). A reviewer can move an item between the two categories.
- **Alternatives considered:**
  - confidence per rule only;
  - a separate table for text that isn't a requirement;
  - the checklist stored on the extraction run.
- **Why:**
  - Rule confidence orders the review list; term confidence covers each mapping (D-038).
  - Unmapped clauses and non-requirements have the same shape and the same review action.
  - The checklist describes one version's coverage, and the reviewer updates it on the draft.
- **Consequences:** The worked example in the prompt (D-042) shows every one of these parts.
- **Source:** user direction; discussion

### D-042 — What the extraction model receives  (2026-11-29)
- **Area:** workflow
- **Decision:** The input, in this order. The parts that never change come first, so prompt caching reuses them across PDFs.
  1. **Instructions** (D-041), versioned in the repo.
  2. **Operators and severities:** each operator's value shape, its severity pairing (D-026), and the JSONLogic allow-list.
  3. **Core and derived fields,** one compact line each. Derived fields are included so rules use `business.years_in_business` instead of date arithmetic.
  4. **One worked example:** an invented one-page lender policy with its expected output. It covers a tier grid, an "if no PayNet" variant, a "not desired" rule, a document requirement, a discretion disclaimer, a broker line and an unmapped clause.
  5. **The PDF** as `input_file` (page images plus text).
  6. **Our extracted page text** (D-035), marked `---- Page N ----`, so quotes are copied from the same text the quote check uses.
  7. **The lender name,** if given at upload.

  Plus the lookup tools (D-036).

  **Settings:** reasoning effort `medium` (to be compared with `low` on the 5 PDFs); at most 5 tool rounds. The prompt version and the model id are stored on each extraction run.
- **Alternatives considered:**
  - one of the 5 sample lenders as the worked example;
  - giving the model the lender's current published policy on a re-upload;
  - the PDF without our page text;
  - core fields only.
- **Why:**
  - **Example:** a sample lender as the example would leak its answers into the evaluation, which measures accuracy on those 5 PDFs.
  - **No previous policy:** passing the old policy anchors the model to the old rules, which defeats re-extraction. The version diff is computed in code, matching programs by name.
  - **Page text:** shared text avoids false quote mismatches from different PDF readers ("60-months" vs "60 months").
- **Consequences:** About 1k more tokens per page. The worked example has to be kept in step with the output schema.
- **Source:** user direction; discussion

### D-041 — How extraction reads programs, severities and lender boilerplate  (2026-11-29)
- **Area:** policy-model
- **Decision:** These are instructions in the extraction prompt, and the reviewer can override any of them.
  - **Programs.** A tier, grid or program becomes a separate program only if the PDF gives it **its own name**. Examples: Citizens' "Start up Program" and "Non Homeowner Program"; Apex's "Medical" and "A+" grids.
  - **Variants without a name are conditions.** Text that changes an existing tier's thresholds without naming a new program becomes extra rules on that tier, with `applies_when`. Stearns' "If no Paynet" and "If Corp only" grids become per-tier rules that apply when PayNet is missing, or when there's no guarantor.
  - **Programs are ranked best first;** lender-wide rules have no program. A grid becomes one rule per cell.
  - **Base rates go in each program's `rateNote`**, e.g. "8.25% ($15,000–$74,999), 7.75% ($75,000+)". Only rate *adjustments* (such as "private-party sales +0.75%") become `rate_adjustment` rules, because that rule type holds adjustments, not base rates.
  - **A table cell's quote is the whole row as it appears in the page text**, e.g. `"Minimum FICO 720 690 660"`; the column comes from the rule's program. A row label, column header and cell aren't one continuous span, so they can't be quoted together.
  - **"Not desired"** becomes a **hard** rule with a flag for the reviewer. Examples: Citizens "Mileage over 350,000 not desired", "Cannabis … not desired".
  - **Policy-wide discretion statements** become **one lender-wide `manual` rule**, and don't soften any other rule. Examples: "These are only guidelines and are subject to lender discretion" (Stearns), "Subject to credit approval" (Falcon).
  - **Legal or marketing boilerplate** ("Member FDIC", "rates subject to change", "examples are estimates") and **broker terms** (commission and point caps and splits) become `not_a_requirement`.
- **Alternatives considered:**
  - a separate program for every variant grid;
  - "not desired" as soft;
  - making every rule soft when the PDF has a discretion disclaimer;
  - a separate notes table;
  - broker terms as pricing.
- **Why:**
  - Unnamed variants are adjustments to one program, not choices an applicant could pick between.
  - Lenders use "not desired" to mean they won't do the deal.
  - A blanket disclaimer that softened everything would mean the lender never rejects anyone. A `manual` rule is already shown and never evaluated, is versioned with its quote, and needs no new storage.
  - Broker terms don't affect the applicant's eligibility.
- **Consequences:** Every Stearns and Falcon result shows a "subject to lender discretion" note. The reviewer can soften a "not desired" rule.
- **Source:** user direction; lender PDFs (`stearns_bank.md` p1, `citizens_bank.md` p1–3, `falcon_equipment_finance.md`, `apex_commercial_capital.md` p1)

### D-040 — Extraction outputs the stored rule format, with JSONLogic checked by a strict schema  (2026-11-29)
- **Area:** policy-model / workflow
- **Decision:** The extraction model writes rules in the stored format directly, with JSONLogic for conditions and expressions (D-011). There is no intermediate format and no converter.
  - **Strict shape checking.** The strict output schema describes JSONLogic as a recursive choice of fixed-key options, one per allow-listed operator (`{"var": …}`, `{">=": [node, node]}`, `{"and": [node, …]}`, …), plus plain values. The options are generated from the same allow-list `checkJsonLogic` uses, so the two can't drift apart. OpenAI's limits on schema size and nesting depth are checked when this is built.
  - **Reviewer editing** uses react-querybuilder, which reads and writes JSONLogic.
  - **Explanations** come from a small renderer with one function per allow-listed operator, e.g. "time in business ≥ 3".
- **Alternatives considered:**
  - a simpler extraction format that code converts to JSONLogic;
  - our own condition language stored instead of JSONLogic;
  - JSONLogic returned as an unchecked string.
- **Why:**
  - JSONLogic is a published format with evaluators in many languages, and it already covers comparisons between fields, arithmetic and `all`/`some`. The code built on it is tested.
  - Per-operator options give strict checking without inventing a format.
  - The library and the renderer cover editing and explanations.
- **Consequences:** No change to existing code. The "visual JSONLogic builder" item is removed from §3. Null tests stay as in D-028.
- **Source:** user direction; discussion

### D-039 — Creating a new code or field: duplicate check, LLM draft, reviewer confirms, fair-lending block  (2026-11-29)
- **Area:** policy-model / process
- **Decision:** A new taxonomy code or extended field is created only from an unmapped clause, in this order:
  1. **Duplicate check.** Search (D-037) finds the closest existing codes or fields, plus the other children of the suggested parent. The LLM judges whether any of them means the same thing. If one does, the reviewer either uses it or writes a reason for adding a new one anyway. The reason is saved.
  2. **LLM draft.**
     - *Codes:* code, label, kind, parent, description, synonyms (5–10, always including the lender's exact wording), and the vehicle, titled and CDL flags for equipment.
     - *Fields:* key, label, question, input type, validation, scope and `ask_when`.
  3. **Reviewer confirms** and can edit everything. A code's kind and parent must be confirmed explicitly, because the parent decides which existing rules cover it (D-017, D-033). Top level is allowed only on purpose.
  4. **Code checks before saving:** unique code or key; the parent exists; no cycles; no synonym already owned by another code (the database enforces this, D-037).
  5. **Provenance.** Codes get `created_from_document_id` and `created_note`; fields already have `created_from_document_id`. New items are embedded on save.

  **Fair-lending block.** Every proposed field carries an LLM `fair_lending_concern` flag with a reason. Code also checks its key, label and question against a fixed list of protected-characteristic terms (race, colour, religion, national origin, sex, marital status, age, receipt of public assistance). If either one fires, the field can't be created; the reviewer can only dismiss it or reword it neutrally. Example: Advantage+'s "working spouse/PG" becomes "Does the guarantor have another source of income?", not a marital-status field. US citizenship is allowed (Advantage+, Citizens). This is a safety net for a person to review, not a legal ruling.

  Industry and equipment codes stay independent, with no link between them.
- **Alternatives considered:** reviewers creating codes and fields freely; a separate LLM classification step for every clause; no fair-lending check.
- **Why:**
  - Duplicates split rules across two codes or fields and ask applicants the same question twice.
  - The parent decides coverage, so it can't be a default.
  - ECOA and Regulation B bar credit decisions on protected characteristics. The LLM catches paraphrases, and the fixed list doesn't depend on the model remembering.
- **Consequences:** New columns on both taxonomy tables. The fixed term list gets tests.
- **Source:** user direction; discussion (`advantage_plus_financing.md` "secondary source(s) of income", `citizens_bank.md` FAQ 13)

### D-038 — Every mapping is reviewed; nothing is learned or accepted automatically  (2026-11-29)
- **Area:** process / ui
- **Decision:** Amends D-007 and D-014.
  - **Every mapping is reviewed.** Each lender term → code and requirement → field mapping from extraction is shown to the reviewer with the LLM's confidence (0–100), lowest first. The match type is not shown for now. Nothing is accepted automatically, including exact matches and mappings confirmed for earlier lenders.
  - **LLM confidence is shown but never decides anything.** This amends D-007, which keeps decisions on checks done in code.
  - **Mapping a term to a group code** such as `healthcare` or `trucking` shows a warning.
  - **Extraction never widens a term to a broader code.** "Excavators" doesn't become all construction equipment; with no fitting code, the answer is none.
  - **Every clause comes out as something:** a check rule, a document, pricing or manual rule, an unmapped clause, or `not_a_requirement` with a reason, for lender process text such as "We accept DocuSign" or "Lemon Squad is the preferred inspector". `not_a_requirement` items are shown collapsed, so nothing is dropped silently.
  - **An unmapped term or requirement is resolved** by picking an existing code or field, creating one (D-039), making it a manual check, or dismissing it with a reason. A confirmed lender wording is saved as a synonym, which only improves search.
  - **Publishing is blocked** while any unmapped clause is unresolved.
- **Alternatives considered:**
  - auto-accepting exact or previously confirmed matches;
  - auto-accepting when the LLM's confidence is 90 or more;
  - dropping text that isn't a requirement.
- **Why:**
  - One reviewer's mistake, auto-applied, would spread to every later lender.
  - LLM confidence is poorly calibrated: in testing, `gpt-6-luna` mapped "Fad Medical" to `healthcare`, which would have excluded every Apex medical practice.
  - The publish block guarantees no lender requirement is lost between the PDF and the published policy.
- **Consequences:** More reviewer clicks per PDF (about 20–40 mappings). Whether confidence tracks correctness is measured in evaluation.
- **Source:** user direction; implementation finding (lookup tests)

### D-037 — Lookup search: exact match first, then embeddings in pgvector; no trigram  (2026-11-29)
- **Area:** data / architecture
- **Decision:** The same design for codes and fields.
  1. **Exact match first.**
     - *Codes:* a new `taxonomy_terms` table (`term_normalized` primary key, `term`, `kind`, `code`, `source` as `label`/`lender_pdf`/`generated`/`reviewer`, `document_id`) replaces the `synonyms` arrays. Labels are stored there too, so one lookup covers labels and synonyms.
     - *Fields:* a unique index on the normalised label.
     - *How it's queried:* both are B-tree lookups, batched with `= ANY($terms)`. One TypeScript function normalises text both when saving and when searching (lowercase, trim, collapse spaces, strip surrounding punctuation; no stemming).
  2. **Then meaning.** `text-embedding-3-large` vectors are stored as pgvector `halfvec(3072)` with an HNSW index. The embedded text is a code's kind, label, description and synonyms, or a field's label, question and help text.
  3. **Results merged** with exact hits first, then the embedding ranking. The LLM sees the top 5–8 candidates.

  Not used: trigram (`pg_trgm`) and field aliases. Docker moves from `postgres:16` to `pgvector/pgvector:pg16`, and one migration creates the extension.
- **Alternatives considered:**
  - trigram plus synonyms;
  - a hybrid of trigram and embeddings merged by rank;
  - `text-embedding-3-small`;
  - the standard `vector` type, whose HNSW index stops at 2,000 dimensions, which is below the large model's 3,072;
  - GIN on lowercased arrays;
  - aliases for fields.
- **Why:** Tested at about 40x today's size, with generated distractors (throwaway scripts, not in the repo).
  - **Codes:** 45 lender and invented terms against 3,034 codes. The right code was in the top 5 for:
    - trigram plus synonyms: 29 (6 of 22 invented phrases);
    - the hybrid: 32;
    - small embeddings: 38;
    - large embeddings: 40.
    At 79 codes, embeddings found all 45 and trigram 33. Most remaining misses at scale were more specific distractor codes (`combine_harvester`, `walk_in_cooler`) that a real taxonomy would place under the expected parent.
  - **Fields:** 39 phrases against 1,014 fields. The top 5 contained the right field for:
    - trigram: 28;
    - the hybrid: 32;
    - small embeddings: 36;
    - large embeddings: 37.
    The only misses were abbreviations ("TIB", "Comp Debt"), which the model reads in context. Rewriting phrases with an LLM *without* the PDF made results worse ("Comp Debt" became "business debt").
  - **Why exact matching stays first:** exact synonym hits kept all 23 verbatim PDF terms in the top 5 at every scale.
  - **B-tree:** stays well under a millisecond at millions of rows. It also makes "a synonym belongs to one code" a database guarantee.
  - **No cutoff:** correct and wrong candidates overlap in similarity score (fields 0.00–0.74 correct, up to 0.60 for phrases with no right answer). So search only builds the shortlist, and the LLM and the reviewer decide.
- **Consequences:**
  - **Storage.** `industries`, `equipment_types` and `field_definitions` each get three columns: `embedding halfvec(3072)` with an HNSW index (`halfvec_cosine_ops`), `embedding_model`, and `embedding_text_hash`, the sha256 of the exact embedded text.
  - **What's embedded.** One vector per code: `"{kind}: {label}. {description}. Also called: {synonyms}"`. One vector per field: `"{label}. {question}. {help text}"`. One pure, tested function builds this text. Search queries are embedded at search time and never stored. PDFs, page text, rules and unmapped clauses are not embedded.
  - **Kept up to date.** Every code and field is written through one repository path. It rebuilds the embedded text and re-embeds whenever the hash or the model differs, which covers new codes and fields from review and edits to labels, descriptions, synonyms or questions. A database test checks that a create or edit leaves no row with a missing or stale vector.
  - Each search is one embedding call per batch (about 0.3–1 s).
  - **Seed vectors are committed.** `pnpm db:seed` needs no OpenAI key. `pnpm seed:embed` (which needs a key) regenerates `packages/db/seed-data/embeddings.json`: per code or field, its model, its text hash, and the vector as base64 float16 (about 6 KB each, under 1 MB in total). A test fails if any committed vector's hash doesn't match its current text.
- **Source:** user direction (pgvector, 100x scale); implementation finding

### D-036 — Extraction looks up codes and fields with tools instead of reading full lists  (2026-11-29)
- **Area:** policy-model / workflow
- **Decision:** Supersedes the part of D-017 that puts the whole taxonomy in the prompt.
  - **One pass.** The extraction model maps terms and requirements while it reads the PDF; there's no separate classification or judging call.
  - **What's in the prompt:** the instructions and the 23 core fields. That's a fixed set (about 600 tokens), and the core-field checklist needs it (D-013).
  - **Everything else is looked up with read-only tools:**
    - `search_taxonomy(queries[])`, where `kind` is `industry`, `equipment` or `any`, default `any`, because lender lists mix both;
    - `search_fields(queries[])`, for extended fields;
    - `browse_taxonomy(kind, parent?)`, which walks the tree from the top level;
    - `list_fields(group)`, which lists one group's fields.
  - **Search order:** search, then search again in the model's own words, then browse, then "no match".
  - **What's searched for a field:** both the lender's verbatim phrase and the model's own description, written with the PDF in view.
  - **Limits:** at most 5 tool rounds. Every tool call and result is logged on the extraction run.
- **Alternatives considered:**
  - the full taxonomy and field list in the prompt;
  - a separate LLM call to judge candidates;
  - no core fields in the prompt.
- **Why:**
  - The prompt stays the same size as the catalog grows 100x.
  - Long enum lists in strict schemas run into size limits and get less accurate.
  - The model maps terms with the whole PDF in view.
  - A throwaway live test on `gpt-6-luna` showed:
    - with kind `any`, 12 hard terms mapped correctly and identically on 3 runs, in about 12 s and 3 rounds each;
    - searching one kind only had sent "Fad Medical" (an equipment code) to `healthcare`;
    - the Responses API accepts function tools together with strict structured output.
- **Consequences:** The extraction workflow runs a tool loop inside the `llm-extract` task. A retry restarts the loop, which is safe because the tools only read.
- **Source:** user direction (database lookup tools for the LLM); research (retrieve-then-choose: Ramp; hierarchical navigation: eBay); implementation finding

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

### D-034 — Extraction model: `gpt-6-luna`  (2026-11-29)
- **Area:** workflow
- **Decision:** Extraction uses `gpt-6-luna`, set in `OPENAI_MODEL`. The model id is stored on each extraction run.
- **Alternatives considered:** `gpt-5.5-2026-04-23` (a pinned snapshot, higher quality); `gpt-5.6-luna`.
- **Why:** This is a take-home submission, so low cost matters more than the last few points of quality. In the live lookup test it was the fastest of the three (11 s vs 16 s and 21 s), and with tools searching both lists it mapped 12 hard terms correctly.
- **Consequences:** The API lists no dated snapshot for it, so results can change if the model is updated; the stored model id makes runs traceable. Switching models is a config change.
- **Source:** user direction; implementation finding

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

- ~~**Guarantors:** one per application, or several with the weakest evaluated?~~: decided in D-081 (one guarantor per business; multiple guarantors noted in §3).
- ~~**Term above the lookup maximum** (Citizens)~~: decided in D-075 (fails and names the maximum).
- ~~**Best program with a hard UNKNOWN**~~: decided in D-078 (surfaces `pendingBetter` beside `bestConfirmed`; `eligible` is `true` only when confirmed).
- ~~**Fit-score formula**~~: decided in D-079 (multi-rank `1 − rankIndex / (distinctRanks − 1)`; single-program lenders redistribute program-position weight proportionally across headroom and soft rules).
- ~~**Credit-score providers**~~: decided in D-077 (shared `guarantor.fico` field).
- ~~**Advantage+ "Non-Trucking"**~~: decided in D-067 (excludes the trucking group).
- ~~**Falcon credit rating (A–E)**~~: decided in D-066 (one program; trucking A/B is an underwriter check).
- ~~**Applicant picks a group code**~~: decided in D-074 (returns `unknown` when the applicant's code is an ancestor of a rule's code).
- **"Start-up" without a definition** (Advantage+, Citizens): read as under 2 years in business (D-024). Revisit if a lender clarifies.
