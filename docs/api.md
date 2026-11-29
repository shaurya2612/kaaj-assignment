# API

`pnpm api` serves the HTTP API on `http://localhost:3001` (set `API_PORT` to change it). Interactive OpenAPI docs are at **`/docs`**, and the raw spec at `/docs/json`. Uploads need the worker running too (`pnpm worker`), since extraction runs on Hatchet. Design notes are in DECISIONS.md D-050.

## Routes

| Method and path | What it does |
|---|---|
| `POST /documents` | Upload a PDF (multipart `file`; before it, `lenderId` for an existing lender's policy update or `lenderName` for a new lender, or neither to take the name from the PDF). **409** `lender_mismatch` if the same PDF is already filed under another lender. Starts ingestion and returns **202** `{ documentId, extractionRunId, hatchetRunId, duplicateDocument }` |
| `GET /documents/:id/file` | The uploaded PDF itself, served inline for the browser's viewer (the review page opens it at a page with `#page=N`) |
| `GET /documents/:id` | The document and its extraction runs, newest first, each with `status` and, once ready, `draftVersionId` |
| `GET /versions/:id` | The full policy: programs, rules (with flags and review status), clauses and the core checklist, each with its id |
| `GET /versions/:id/diff` | What changed compared with the lender's published version (`diff: null` when there is none) |
| `POST /versions/:id/publish` | Publish a draft. **409** `publish_blocked` while unmapped requirements are open |
| `POST /versions/:id/clone` | Copy any version into a new draft (how a published policy is changed) |
| `POST /versions/:id/rules`, `PATCH /rules/:id`, `DELETE /rules/:id` | Edit a draft's rules. A new rule without a `source` needs `reviewerSource`: where it comes from (D-059). `PATCH { "reviewStatus": "approved" }` approves a rule as it is. Each rule in `GET /versions/:id` has `original`: the rule as read, once it has been changed (D-054) |
| `POST /versions/:id/programs`, `PATCH /programs/:id`, `DELETE /programs/:id` | Edit a draft's programs |
| `POST /unmapped/:id/new-field` | Check a new question for a clause and save it if it passes (D-055): `{ field, useAnyway? }` → **201** `{ field, review }` (saved as provisional in that draft until it's published, D-056), or **200** `{ field: null, review }` when refused (`review.verdict`: `irrelevant`, `fair_lending`, or `duplicate` unless `useAnyway`). Calls the model; needs `OPENAI_API_KEY` |
| `POST /versions/:id/new-field` | Like `/unmapped/:id/new-field`, for a rule added without a PDF sentence: `{ field, reviewerSource, useAnyway? }`; the question is checked against `reviewerSource` (D-059) |
| `POST /unmapped/:id/reopen` | Undo the decision on a clause in a draft, removing the rule it added. **409** `not_resolved` if it has none |
| `POST /unmapped/:id/resolve` | `{ "resolution": "dismissed", "note": "…" }`, `{ "resolution": "manual_check" }` or `{ "resolution": "new_field", "rule": { … } }` |
| `GET /lenders`, `POST /lenders`, `GET /lenders/:id/versions` | Lenders and their versions |
| `GET /field-definitions`, `POST /field-definitions`, `GET /taxonomy` | The field catalog and the industry and equipment codes. `GET /field-definitions` lists active fields; `?versionId=` adds that draft's provisional questions (D-056). `POST /field-definitions` isn't checked; it's for scripts and seed data. The review screen adds questions through `/unmapped/:id/new-field` |
| `GET /form-fields` | Active applicant questions (`?scope=profile|deal&tier=core|extended&ranked=true`), excluding provisional and derived fields (D-056). `ranked=true` orders questions by published lender impact (D-031) |
| `POST /businesses`, `GET /businesses`, `GET /businesses/:id`, `PATCH /businesses/:id` | Create, list, read (with grouped answers and brief models), and update businesses and their reusable profile answers |
| `GET /businesses/:id/questions` | Profile questions that could change a lender's answer on any of the business's open loan requests, summed across them and most useful first, with `checkedRequests` and `checking` (D-094) |
| `POST /businesses/:id/answers` | Save profile answers and, on each open loan request, start a check scoped to the lenders they affect. Returns `{ savedKeys, affectedLenderIds, rechecked: [{ applicationId, runId }], skipped }`; a request still being checked is skipped |
| `POST /businesses/:id/applications`, `GET /applications`, `GET /applications/:id`, `PATCH /applications/:id` | Create draft loan requests, list (optionally filtered by `?businessId=`), read merged profile + deal answers, and update deal answers |
| `DELETE /applications/:id` | Delete a draft loan request (**409** `not_draft` once submitted or withdrawn) |
| `POST /applications/:id/withdraw` | Withdraw a loan request so future policy updates no longer re-check it |
| `POST /applications/:id/submit` | Start underwriting against every published lender, cancelling a check in progress. Returns **202** `{ runId, hatchetRunId }`. `{ failOnceLender, alwaysFailLender }` force a lender check to fail for demos, and are accepted only when the API runs with `ENABLE_FAULT_INJECTION=1` (otherwise **422**) |
| `GET /runs/:id` | Underwriting run status and progress (`completedLenders` out of `totalLenders`) |
| `GET /applications/:id/results` | Latest result per lender from finished checks only (ranked eligible → needs info → not eligible → error), `earlierResults` history, policy-update flags, ranked `nextQuestions`, `checking` (progress of a check still running, or `null`) and `answersChangedSinceCheck` (answers edited after the check the results came from) |
| `GET /applications/:id/lenders/:lenderId/questions` | Per-lender follow-up questions ordered by tier impact (D-015) |
| `POST /applications/:id/answers` | Save follow-up profile/deal answers to their owners and start a scoped re-check (**202**) for only the affected lenders. **409** `run_in_progress` while another check on the loan request is unfinished; nothing is saved |

Any change to a published or archived version answers **409** `not_draft`.

## Errors

Every error has one shape:

```json
{ "error": { "code": "validation_failed", "message": "the request is not valid", "fields": [{ "path": "body.value", "message": "Invalid input" }] } }
```

| Status | Codes |
|---|---|
| 404 | `not_found` |
| 409 | `not_draft`, `publish_blocked`, `not_resolved`, `program_in_use`, `already_resolved`, `duplicate`, `lender_mismatch`, `withdrawn`, `run_in_progress` |
| 422 | `validation_failed` (with `fields`), `invalid`, `invalid_pdf` |
| 500 | `internal` (details are logged, not returned) |

## Walk-through with curl

```sh
# 1. Upload: returns at once with the ids
curl -s -F lenderName='Harbor Point Leasing' -F file=@packages/ingestion/test/fixtures/harbor-point/policy.pdf localhost:3001/documents
# → {"documentId":"<doc>","extractionRunId":"…","hatchetRunId":"…","duplicateDocument":false}

# 2. Follow the status: queued → extracting → validating → pending_review (about a minute)
curl -s localhost:3001/documents/<doc>
# → {…,"runs":[{"status":"pending_review","draftVersionId":"<version>",…}]}

# 3. Read the draft
curl -s localhost:3001/versions/<version>

# 4. Edit a rule: the checks run again and it is marked "edited"
curl -s -X PATCH localhost:3001/rules/<rule> -H 'content-type: application/json' -d '{"value":680}'

# 5. Publishing is blocked until every unmapped requirement is resolved
curl -s -X POST localhost:3001/versions/<version>/publish
# → 409 {"error":{"code":"publish_blocked","message":"4 unmapped requirement(s) must be resolved before publishing"}}
curl -s -X POST localhost:3001/unmapped/<clause>/resolve -H 'content-type: application/json' -d '{"resolution":"manual_check"}'

# 6. Publish; later changes need a clone
curl -s -X POST localhost:3001/versions/<version>/publish
curl -s -X PATCH localhost:3001/rules/<rule> -H 'content-type: application/json' -d '{"value":700}'
# → 409 {"error":{"code":"not_draft","message":"version 1 is published; clone it into a new draft to make changes"}}
curl -s -X POST localhost:3001/versions/<version>/clone
```

### Walk-through: businesses and loan requests

```sh
# 1. Inspect core profile and deal questions
curl -s 'localhost:3001/form-fields?scope=profile&tier=core'
curl -s 'localhost:3001/form-fields?scope=deal&tier=core'

# 2. Add a business with core profile answers (note: answers are validated against active field definitions)
curl -s -X POST localhost:3001/businesses \
  -H 'content-type: application/json' \
  -d '{
    "name": "Rivera Excavation",
    "answers": {
      "business.industry": "construction",
      "business.state": "TX",
      "business.start_date": "2020-04-01",
      "guarantor.fico": 715
    }
  }'
# → {"id":"<business>","name":"Rivera Excavation","grouped":{"business":{...},"guarantor":{...},"credit":{},"loan":{},"equipment":{},"extended":{}},...}

# 3. Create a draft loan request for that business and update deal answers
curl -s -X POST localhost:3001/businesses/<business>/applications \
  -H 'content-type: application/json' \
  -d '{"answers":{"deal.has_guarantor":true,"loan.amount":120000,"equipment.type":"construction_equipment_heavy"}}'
curl -s -X PATCH localhost:3001/applications/<application> \
  -H 'content-type: application/json' \
  -d '{"answers":{"loan.term_months":48}}'

# 4. Check lenders: returns at once; the worker checks every published lender in parallel
curl -s -X POST localhost:3001/applications/<application>/submit
# → 202 {"runId":"<run>","hatchetRunId":"…"}
# A request with a required answer missing fails at once: the run's error says
# "2 answers are missing: A and B. Answer them, then check lenders again."

# 5. Follow progress: queued → validating → evaluating → completed
curl -s localhost:3001/runs/<run>
# → {"status":"evaluating","completedLenders":3,"totalLenders":5,…}

# 6. Read the ranked results and the questions worth answering next
curl -s localhost:3001/applications/<application>/results
# → {"results":[{"lenderName":"Stearns Bank","status":"eligible","eligible":true,"bestConfirmed":{"name":"Tier 3",…},
#      "pendingBetter":null,"fitScore":41,"criteria":[{"outcome":"pass","message":"…","source":{"page":1,"quote":"…"}},…]},…],
#    "nextQuestions":[{"field":"credit.paynet","reason":"Could change 2 lenders' answers",…}],…}

# 7. Answer a follow-up question: re-checks only the lenders that read it
curl -s -X POST localhost:3001/applications/<application>/answers \
  -H 'content-type: application/json' \
  -d '{"answers":{"credit.paynet":700}}'
# → 202 {"savedKeys":["credit.paynet"],"affectedLenderIds":[…],"runId":"<run>","hatchetRunId":"…"}

# 8. Withdraw when no longer needed: policy updates stop re-checking it
curl -s -X POST localhost:3001/applications/<application>/withdraw
```

`apps/api/src/__tests__/app.db.test.ts` runs this walk-through end to end against the test database, with the `underwrite` steps run in-process in place of Hatchet (D-091).
