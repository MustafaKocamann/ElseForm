# 4B.3 · Goldfish review

## Input check

All 30 text inputs readable at 61c85cf. No images or attachments. Target: design_draft.md (1–117 feature, 118–152 implementation). Stage 6 reads the target only.

## Decisions for review

No blockers. The 13 Major and 12 Nit observations include overlapping findings. All 21 edits were applied to the plan after approval. The matrix records the original review. The matrix preserves the original severities.

1. Protect visible targets and database resources first (D1, D3, Z3, T1, P1). D3 extends admission control to both upload routes. The approved change also affects card uploads under load.
2. Complete validation and response contracts (C1 with P3, D2, K3, C3, P4, Z1, Z2, P2). Clarify the shared lock and regression tests (C2). The current lock permits simultaneous submissions.
3. Make intermediate commits testable (R1 with K2), separate portable and Linux coverage (A1 with K1), and make verification reproducible (R2, T2, T3, C4 with T4, S1).

Stage sources: [initial review](zoom_out_report.md), [comprehension](comprehension_report.md), [critics](critic_report.md), [second review](intermediate_zoom_out_report.md), [readiness](implementation_readiness_report.md).

## Prioritized actions and traceability matrix

The reviewed version was design_draft.md at 61c85cf. The [current draft](docs/reviews/design_draft.md) includes the accepted changes. All ten independent reviews completed. Numbers refer to the frozen review input. See [Elephant decisions](goldfish_review_report.md) for exact changes.

| Finding | Reviewer | Severity | Target section | Issue | Action |
| --- | --- | --- | --- | --- | --- |
| Z3 | 5 · Inventive catalyst | Major | Reads and errors | Slow downloads can hold a database connection. | Copy the authorized key, end the read transaction with db.rollback() before images.open_photo and access no ORM state afterwards. Pause a download in the persistence test and verify the connection returns to the pool before streaming finishes. |
| C1 | 6 · Comprehension | Major | Submission and validation | The author declaration is ambiguous. | The trial author sets photo_equivalent=true when the note conveys all meaningful image information. Keep any valid supplied description even when true. False requires a nonblank description. The server validates the declaration and text, without interpreting pixels. |
| C2 | 6 · Comprehension | Major | Transaction and retries | The barrier assumes compatible locks. | Keep PostgreSQL FOR SHARE on the published card. Synchronize two same-card submissions before insert with a bounded barrier. Separately race different published cards with one actor and UUID. Verify publication changes wait for the shared lock using a separate writer test without that barrier. |
| D1 | 7 · Design | Major | Transaction and retries | A hidden source could evict a visible target. | Authorize and lock the target first. If unavailable, return 404. If the actor's UUID belongs to another card, return opaque 409 regardless of source visibility. Never load its details or return its view. Apply the same rule after a lost race. Test both routes with a hidden source and a published target. |
| D2 | 7 · Design | Major | Submission and validation | The multipart contract omits the NUL failure path. | Reject NUL in all decoded text fields before image preparation. Test an embedded NUL in photo_alt returns 422 without preparing or storing a file. |
| D3 | 7 · Design | Major | Submission and validation | Buffered concurrent bodies escape the decoder limit. | In card_form.py introduce a separate two-slot nonblocking admission guard per process shared by card and trial uploads. Acquire after authentication and rollback, before reading. Return 503 with Retry-After: 1 when full. Release in finally after the worker exits, including disconnect and cancellation. Keep the decoder limit. Test two stalled bodies, a rejected third, disconnect recovery and parser errors. Document that this bounds concurrent buffers, not duration or aggregate capacity across processes. |
| P1 | 7 · Style | Major | Schema and rollout | Partial rollback may let JSON bypass photo comparison. | Before reverting to a writer that ignores photo identity, suspend both JSON and multipart trial writes. Retain files and columns and resume only after verifying cross-route conflicts with a compatible writer. |
| A1 | 8 · Zoom out | Major | Detailed Implementation | Portable tests would depend on Linux publication. | Use seeded rows and fixture WebP files for portable GET, paging, replay and negative tests. Run successful uploads, both cross-route orders, POST/detail/history parity, races and actual cleanup in Linux through test_photo_persistence.py and photo_cases.py. |
| R1 | 9 · Readiness | Major | Detailed Implementation | Step 2 introduces HTTP tests before their endpoint exists. | Keep input schema, parser and parser unit tests in step 2. Move TrialView, trial_view and the trial route tests to step 3 with the handlers. Run existing JSON tests after each step. |
| K1 | 9 · Codebase | Major | Detailed Implementation | Real successful writes cannot run on Windows. | Use the A1 test split. Seed existing rows for portable replay and use real Linux storage for first writes. |
| K2 | 9 · Codebase | Major | Detailed Implementation | The response schema can break intermediate commits. | Apply R1 once. Move the entire output schema and mapper change together. |
| K3 | 9 · Codebase | Major | Detailed Implementation | The existing JSON OpenAPI operation is omitted. | In routers/trials.py and test_validation_responses.py also document and assert the existing JSON POST with elseform cookie, Origin, X-CSRF-Token, TrialInput, 200 TrialView and 401, 403, 404, 409, 422 and 503. Preserve the JSON body parser. |
| T1 | 9 · Style | Major | Verification plan | Standalone Alembic could run against an unintended database. | Before separate Alembic commands, explicitly configure POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB and credentials for a disposable local instance. Verify the host, port and current_database() against that instance. Stop on mismatch or missing isolation. Never log credentials. |
| Z1 | 5 · Zoom out | Nit | Detailed Implementation | The two OpenAPI definitions may drift. | Add backend/app/routers/cards.py to step 3. Parameterize upload_schema by input model and use it for both multipart routes. Assert the distinct required fields and unchanged JSON schema. |
| Z2 | 5 · Zoom out | Nit | Transaction and retries | Rollback ownership is unclear. | On confirmed pre-commit failure or a lost race call rollback_photo(db, created) once if a creation handle exists, otherwise call db.rollback() once. Do not start cleanup if rollback fails. |
| C3 | 6 · Comprehension | Nit | Reads and errors | Legacy photos need a response example. | For published card 7 and trial 9 with a historical key, return photo=/api/cards/7/trials/9/photo, photo_alt=null and photo_equivalent=null. Seed that row at 0002 and test its view and 409 replay after upgrade. |
| C4 | 6 · Comprehension | Nit | Verification plan | The advisory is unnamed. | Recheck Pillow GHSA-rr9w-vmjp-9cg9 with uv audit --locked before merge and record the current result. |
| S1 | 7 · Structure | Nit | Overview and Goals | Markdown line anchors may fail in rendered documents. | Use the existing 4B heading, client contract heading 2. Ekran ve API sözleşmesi and SPEC heading 1. Requirements for the three links. |
| P2 | 7 · Style | Nit | The Problem and Alternatives Considered | Two consequences are vague. | A summary envelope would break the client's direct Trial contract. A combined endpoint would need explicit preservation of JSON validation errors and the generated OpenAPI schema. |
| P3 | 7 · Style | Nit | Submission and validation | The declaration needs an explicit definition. | Apply C1 once with both the true and false conditions. |
| P4 | 7 · Style | Nit | Transaction and retries and Reads and errors | Cleanup failure and ownership are ambiguous. | If discard_unbound returns false or raises, return 503. Set is_owner to true exactly when the trial author and card author have the same user ID. |
| R2 | 9 · Readiness | Nit | Detailed Implementation | Reauthentication after recreation is unspecified. | Preserve the client cookie across API recreation, GET /api/cards, assert 200 and refresh X-CSRF-Token before retrying the POST as the same actor. |
| T2 | 9 · Style | Nit | Detailed Implementation | The two retry orders are implicit. | Test JSON followed by multipart and multipart followed by JSON with the same actor and request_id in each pair. Expect 409 on the second request. |
| T3 | 9 · Style | Nit | Verification plan | Missing Docker fails the test instead of skipping it. | If the persistence test fails or does not run, storage verification remains open. |
| T4 | 9 · Style | Nit | Verification plan | The audit item lacks an identifier. | Apply C4 once. |

## GoldfishContext

- .github/workflows/ci.yml
- README.md
- SECURITY.md
- backend/app/auth.py
- backend/app/main.py
- backend/app/models.py
- backend/app/routers/card_form.py
- backend/app/routers/cards.py
- backend/app/routers/trials.py
- backend/app/schemas.py
- backend/app/services/cards.py
- backend/app/services/images.py
- backend/app/services/trials.py
- backend/migrations/versions/0002_card_photo.py
- backend/tests/photo_cases.py
- backend/tests/test_card_creation.py
- backend/tests/test_cards.py
- backend/tests/test_migrations.py
- backend/tests/test_photo_persistence.py
- backend/tests/test_trials.py
- backend/tests/test_validation_responses.py
- docs/PLAN.md
- docs/SPEC.md
- docs/STATUS.md
- docs/TESTING.md
- docs/client/client_architecture_spec.md
- docs/data/architecture_spec.md
- docs/security/security-implementation-plan.md
- frontend/lib/api.ts
