# API

`pnpm api` serves the HTTP API on `http://localhost:3001` (set `API_PORT` to change it). Interactive OpenAPI docs are at **`/docs`**, and the raw spec at `/docs/json`. Uploads need the worker running too (`pnpm worker`), since extraction runs on Hatchet. Design notes are in DECISIONS.md D-050.

## Routes

| Method and path | What it does |
|---|---|
| `POST /documents` | Upload a PDF (multipart `file`; before it, `lenderId` for an existing lender's policy update or `lenderName` for a new lender, or neither to take the name from the PDF). **409** `lender_mismatch` if the same PDF is already filed under another lender. Starts ingestion and returns **202** `{ documentId, extractionRunId, hatchetRunId, duplicateDocument }` |
| `GET /documents/:id` | The document and its extraction runs, newest first, each with `status` and, once ready, `draftVersionId` |
| `GET /versions/:id` | The full policy: programs, rules (with flags and review status), clauses and the core checklist, each with its id |
| `GET /versions/:id/diff` | What changed compared with the lender's published version (`diff: null` when there is none) |
| `POST /versions/:id/publish` | Publish a draft. **409** `publish_blocked` while unmapped requirements are open |
| `POST /versions/:id/clone` | Copy any version into a new draft (how a published policy is changed) |
| `POST /versions/:id/rules`, `PATCH /rules/:id`, `DELETE /rules/:id` | Edit a draft's rules. `PATCH { "reviewStatus": "approved" }` approves a rule as it is |
| `POST /versions/:id/programs`, `PATCH /programs/:id`, `DELETE /programs/:id` | Edit a draft's programs |
| `POST /unmapped/:id/resolve` | `{ "resolution": "dismissed", "note": "…" }`, `{ "resolution": "manual_check" }` or `{ "resolution": "new_field", "rule": { … } }` |
| `GET /lenders`, `POST /lenders`, `GET /lenders/:id/versions` | Lenders and their versions |
| `GET /field-definitions`, `POST /field-definitions`, `GET /taxonomy` | The field catalog and the industry and equipment codes |

Any change to a published or archived version answers **409** `not_draft`.

## Errors

Every error has one shape:

```json
{ "error": { "code": "validation_failed", "message": "the request is not valid", "fields": [{ "path": "body.value", "message": "Invalid input" }] } }
```

| Status | Codes |
|---|---|
| 404 | `not_found` |
| 409 | `not_draft`, `publish_blocked`, `program_in_use`, `already_resolved`, `duplicate`, `lender_mismatch` |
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
