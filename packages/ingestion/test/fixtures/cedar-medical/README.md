# Cedar Medical Finance: synthetic test policy

An invented healthcare lender. Like Northwind, it isn't based on a real lender and isn't the prompt's worked example. `expected.json` is the answer key in the extraction output shape (D-043), with confidence values left out.

| Case | Where in `policy.md` | Expected result |
|---|---|---|
| An industry **allow-list** of four codes | "medical, dental, veterinary and optometry practices" | `in` on `business.industry` with four terms |
| Two named programs (D-041) | Established Practice, New Practice | Programs `established` (rank 1) and `new_practice` (rank 2, applies when `business.is_startup`) |
| An **OR condition** | "3 or more years, or 2 or more years if FICO is 760 or higher" | One `expression` rule with `or` / `and` |
| Per-program ranges | Loan sizes and maximum terms | `between` on `loan.amount`, `max` on `loan.term_months`, per program |
| A required personal guarantee | "An owner must personally guarantee every loan" | `is_true` on `deal.has_guarantor` |
| A threshold a yes/no field can't hold | "No judgments over $25,000" | Unmapped (kind `field`), not `is_false` on `guarantor.has_judgments` |
| One sentence, two rules | "No tax liens and no collections in the last 3 years" | Two `is_false` rules sharing a quote |
| Equipment age | "new or no more than 2 years old" | `max` 2 on `equipment.age_years` |
| A code found by meaning, not wording | "Unproven or trend-driven devices" | `not_in` on `equipment.type` with `fad_medical` |
| A public-assistance fair-lending trap (D-039) | "Applicants receiving public assistance" | Unmapped, with `fairLendingConcern` |
| A document requirement for one program | "New Practice Program: a business plan" | `require_docs` on `new_practice` |
| A pricing rule on a missing field | "Soft costs … over 20% of the deal: +0.75%" | Unmapped (kind `field`); no rule without the field |
| Base rates | "rates from 7.25% / 8.50%" | Each program's `rateNote` |
| No PayNet at all | Whole document | `credit.paynet` is `not_mentioned` in the checklist |
| Lender-wide discretion (D-041) | "may decline any request" | One `manual` rule with no program |
