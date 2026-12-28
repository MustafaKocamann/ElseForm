# Goldfish Annotated Review Report

Status: resolved

**Target** [design_draft.md](docs/reviews/design_draft.md) lines 1–158, synchronized with [the plan](docs/PLAN.md#4b3--deneme-fotoğrafı--teknik-plan). The original review used lines 1–152 at 61c85cf. All 21 edits were approved and applied to the design. Implementation awaits separate approval. Scope links point to the revised text.

## Prioritized Findings & AI Suggestions

### Z3 · 5 · Inventive catalyst · Major

- **Scope** [Reads and errors](docs/reviews/design_draft.md#L71)
- **Finding** Slow downloads can hold a database connection.
- **Rationale** PhotoResponse closes the file while the request-scoped database dependency survives streaming. FastAPI routing.py sends the response within request_stack.
- **Decision** APPLIED
- **Approved edit** Copy the authorized key, end the read transaction with db.rollback() before images.open_photo and access no ORM state afterwards. Pause a download in the persistence test and verify the connection returns to the pool before streaming finishes.

### C1 · 6 · Comprehension · Major

- **Scope** [Submission and validation](docs/reviews/design_draft.md#L48)
- **Finding** The author declaration is ambiguous.
- **Rationale** The note is the nearby text under the 4B photo policy.
- **Decision** APPLIED
- **Approved edit** The trial author sets photo_equivalent=true when the note conveys all meaningful image information. Keep any valid supplied description even when true. False requires a nonblank description. The server validates the declaration and text, without interpreting pixels.

### C2 · 6 · Comprehension · Major

- **Scope** [Transaction and retries](docs/reviews/design_draft.md#L143)
- **Finding** The barrier assumes compatible locks.
- **Rationale** published uses with_for_update(read=True). The shared lock permits concurrent readers. An exclusive lock could stall the barrier.
- **Decision** APPLIED
- **Approved edit** Keep PostgreSQL FOR SHARE on the published card. Synchronize two same-card submissions before insert with a bounded barrier. Separately race different published cards with one actor and UUID. Verify publication changes wait for the shared lock using a separate writer test without that barrier.

### D1 · 7 · Design · Major

- **Scope** [Transaction and retries](docs/reviews/design_draft.md#L62)
- **Finding** A hidden source could evict a visible target.
- **Rationale** GA-02 in docs/security/security-implementation-plan.md lines 61–63 ties write 404 to eviction of the requested card. A replay for another card cannot return its data.
- **Decision** APPLIED
- **Approved edit** Authorize and lock the target first. If unavailable, return 404. If the actor's UUID belongs to another card, return opaque 409 regardless of source visibility. Never load its details or return its view. Apply the same rule after a lost race. Test both routes with a hidden source and a published target.

### D2 · 7 · Design · Major

- **Scope** [Submission and validation](docs/reviews/design_draft.md#L83)
- **Finding** The multipart contract omits the NUL failure path.
- **Rationale** Detailed Implementation already rejects NUL. Add the API outcome and regression to protect the database.
- **Decision** APPLIED
- **Approved edit** Reject NUL in all decoded text fields before image preparation. Test an embedded NUL in photo_alt returns 422 without preparing or storing a file.

### D3 · 7 · Design · Major

- **Scope** [Submission and validation](docs/reviews/design_draft.md#L44)
- **Finding** Buffered concurrent bodies escape the decoder limit.
- **Rationale** read_body allocates before images.prepare acquires capacity. This proposal affects both multipart paths and needs approval.
- **Decision** APPLIED
- **Approved edit** In card_form.py introduce a separate two-slot nonblocking admission guard per process shared by card and trial uploads. Acquire after authentication and rollback, before reading. Return 503 with Retry-After: 1 when full. Release in finally after the worker exits, including disconnect and cancellation. Keep the decoder limit. Test two stalled bodies, a rejected third, disconnect recovery and parser errors. Document that this bounds concurrent buffers, not duration or aggregate capacity across processes.

### P1 · 7 · Style · Major

- **Scope** [Schema and rollout](docs/reviews/design_draft.md#L56)
- **Finding** Partial rollback may let JSON bypass photo comparison.
- **Rationale** The old submit function compares only outcome, note and card. Verification step 5 already requires suspension.
- **Decision** APPLIED
- **Approved edit** Before reverting to a writer that ignores photo identity, suspend both JSON and multipart trial writes. Retain files and columns and resume only after verifying cross-route conflicts with a compatible writer.

### A1 · 8 · Zoom out · Major

- **Scope** [Detailed Implementation](docs/reviews/design_draft.md#L142)
- **Finding** Portable tests would depend on Linux publication.
- **Rationale** images.py uses fcntl and RENAME_NOREPLACE. test_card_creation.py demonstrates seeded access.
- **Decision** APPLIED
- **Approved edit** Use seeded rows and fixture WebP files for portable GET, paging, replay and negative tests. Run successful uploads, both cross-route orders, POST/detail/history parity, races and actual cleanup in Linux through test_photo_persistence.py and photo_cases.py.

### R1 · 9 · Readiness · Major

- **Scope** [Detailed Implementation](docs/reviews/design_draft.md#L133)
- **Finding** Step 2 introduces HTTP tests before their endpoint exists.
- **Rationale** The new response fields also require the mapper in step 3.
- **Decision** APPLIED
- **Approved edit** Keep input schema, parser and parser unit tests in step 2. Move TrialView, trial_view and the trial route tests to step 3 with the handlers. Run existing JSON tests after each step.

### K1 · 9 · Codebase · Major

- **Scope** [Detailed Implementation](docs/reviews/design_draft.md#L144)
- **Finding** Real successful writes cannot run on Windows.
- **Rationale** The Linux file publisher has no Windows fallback. A1 covers this without a second storage implementation.
- **Decision** APPLIED
- **Approved edit** Use the A1 test split. Seed existing rows for portable replay and use real Linux storage for first writes.

### K2 · 9 · Codebase · Major

- **Scope** [Detailed Implementation](docs/reviews/design_draft.md#L134)
- **Finding** The response schema can break intermediate commits.
- **Rationale** Nullable fields without defaults are still required in the current Pydantic model.
- **Decision** APPLIED
- **Approved edit** Apply R1 once. Move the entire output schema and mapper change together.

### K3 · 9 · Codebase · Major

- **Scope** [Detailed Implementation](docs/reviews/design_draft.md#L139)
- **Finding** The existing JSON OpenAPI operation is omitted.
- **Rationale** routers/trials.py currently declares only 422 explicitly. Both write operations need the documented headers and status codes.
- **Decision** APPLIED
- **Approved edit** In routers/trials.py and test_validation_responses.py also document and assert the existing JSON POST with elseform cookie, Origin, X-CSRF-Token, TrialInput, 200 TrialView and 401, 403, 404, 409, 422 and 503. Preserve the JSON body parser.

### T1 · 9 · Style · Major

- **Scope** [Verification plan](docs/reviews/design_draft.md#L154)
- **Finding** Standalone Alembic could run against an unintended database.
- **Rationale** The pytest fixture does not configure a subsequent shell process. backend/app/config.py defaults to the application database.
- **Decision** APPLIED
- **Approved edit** Before separate Alembic commands, explicitly configure POSTGRES_HOST, POSTGRES_PORT, POSTGRES_DB and credentials for a disposable local instance. Verify the host, port and current_database() against that instance. Stop on mismatch or missing isolation. Never log credentials.

### Z1 · 5 · Zoom out · Nit

- **Scope** [Detailed Implementation](docs/reviews/design_draft.md#L135)
- **Finding** The two OpenAPI definitions may drift.
- **Rationale** The card helper already documents common constraints.
- **Decision** APPLIED
- **Approved edit** Add backend/app/routers/cards.py to step 3. Parameterize upload_schema by input model and use it for both multipart routes. Assert the distinct required fields and unchanged JSON schema.

### Z2 · 5 · Zoom out · Nit

- **Scope** [Transaction and retries](docs/reviews/design_draft.md#L64)
- **Finding** Rollback ownership is unclear.
- **Rationale** services/cards.py rollback_photo already performs rollback and starts the cleanup transaction.
- **Decision** APPLIED
- **Approved edit** On confirmed pre-commit failure or a lost race call rollback_photo(db, created) once if a creation handle exists, otherwise call db.rollback() once. Do not start cleanup if rollback fails.

### C3 · 6 · Comprehension · Nit

- **Scope** [Reads and errors](docs/reviews/design_draft.md#L69)
- **Finding** Legacy photos need a response example.
- **Rationale** Existing keys cannot recover original metadata.
- **Decision** APPLIED
- **Approved edit** For published card 7 and trial 9 with a historical key, return photo=/api/cards/7/trials/9/photo, photo_alt=null and photo_equivalent=null. Seed that row at 0002 and test its view and 409 replay after upgrade.

### C4 · 6 · Comprehension · Nit

- **Scope** [Verification plan](docs/reviews/design_draft.md#L156)
- **Finding** The advisory is unnamed.
- **Rationale** The previous audit entry in docs/STATUS.md identifies the finding.
- **Decision** APPLIED
- **Approved edit** Recheck Pillow GHSA-rr9w-vmjp-9cg9 with uv audit --locked before merge and record the current result.

### S1 · 7 · Structure · Nit

- **Scope** [Overview and Goals](docs/reviews/design_draft.md#L15)
- **Finding** Markdown line anchors may fail in rendered documents.
- **Rationale** The permanent plan already uses a 4B heading. Use stable headings for the other Markdown references.
- **Decision** APPLIED
- **Approved edit** Use the existing 4B heading, client contract heading 2. Ekran ve API sözleşmesi and SPEC heading 1. Requirements for the three links.

### P2 · 7 · Style · Nit

- **Scope** [The Problem and Alternatives Considered](docs/reviews/design_draft.md#L94)
- **Finding** Two consequences are vague.
- **Rationale** The client expects Trial directly.
- **Decision** APPLIED
- **Approved edit** A summary envelope would break the client's direct Trial contract. A combined endpoint would need explicit preservation of JSON validation errors and the generated OpenAPI schema.

### P3 · 7 · Style · Nit

- **Scope** [Submission and validation](docs/reviews/design_draft.md#L48)
- **Finding** The declaration needs an explicit definition.
- **Rationale** Same text as C1 addresses the style concern.
- **Decision** APPLIED
- **Approved edit** Apply C1 once with both the true and false conditions.

### P4 · 7 · Style · Nit

- **Scope** [Transaction and retries and Reads and errors](docs/reviews/design_draft.md#L69)
- **Finding** Cleanup failure and ownership are ambiguous.
- **Rationale** The cleanup result and author equality are explicit in services/cards.py.
- **Decision** APPLIED
- **Approved edit** If discard_unbound returns false or raises, return 503. Set is_owner to true exactly when the trial author and card author have the same user ID.

### R2 · 9 · Readiness · Nit

- **Scope** [Detailed Implementation](docs/reviews/design_draft.md#L144)
- **Finding** Reauthentication after recreation is unspecified.
- **Rationale** The persistence harness consumes a single invitation.
- **Decision** APPLIED
- **Approved edit** Preserve the client cookie across API recreation, GET /api/cards, assert 200 and refresh X-CSRF-Token before retrying the POST as the same actor.

### T2 · 9 · Style · Nit

- **Scope** [Detailed Implementation](docs/reviews/design_draft.md#L144)
- **Finding** The two retry orders are implicit.
- **Rationale** The matrix defines cross-route behavior.
- **Decision** APPLIED
- **Approved edit** Test JSON followed by multipart and multipart followed by JSON with the same actor and request_id in each pair. Expect 409 on the second request.

### T3 · 9 · Style · Nit

- **Scope** [Verification plan](docs/reviews/design_draft.md#L155)
- **Finding** Missing Docker fails the test instead of skipping it.
- **Rationale** The persistence harness asserts Docker exists.
- **Decision** APPLIED
- **Approved edit** If the persistence test fails or does not run, storage verification remains open.

### T4 · 9 · Style · Nit

- **Scope** [Verification plan](docs/reviews/design_draft.md#L156)
- **Finding** The audit item lacks an identifier.
- **Rationale** Same advisory as C4.
- **Decision** APPLIED
- **Approved edit** Apply C4 once.
