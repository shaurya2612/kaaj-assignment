# Northwind Equipment Capital: synthetic test policy

An invented lender policy, used to test extraction on a document the prompt was never tuned on. It isn't based on a real lender, so unlike the sample PDFs it can be committed. It is a different document from the worked example inside the extraction prompt (D-042).

| File | What it is |
|---|---|
| `policy.md` | The policy text. It is rendered to `policy.pdf` and uploaded like any lender PDF. Page 2 starts at the page break before "Launch Program". |
| `expected.json` | The answer key: what a correct extraction returns, in the extraction output shape (D-043). The `confidence` values are left out, because they aren't graded. |

## What each part tests

| Case | Where in `policy.md` | Expected result |
|---|---|---|
| A 3-tier grid, one rule per cell | Credit Tiers table | 12 rules on `gold` / `silver` / `bronze` |
| An unnamed variant becomes a condition, not a program (D-041) | "No PayNet on file?" | 6 rules with `appliesWhen` PayNet missing; the PayNet-present rules get the opposite condition |
| A named variant becomes a program (D-041) | Launch Program | Program `launch`, applying when `business.is_startup` |
| Base rates are a program's rate note, not rules | Buy Rates table | `rateNote` on each tier |
| Rate adjustments | Private-party, titled vehicles | 2 `rate_adjustment` rules, one of them a range |
| A lookup table, including a "not offered" row | Maximum Term by Equipment Age | `lookup` on `loan.term_months` by `equipment.age_years`; "Over 12" gives `max: null` |
| Soft wording | "We prefer … annual sales" | `soft` rule |
| "Not desired" (D-041) | Repossessions | A `hard` rule with the `not_desired` note |
| Bankruptcy only when there is one (D-032) | "No bankruptcies discharged within the last 5 years" | `min` on years since bankruptcy, applying when `has_bankruptcy` |
| A requirement needing a new field | Down payment, homeownership | Unmapped clauses of kind `field` |
| Close but wrong existing field | "US citizens or permanent residents" | Unmapped. `guarantor.is_us_citizen` would wrongly reject permanent residents |
| A fair-lending trap (D-039) | "married guarantors" | Unmapped, with `fairLendingConcern` and a neutral alternative |
| One list mixing industries and equipment | Restricted Industries and Equipment | Two `not_in` rules, each with the lender's terms |
| A term with no code, and no widening (D-038) | Crypto mining | Unmapped clause of kind `code` |
| One term mapping to two codes | "ATMs and kiosks" | `atm` and `kiosk` |
| A value outside a field's options | Puerto Rico | Unmapped clause of kind `other`; CA and NY become a rule |
| "Call to discuss" | Restaurants | A `manual` rule that applies to restaurants |
| Document requirements, with and without a condition | Documentation | 2 `require_docs` rules |
| A lender-wide discretion statement (D-041) | "sole discretion" | One `manual` rule with no program |
| Broker terms, lender process and boilerplate (D-041) | Other | 5 `notRequirements` |
| The core-field checklist (D-013) | Whole document | 17 covered, 5 not mentioned, 1 ambiguous (citizenship) |
