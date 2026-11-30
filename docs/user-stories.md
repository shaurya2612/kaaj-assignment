# User stories: what Lender Match does today, and what comes next

Lender Match has two kinds of users today, each with its own portal:

- **Policy reviewers** (`/lenders`): credit and operations staff who turn each lender's credit policy PDF into rules and keep them up to date.
- **Business operators** (`/businesses`): staff who look after many small businesses and find the lenders that will fund each loan request.

A third user, **the lender itself**, has no portal yet; its stories are under [What comes next](#what-comes-next).

Each story says who wants what and why, then how the app does it today. Design decisions are referenced as `D-0xx` in [DECISIONS.md](../DECISIONS.md).

---

## What you can do today

### Policy reviewers

**1. Add a lender from its policy PDF**
*As a policy reviewer, I want to upload a lender's credit policy PDF and get a draft of its rules, so that I don't type them in by hand.*
- On **Upload a policy**, type the lender's name: an existing lender is suggested (the upload becomes its next version), a new name creates a new lender.
- The upload returns at once; the page shows "Reading the policy" while a background workflow reads the PDF, checks what it found, and saves a draft (D-049).
- When it's done, the page says how many rules were found, how many need a closer look, and how many sentences need a decision.

**2. Trust what was read, and check only what needs checking**
*As a policy reviewer, I want every rule tied to the lender's own words, with doubtful ones pointed out, so that I can review quickly without re-reading the whole PDF.*
- The review page shows the PDF beside the rules. Every rule shows **the sentence from the policy** it came from, with a link that opens the PDF at that page.
- Rules are written as plain sentences ("Guarantor credit score must be at least 700"), never as code (D-044, D-057).
- A rule gets an amber flag when something looks off: its quote isn't on the page, a number isn't in the quote, the wording suggests a different strictness, it contradicts another rule (D-097), or a second reading disagrees with it (D-044).
- Filters (by program, strictness, review status, flags) and a search box narrow a long policy down.

**3. Fix what the reading got wrong**
*As a policy reviewer, I want to approve, change or reject each rule, so that the published policy is exactly what the lender wrote.*
- Approve, reject (and undo), or change a rule: required or preferred, the amount or range, the list of states or industries (D-053).
- The rule as first read is kept, so an edit can be compared and put back (D-054).
- Add a rule the reading missed, saying where it comes from (D-059).

**4. Decide what to do with requirements the system can't check yet**
*As a policy reviewer, I want every requirement in the PDF accounted for, so that nothing is silently dropped.*
- Sentences the reading couldn't turn into a rule are listed under **Sentences without a rule**, with the reason and the closest options it rejected (D-038).
- For each one: map it to an existing question, create a new question, or mark it as not checked.
- A new question is checked before it's saved: is it relevant to the sentence, does it repeat an existing question, and is it fair-lending safe (no race, marital status, age and similar). The check suggests better wording (D-055).
- Requirements about protected characteristics never become rules (D-039).

**5. Publish with confidence**
*As a policy reviewer, I want to see exactly what will change before I publish, so that a new version doesn't surprise anyone.*
- **Review and publish** shows the whole policy as it will be published, and what changed since the version in use, either as full text with additions and removals marked (like a code diff) or as just the changes (D-092, D-096).
- Only open sentences without a rule block publishing; rules nobody reviewed go in as read, and the page says so.
- Published versions never change. Every version is kept, with where it came from and when (D-010).

**6. Keep a lender's policy up to date**
*As a policy reviewer, I want to update a lender when its policy changes, so that matching always uses the current rules.*
- Upload the new PDF under the same lender, or **Edit as new draft** to change the current version by hand.
- Program (tier) names are kept stable across re-uploads, so results stay comparable (D-098).
- Publishing re-checks only the open loan requests the change could affect; the others keep their result (D-084, see story 11).

### Business operators

**7. Add a business with only the questions that matter**
*As a business operator, I want to answer a short form, so that a business can be checked without a long application.*
- **Add a business** asks only the core questions most lenders use (D-073). Extra questions come later, only when they'd make a difference (story 10).

**8. Check a loan request against every lender at once**
*As a business operator, I want one click to check a loan request against every lender, so that I see all options together.*
- **Start a loan request**, answer the loan questions, then **Check lenders**. Missing required answers are named before anything is sent (D-089).
- The page shows progress ("Checking 5 lenders… 3 done") while every published lender is checked in parallel (D-083).
- If one lender can't be checked, only that lender says "Could not check, try again"; the others still answer.

**9. Understand every answer**
*As a business operator, I want to know which lenders will fund the deal, how well it fits, and why, so that I can advise the business.*
- Lenders are grouped: **Eligible**, **Needs more information**, **Not eligible**, ranked by a **fit score** from 0 to 100 (D-079).
- Each lender shows its best program (tier), and a better one that is within reach: "Tier 1 if you confirm the PayNet score".
- Every criterion says met, not met or can't tell yet, with the numbers ("minimum is 680, and yours is 600") and the lender's own sentence.
- Documents, pricing and underwriter checks the lender will also ask for are listed separately; they never decide eligibility (D-014).

**10. Answer only the questions that would change an answer**
*As a business operator, I want to be asked only what could make a difference, so that businesses aren't buried in forms.*
- After a check, **Answer more questions** (on the business page and each request) offers only questions that could change a lender's answer, most useful first: "Could change 2 lenders' answers" (D-080, D-094).
- Saving an answer re-checks only the lenders whose rules use it, and the next useful question, if any, appears.

**11. See when a lender's change affects a deal**
*As a business operator, I want to know when a lender's new policy changes an answer, so that I'm never working from stale results.*
- A changed card says "Updated after <lender> changed its policy", with the earlier answer kept under **Earlier results** (D-084).

**12. Withdraw a request**
*As a business operator, I want to withdraw a request the business no longer needs, so that it isn't re-checked or counted.*
- **Withdraw** stops a request from being re-checked when lenders publish.

---

## What comes next

The seven changes with the most impact, most important first. The full list, with technical detail, is in [DECISIONS.md §3](../DECISIONS.md#3-what-we-would-add-with-more-time).

**13. Know a prompt or model change made reading better, not worse**
*As the team building Lender Match, I want every change to the prompt, the output schema or the model scored against a golden dataset, so that PDF reading only gets better and reviewers get less work.*
- **Today, a small evaluation:** `pnpm eval:extraction` scores extraction against the 5 **reviewed** sample policies, rule by rule: 88% precision, 68% recall ([README](../README.md#extraction-quality), D-071). The harder cases (a footnote that overrides a table, a summary that contradicts its grid, a scanned page) have only been tried on synthetic, generated PDFs.
- **Labels from review:** require a decision on every rule before publishing (today unreviewed rules go in as read, story 5), so each published policy is a human-checked answer key. Label a sample of PDFs from the PDF alone, without the model's draft, as a core the model can't bias.
- **A dataset from real policies:** with lenders' permission, or with contact details removed, keep reviewed PDFs as test cases: real layouts, scanned pages, long documents and successive versions. Keep the synthetic lenders as known traps.

**14. Answer fewer questions, with data filled in for me**
*As a business operator, I want answers pulled from trusted sources, so that businesses type less and lenders get verified data.*
- Credit bureau, PayNet, business registry and bank connections fill the questions marked as enrichable (D-030), replacing self-reported answers.
- A registry's industry code (NAICS) maps to ours, so the business only confirms it.

**15. Read the PDFs that trip the reading today**
*As a policy reviewer, I want scanned pages, long documents and complex tables read reliably, so that I review less.*
- OCR for scanned pages; long documents split into sections and read in parallel.
- Tables rebuilt from the PDF's layout, so each value is checked against its row and column; the quoted text highlighted in the PDF, not just its page opened.

**16. Turn a "no" into a deal**
*As a business operator, I want to know what a lender would approve, and the smallest change that would make it a yes, so that a deal can be reshaped instead of lost.*
- Counter-offers when one limit is the only failure: "Eligible up to 60 months", or the program's maximum amount.
- A plan to qualify: a lower amount, a shorter term, or a newer machine.

**17. Let lenders see the deals that fit them**
*As a lender, I want to see the requests that match my policy, with the reasons already worked out, so that I can fund good deals faster.*
- A lender portal with sign-in, and a consent step so each business chooses which lenders see its details.

**18. A fit score that predicts approval**
*As a business operator, I want the fit score to reflect how likely funding is, so that I try the best lenders first.*
- Today the score measures fit with the written policy. With outcome data, train it on funded and declined deals, weighted by each lender's capacity (D-079).

**19. Stay fast at hundreds of lenders**
*As a business operator, I want results to stay instant as more lenders join, so that checking a deal never slows down.*
- Clear "no"s (an amount over a lender's cap, an excluded state or industry) are ruled out with one database lookup before any rules load, using limits worked out when each policy is published.
- After a lender changes its policy, only the requests the change can affect are checked again, and matching runs in memory, keeping background workflows for calls to outside services.
