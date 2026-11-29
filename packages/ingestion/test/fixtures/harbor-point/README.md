# Harbor Point Leasing: synthetic test policy

An invented trucking lender. Like Northwind, it isn't based on a real lender and isn't the prompt's worked example. `expected.json` is the answer key in the extraction output shape (D-043), with confidence values left out.

| Case | Where in `policy.md` | Expected result |
|---|---|---|
| No named programs | Whole document | No programs; every rule is lender-wide |
| A state **allow-list** | "TX, OK, LA and AR only" | `in` on `business.state` |
| An industry allow-list naming a group | "trucking and transportation companies" | `in` on `business.industry` with the group code `transportation`. The lender names the group itself, so this isn't widening |
| A variant without a name becomes a condition (D-041) | "Corporation-only deals" | Rules that apply when `deal.has_guarantor` is false (7 years, $2M revenue) |
| "If no PayNet" in one sentence | "680 if the business has no PayNet score" | Two FICO rules with opposite PayNet conditions |
| A derived field | "Start-ups are not offered" | `is_false` on `business.is_startup` |
| Never vs. within N years | "No bankruptcies at any time" | `is_false` on `guarantor.has_bankruptcy` |
| A **two-dimension lookup** | Term table by equipment type and age | One `lookup` with dims `equipment.type`, `equipment.age_years`; "Not offered" gives `max: null` |
| Equipment allow-list | "Class 8 trucks, Class 8 trailers and reefer trailers" | `in` on `equipment.type` with three terms |
| New fields | Mileage, power units, Class A CDL | Unmapped clauses of kind `field` |
| An age-based fair-lending trap (D-039) | "Guarantors over 70 … co-signer" | Unmapped, with `fairLendingConcern` |
| Pricing condition on a code | "Reefer trailers: rate +0.50%" | `rate_adjustment` when `equipment.type` is `reefer_trailer` |
| Case-by-case | Dump trucks, sale-leasebacks | `manual` rules with conditions |
| Soft wording | "We prefer … 50% of the request" | `soft` rule on `credit.comparable_credit_ratio` |
| Lender-wide decision statement (D-041) | "credit committee" | One `manual` rule with no program |
| Broker terms and boilerplate | Referral fees, equal-opportunity line | 2 `notRequirements` |
