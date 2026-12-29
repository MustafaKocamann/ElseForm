# 4B.3 · Deneme fotoğrafı

- **Author** Mustafa Kocaman
- **Status** High EGM · Goldfish review complete · 21 approved edits applied · Implementation authorized on 2026-12-22 and completed · Phases 4B.3–4D archived on 2026-12-28, the maintained text is in [PLAN](../PLAN.md)
- **Date** 2026-12-22

## Overview

Someone who tries a published card may want to show a result that is hard to describe in a short note. [Phase 4B.3](../PLAN.md#4b--fotoğraf-ve-kart-oluşturma) lets them attach one optional photo to that attempt. People who can read the card can see the result alongside the corresponding note, including when they load older attempts.

## The Problem

The [trial endpoint](../../backend/app/routers/trials.py) accepts a result, a note and a request ID. The [model](../../backend/app/models.py) already has a photo key, but the [response](../../backend/app/schemas.py) carries no photo information. The [retry check](../../backend/app/services/trials.py) compares only the card, result and note. A changed photo could therefore be mistaken for a retry of the original submission.

The [client specification](../client/client_architecture_spec.md#2-ekran-ve-api-sözleşmesi) also describes a summary alongside the saved trial. The [current client](../../frontend/lib/api.ts#L88) expects the trial directly. Wrapping the trial in a summary object would break the client's direct `Trial` contract.

## Goals

1. Keep the result and note mandatory. Accept existing photo-free JSON requests, preserve the direct trial response and keep older records readable.
2. Return consistent photo information on submission, in the first five trials and on later pages. For a photo that adds information beyond the text, require a description of up to 350 characters. Require none for a trial without a photo.
3. Check the card, trial and current access together on every photo read. A mismatched card or loss of access must prevent retrieval even with a previously valid URL. Keep storage keys and file digests private.
4. For the same user and request ID, an identical retry leaves one trial and at most one permanent photo. A filename change alone is harmless. Adding, removing or changing photo bytes, including embedded metadata, returns 409 on an otherwise valid retry. A new request ID allows a [separate attempt](../SPEC.md#1-requirements).
5. Reject invalid uploads without publishing a partial result. After an uncertain write, a retry must preserve any committed photo and avoid duplicating the trial.

## Non-Goals

Photo selection, removal before submission, draft recovery and browser presentation belong to 4B.4. This phase excludes editing saved trials, changing publication rules, adding a summary envelope, and sending photos to agents or analytics.

## Technical plan

### Submission and validation

Keep `POST /api/cards/{card_id}/trials` for JSON with the existing [TrialInput](../../backend/app/schemas.py) validation. Add `POST /api/cards/{card_id}/trials/with-photo` for multipart only. The author selected separate routes to preserve JSON parsing. Both routes share one request ID namespace and one comparison function. The server takes the user ID from the session. No client may set the key, digest or author.

```text
JSON       -> TrialInput ------------------------------------+
multipart  -> bounded parser -> fields + images.prepare -----+-> recheck access
                                                                -> lock published card
                                                                -> compare replay or insert
                                                                -> commit -> TrialView
detail and history -> trial_view -> protected URL -> check card and trial -> WebP
```

In [routers/trials.py](../../backend/app/routers/trials.py), use [Actor](../../backend/app/auth.py) before consuming uploads. Preserve session, Origin and CSRF checks. Release the authentication transaction before waiting for the body. Both card and trial multipart handlers must acquire a slot before reading the first body chunk. Use a shared, nonblocking two-slot guard per process in `card_form.py`. Reject a third upload immediately with 503 and `Retry-After: 1`. JSON trials bypass this guard. Keep the existing decoder limit independent.

Read with a running limit of 5,100,000 bytes even without Content-Length. Run parsing, image preparation and synchronous database work in a worker thread. Reauthenticate after preparation and require the same actor before any write. Do not hold the card lock during upload or decoding. Release the slot in `finally` on success, error, disconnect or cancellation. If a worker has started, wait for it to exit before release. This bounds concurrent buffered uploads per process. Two slow clients can still occupy both slots. The guard sets no deadline or cluster-wide limit.

Reuse the bounded reader and multipart parser in [card_form.py](../../backend/app/routers/card_form.py). Give the parser an explicit field allowlist per caller. Keep card field validation intact. A photo submission carries the three trial fields, exactly one `photo`, a literal `photo_equivalent` of `true` or `false`, and optional `photo_alt`. Reject duplicate or unknown parts, empty filenames, malformed boundaries and invalid UTF-8 text. Reject NUL in any decoded text field with 422 before image preparation. Validate outcome, UUID and trimmed note (1–500 characters) through TrialInput. Trim the description, map blank to null and enforce 350 characters. The trial author declares `photo_equivalent=true` when the note conveys all meaningful information in the photo. Retain any valid description supplied with true. With `false`, require a nonblank `photo_alt`. The server checks these fields without interpreting pixels. Persist the declaration independently. A photo-free JSON request carries neither field.

Use [images.prepare](../../backend/app/services/images.py) once. Accept a single JPEG, PNG or WebP frame up to 5,000,000 bytes, 25 million pixels and 10,000 pixels per side. Retain the original byte digest and the processed WebP (longest edge at most 1,600 pixels). Discard original bytes, filenames and embedded metadata after processing. Reuse the shared capacity limit.

### Schema and rollout

Extend [Trial](../../backend/app/models.py) and add `backend/migrations/versions/0003_trial_photo.py` after [0002](../../backend/migrations/versions/0002_card_photo.py). Reuse nullable `photo_key` and existing uniqueness on `(user_id, request_id)`. Add nullable `photo_alt varchar(350)`, `photo_equivalent boolean` and `photo_sha256 bytea` with a check for exactly 32 bytes when present. Keep these values on the trial so deletion removes the digest with the row.

Migrate before enabling writes. Leave historical rows untouched. A processed image cannot reconstruct the original digest. For new photo-free rows all four values are null. Before reverting to a writer that ignores photo identity, suspend both JSON and multipart trial writes. Retain files and columns. Resume only with a compatible writer after verifying cross-route conflicts and referenced photos.

### Transaction and retries

In [services/trials.py](../../backend/app/services/trials.py), route both inputs through one operation under READ COMMITTED.

1. Call `published(db, card_id, lock=True)` before looking up the actor and request ID. A hidden or missing target yields 404, including for the owner. The PostgreSQL `FOR SHARE` lock permits concurrent submissions while blocking publication changes. If the actor's request ID belongs to another card, return an opaque 409 regardless of that card's visibility. Never load the source card details or return its view. This prevents GA-02 from evicting an accessible target. For the same card compare outcome, trimmed note, photo presence, declaration, normalized description and original digest. A photo without a verifiable digest cannot match. Return 409 for differences and the existing view with 200 for an exact match. Neither case writes a file.
2. For a new photo use `closing(images.store(db, prepared))` and bind `created.key_for(db)` in the same transaction. Skip storage entirely for JSON. Use the existing insert with `ON CONFLICT (user_id, request_id) DO NOTHING RETURNING`. Construct the view before commit and only return 200 after commit succeeds.
3. On a lost insert race or a definite pre-commit failure, call [rollback_photo](../../backend/app/services/cards.py) exactly once if a creation handle exists. It rolls back and only after success calls `discard_unbound` in a fresh transaction. Keep the handle open through cleanup. If `discard_unbound` returns false or raises, return 503. Without a handle call `db.rollback()` once. After successful cleanup of a lost race, reauthenticate the same actor, recheck target publication and compare the winner as in step 1, including the opaque cross-card 409. A missing winner means 503.
4. If commit or rollback is uncertain, return 503 without deleting anything. Always close the handle. Leave uncertain files to 4B.1 maintenance, which checks both card and trial references. A retry after a lost response uses the same UUID. A deliberate new attempt uses a fresh UUID.

### Reads and errors

Extend `TrialView` and [trial_view](../../backend/app/services/cards.py) with nullable `photo`, `photo_alt` and `photo_equivalent`. Use the same mapping for POST, detail and paginated history. Preserve ordering and cursors. Set `is_owner` to true exactly when the trial author and card author have the same user ID. Return nulls without a key. For a legacy key on trial 9 of published card 7, return `photo=/api/cards/7/trials/9/photo`, `photo_alt=null` and `photo_equivalent=null`. Build the URL from row IDs only. Keep the digest and key out of responses, errors and logs.

For `GET /api/cards/{card_id}/trials/{trial_id}/photo`, require Actor and select the key by joining the trial to the published card with both path IDs and a non-null key. Never inherit the pending-card author exception. Return 401 without a session and the same 404 for absent, mismatched, unpublished or missing photos. Copy the authorized key to a local variable and end the read transaction with `db.rollback()` before opening the file. Do not access ORM objects afterwards. Pass only the copied key to `images.open_photo`. Reuse [PhotoResponse](../../backend/app/routers/cards.py) for image/webp, ensure private no-store caching and close on disconnect. Return 503 for storage errors before headers. Abort a failed stream after headers.

Extend [GA-01 validation mapping](../../backend/app/main.py) for the photo fields. Report safe field codes only. Document JSON, multipart, protected WebP, cookie and write headers in OpenAPI. Preserve 401 for invalid sessions or incorrect CSRF, 403 for invalid Origin or missing CSRF, 404 for lost access and 409 for valid conflicting retries. Return 413 for byte overflow, 422 for invalid fields or images, and 503 for unavailable storage or transaction failures. Capacity exhaustion adds `Retry-After: 1`.

### Integration and verification

Register the new handler separately in `VALIDATION_FIELDS`. Reject JSON or missing files on the upload route and multipart on the JSON route with 422. Document both endpoints and the direct response in the [client contract](../client/client_architecture_spec.md). Update the [data lifecycle](../data/architecture_spec.md), [security plan](../security/security-implementation-plan.md), [test guide](../TESTING.md) and [storage instructions](../../README.md) alongside implementation. Keep the existing frontend JSON call unchanged.

| Coverage to add | Required evidence |
| --- | --- |
| [Migration](../../backend/tests/test_migrations.py) | Upgrade from 0002 with existing rows. Confirm nulls, 32-byte constraint, removal with the trial and no Alembic model drift. |
| [Trial API](../../backend/tests/test_trials.py) | Exercise both routes with missing session, Origin and CSRF, expired session during upload, unpublished card, two accounts and a forged author. On both routes verify hidden target → 404 and hidden source with a different published target → 409 without source data. Check safe errors and OpenAPI. |
| Multipart | Check NUL in photo_alt returns 422 before preparation or storage. Stall one upload on each route and verify immediate rejection of a third before body consumption. Verify capacity returns after disconnect, cancellation and parser errors. Test a second file, duplicate fields, malformed and animated files, exact byte limits and one byte over, chunked overflow, pixel limits, true without description, false with blanks and lengths 350/351. Retest the card parser. |
| Replay and races | Check JSON then photo and photo then JSON with one UUID. Expect 409 and no new file. Race two database connections across routes and with identical photos. Check one row and only the winner's file. Vary filename, EXIF, description, declaration, card and actor independently. |
| [Detail and history](../../backend/tests/test_cards.py) | Compare POST with both sides of the five-item page boundary. Check the protected URL as another authorized reader, with swapped IDs and after unpublishing, including for the owner. Check no-store and absence of private fields. |
| [Storage](../../backend/tests/photo_cases.py) | Exercise Linux persistence, busy capacity, failed store, definite rollback, uncertain commit, failed cleanup and response loss. Verify retry and maintenance against actual file and row counts. |

## Alternatives Considered

### Accept JSON and multipart at the existing trial URL

A single URL would let clients submit either representation to the same endpoint. The handler would inspect Content-Type before choosing a parser. Both formats could share one route-level access policy.

**Rejected by author:** The [existing handler](../../backend/app/routers/trials.py) lets FastAPI parse and validate a JSON body as `TrialInput`. Supporting streamed multipart at that URL would require dispatching by media type before that validation. A combined handler would have to preserve the current JSON validation errors and generated OpenAPI schema explicitly. The separate `/with-photo` route keeps the current parser and isolates upload limits and file errors.

#### Cost of separate routes

The client must select a route based on photo presence. A change to one handler could leave the other with different access or retry rules. Both must use the same authentication dependency, publication check and [submission service](../../backend/app/services/trials.py). Only the upload path needs a second session check after image preparation.

For example, if the photo response is lost, retrying the same UUID through JSON must return 409 and preserve the original trial and photo. Repeating the original upload must return that trial with 200. Run this check in both directions alongside the [shared access tests](#integration-and-verification). A client that deliberately starts another attempt must use a new UUID.

### Upload the photo first and attach it in a second request

A separate upload would let someone correct an invalid note without sending the photo again. This becomes useful when uploads are large or users need to resume interrupted drafts.

**Rejected by author:** A user could abandon the form or lose card access between requests. The server would need to bind each temporary upload to its owner and card, recheck access at attachment, prevent reuse and expire abandoned uploads. For one file up to 5 MB, 4B.3 accepts the cost of resending it. A single submission keeps the file handle on the server throughout the [write and cleanup sequence](#transaction-and-retries). An uncertain commit still requires reconciliation.

### Store photos in a separate `trial_photos` table

A child table would support multiple ordered photos or a separate retention policy. Each photo could have its own description and digest.

**Rejected by author:** Each trial has at most one photo and its metadata shares the trial's lifetime. [Trial already has a nullable photo key](../../backend/app/models.py#L88). Moving that key would require updating [storage cleanup](../../backend/app/services/images.py#L276) to find references in the new table before enabling writes. Missing that step could expose live files to deletion. Keeping the key and metadata together also lets detail and history read them without an extra join. Revisit this choice if trials gain multiple photos or independent deletion rules.

### Compare retries using the processed WebP digest

A digest of the stored WebP could verify the stored file against its recorded bytes. It would also treat two uploads that produce identical output as equivalent.

**Rejected by author:** Two files that differ only in embedded EXIF metadata can produce identical WebP bytes. With the same request ID, that retry must return 409. [Image preparation](../../backend/app/services/images.py#L102) already computes SHA-256 over the original bytes before encoding. Keep that digest on the trial and discard the original file. Renaming an otherwise identical upload still returns 200. The original digest cannot verify the stored WebP or be recovered from it for older photos.

## Detailed Implementation

Start only after explicit implementation approval. Work in the order below. Write the tests for each step before changing the behavior. Commit the migration separately. Release the write and read paths together so every returned photo URL works.

| Step | File and action | Change and reason |
| --- | --- | --- |
| 1 | Modify [test_migrations.py](../../backend/tests/test_migrations.py) | Seed a user, a published card and one trial without a photo and one with a legacy key at 0002. Upgrade to head. Check the original values and null additions on both rows, accept a 32-byte digest, reject 31 and 33 bytes in isolated transactions and verify deletion removes the digest. Preserve the existing card upgrade test. |
| 1 | Modify [models.py](../../backend/app/models.py) | Add the three nullable fields and named check `ck_trial_digest` to Trial as specified in [Schema and rollout](#schema-and-rollout). Keep the existing key and unique constraint so historical rows and retries retain their identity. |
| 1 | Create `backend/migrations/versions/0003_trial_photo.py` | Set revision 0003 and parent 0002. Mirror the model on trials only. Follow 0002's refusal of destructive downgrade to protect stored references. Run the migration tests and check Alembic for drift. |
| 2 | Modify [test_trials.py](../../backend/tests/test_trials.py) | Unit-test the trial parser with generated inputs for the [multipart limits](#integration-and-verification), declaration, NUL rejection and invalid images. Prove invalid text never reaches image preparation. Run existing JSON tests after every step. |
| 2 | Modify [schemas.py](../../backend/app/schemas.py) | Keep TrialInput strict. Derive TrialPhotoInput from it with required declaration and optional bounded description. Use the existing FieldIssue names to keep validation responses stable. |
| 2 | Modify [card_form.py](../../backend/app/routers/card_form.py) | Define the shared two-slot admission guard separately from the decoder. Parameterize the parser with the allowed field names. Keep the card entry point and its transformations. Add `prepare_trial_form` returning validated trial fields and Prepared. Check the literal declaration before boolean conversion. Share image error mapping and reject NUL in text. Never pass card-only fields through the trial parser. |
| 2 | Modify [test_card_creation.py](../../backend/tests/test_card_creation.py) | Send trial-only fields to the card endpoint and verify 422 without a write. The shared parser must keep the two field sets separate. |
| 3 | Modify [test_trials.py](../../backend/tests/test_trials.py) | Cover the two request formats, missing or expired session, write headers, invalid fields, two accounts and source or target publication loss. Assert no storage call on JSON, invalid submissions or exact replay. Seed portable replay and conflict cases with existing rows. Verify a legacy key without digest yields 409. Check both handlers against a hidden source and accessible target. Use the Linux harness for new persistent writes. |
| 3 | Modify [schemas.py](../../backend/app/schemas.py) | Add nullable photo, photo_alt and photo_equivalent to TrialView together with the mapper and route tests so intermediate commits remain valid. |
| 3 | Modify [routers/cards.py](../../backend/app/routers/cards.py) | Use the shared guard around card body reading and processing. Parameterize upload_schema by input model. Reuse it for both multipart routes with distinct required fields. |
| 3 | Modify [test_card_creation.py](../../backend/tests/test_card_creation.py) | Exercise saturation across both handlers, disconnect, cancellation while a worker is active and parser failure. Verify the guard releases exactly once and JSON submissions remain available. |
| 3 | Modify [services/trials.py](../../backend/app/services/trials.py) | Extend submit with optional prepared photo and a session recheck callback for race recovery. Explicitly select insert values. Implement the [transaction sequence](#transaction-and-retries) with one comparison function for both routes. Let rollback_photo own rollback when a creation handle exists. Never call it following an attempted commit. |
| 3 | Modify [services/cards.py](../../backend/app/services/cards.py) | Populate the public photo fields in trial_view so POST, detail and history agree. Preserve page size, ordering and author calculation. |
| 3 | Modify [routers/trials.py](../../backend/app/routers/trials.py) | Retain the typed JSON handler. Add the multipart handler with the shared admission guard, bounded input and post-decode session check. Supply both handlers with the same actor recheck for a lost race. Add the protected GET using the joined lookup and existing PhotoResponse. Document both new operations in OpenAPI. Extend the existing JSON POST with the elseform cookie, Origin, X-CSRF-Token, TrialInput, 200 TrialView and 401, 403, 404, 409, 422 and 503 responses. |
| 3 | Modify [main.py](../../backend/app/main.py) | Map the multipart handler to trial fields, photo and card_id in VALIDATION_FIELDS. Allow only card_id as a named path error on the photo GET, using the generic request error for a malformed trial ID. Retain the private response middleware. |
| 3 | Modify [test_validation_responses.py](../../backend/tests/test_validation_responses.py) | Assert the JSON headers, cookie, body, direct result and every status listed above. Compare required fields across both multipart schemas. Assert status, media types, required properties, conditional description requirement and Retry-After in OpenAPI. Check that malformed bodies and path errors never echo submitted text, filenames, bytes or credentials. |
| 3 | Modify [test_cards.py](../../backend/tests/test_cards.py) | Seed at least six rows with and without photos using fixture WebP files as in test_card_creation.py. Verify the legacy URL and null metadata, both pages, access by another member, wrong card, absent photo, lost publication, missing file and storage failure. Check private caching and WebP type on success. |
| 4 | Modify [photo_cases.py](../../backend/tests/photo_cases.py) | Use two Linux database connections and a bounded barrier before insert under shared card locks. Separately race different published cards with one actor and UUID. Verify a publication change waits for the shared lock in a separate test without that barrier. Exercise identical uploads, competing payloads and mixed routes. Inject pre-commit failure, uncertain commit and cleanup failure separately. Check database references and directory contents before and after maintenance. |
| 4 | Modify [test_photo_persistence.py](../../backend/tests/test_photo_persistence.py) | Run the Linux cases through the existing isolated Compose harness. Use real uploads on a published fixture and compare POST, detail and paginated history across the five-item boundary. Test JSON followed by multipart and multipart followed by JSON, keeping the actor and request_id fixed within each pair. Expect 409 on the second request with no extra row or file. Preserve the client cookie across API recreation, GET `/api/cards`, assert 200, refresh X-CSRF-Token from the response and read the same photo URL. Repeat the request and verify the same ID and file. |
| 5 | Modify [client contract](../client/client_architecture_spec.md) and [data lifecycle](../data/architecture_spec.md) | Correct the client response description and document both routes, retry identity and nullable fields. Record ownership, digest lifetime, cleanup and legacy reads in the data specification. |
| 5 | Modify [SECURITY.md](../../SECURITY.md) and [security plan](../security/security-implementation-plan.md) | Document publication checks and cross-account isolation in the threat table. Record the GA-01 allowlist and negative tests in the security plan. |
| 5 | Modify [TESTING.md](../TESTING.md) and [README.md](../../README.md) | Map the acceptance matrix to the test modules. Explain migration order, private storage, recovery after an uncertain write and when to disable trial writes during rollback. |
| 5 | Modify [PLAN.md](../PLAN.md) and [STATUS.md](../STATUS.md) | Link the approved decision from 4B.3 and mark the boundary with 4B.4. Record actual verification results, remaining blockers and the next step. |

No file deletions, new dependencies or configuration changes are planned. The existing [JSON client](../../frontend/lib/api.ts) continues to submit photo-free trials. Form controls and rendering stay in 4B.4.

### Verification plan

1. In `backend`, run `uv run pytest tests/test_migrations.py` against a disposable database. The pytest fixture does not configure subsequent commands. Before standalone Alembic commands explicitly set `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB` and `POSTGRES_PASSWORD` for a disposable local instance. Verify host, port and `current_database()` against the intended instance. Stop if isolation is missing or the target differs. Never log credentials. Only then run `uv run alembic upgrade head` and `uv run alembic check`. Confirm one head at 0003 and no schema differences.
2. Run `uv run pytest tests/test_trials.py tests/test_card_creation.py tests/test_cards.py tests/test_validation_responses.py`, then `uv run pytest tests/test_photo_persistence.py` with Docker available. Require the [acceptance matrix](#integration-and-verification) to pass, including the Linux cases inside the persistence test. If the persistence test fails or does not run, storage verification remains open.
3. Follow [CI](../../.github/workflows/ci.yml) from the configured directories. From the root run `python -m unittest discover -s .github`. In `backend` run `uv lock --check`, `uv sync --frozen`, `uv run ruff check . ../.github`, `uv run ruff format --check . ../.github`, `uv run ty check`, `uv run pytest` and `uv audit --locked`. Recheck Pillow `GHSA-rr9w-vmjp-9cg9` with `uv audit --locked` before merge. Record any unresolved result without suppressing it.
4. In `frontend` run `npm ci`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test`, `npm run build` and `npm audit`. Run `npm run test:e2e` with Chromium against the isolated migrated stack. Confirm the existing JSON submission still works. Complete the configured image and secret scans before merge.
5. If migration or access checks fail, keep uploads disabled. If rollback would restore a writer that ignores photo identity, suspend both JSON and multipart trial writes until a compatible writer is available. Retain the database columns and private files. Verify referenced photos before resuming writes.

---

# 4B.4 · Forms and My Cards

- **Author** Mustafa Kocaman
- **Date** 2026-12-22
- **Status** The author approved the [Resolve edits](4b4/goldfish_review_report.md) and the final technical plan on 2026-12-23. [Phase 4C](../PLAN.md#4c--i̇nsan-incelemesi-yayın-ve-arşiv) retains human review, rejection, resubmission, publication and archiving. See [verification status](../STATUS.md) and [screen reader checks](../TESTING.md#formlar-ve-kartlarım--4b4).

## Overview

An author opens **Paylaş**, explains an idea, adds one photo and submits the card for review. **Kartlarım** shows the author where the submission stands. A reader who tries a published idea can share a result and a note, with or without a photo. These journeys use the existing [card and trial APIs](../client/client_architecture_spec.md).

## The Problem

The browser can submit a text trial today. It cannot submit a card, show the author's pending cards or attach a photo to a trial. If the new form clears text after a failed upload, the author could lose several paragraphs. A lost confirmation leaves them unsure whether a second attempt will create a duplicate. On a shared device, restoring the wrong draft or displaying a late response can expose another person's work.

## Goals

Use only the K4 submission, confirmation and pending visibility cases and the K5 session isolation cases in [K4 and K5](../design/PRODUCT_DESIGN_SPEC.md) to verify these outcomes.

1. A missing or invalid card photo keeps the author on the form with their text intact and focus on the first error. With a valid photo, submission leads to a pending confirmation and a link to **Kartlarım**. The author can find the card there while it remains absent from **Keşfet**.
2. A reader can select, preview, replace or remove a trial photo before sharing. Removing it hides its description controls and leaves the result and note ready to send. The submitted trial appears once at the top of the card's results, including after a retry of the same submission following a lost response.
3. For either form, require a description when the photo adds information missing from the text. Reject blank descriptions in that case. Accept 350 characters and reject 351. Verify with a screen reader that unique information is available and a redundant image does not repeat the title.
4. Restore one card draft after navigation or reload in the same verified account, tab and session. Keep text, category and duration. Preserve successfully stored text on ordinary departure. Ask for the photo again after every full page load, including a return in the same tab. If browser storage fails, keep the draft in memory and warn that reloading can erase it.
5. Clear the draft on success, explicit discard, account change or session end. If storage blocks cleanup, warn about stale text and enforce login isolation before restoration. Switch accounts while an upload or list request is pending and verify that the next account sees none of the previous account's text, files, previews, private cards or delayed responses.

## Non-Goals

- [Phase 4C](../PLAN.md#4c--i̇nsan-incelemesi-yayın-ve-arşiv) covers moderation, resubmission after rejection and archiving.
- This phase adds no server-side drafts, persistent trial notes in unfinished forms, saved photo recovery, publication changes or new API routes.
- Drafts and photos stay out of agent memory and analytics.

## 4B.4 Technical Plan

### Pages and data flow

Keep full-page navigation. Enable **Paylaş** and **Kartlarım** in the signed-in [AppShell](../../frontend/components/layout/AppShell.tsx) pages, including direct card detail. Keep the guest and review links under their current rules. Follow [C4](../design/PRODUCT_DESIGN_SPEC.md) for field order, labels and focus.

```text
Browser request with session cookie
  -> Next.js /cards/new or /mine
  -> authenticated GET /api/me/cards (no-store)
  -> 401 sends the visitor to /invite
  -> verified session
       /cards/new -> CardForm + PhotoInput -> POST /api/cards -> confirmation
       /mine      -> MyCards -> next page by cursor

Published card -> TrialForm -> no file -> POST /api/cards/{id}/trials
                            -> file    -> POST /api/cards/{id}/trials/with-photo
              <- TrialList <- returned TrialView, once per ID
```

Use [initialQuery](../../frontend/lib/session.ts) for the authenticated read. On the form route discard the list server-side and pass only session context to [Providers](../../frontend/app/providers.tsx). This costs one private server read on entry because the API has no session-only GET. Save no draft on the server. On /mine hydrate the first page once. Follow SavedList for loading and retries. Give author rows their own rendering and `['mine']` key. Skip `visiblePage`, which filters public previews. Use the server's order, 12 per page, with an explicit load-more button. Preserve loaded rows on a page error, offer retry and distinguish an empty result from a failed first read.

In [types.ts](../../frontend/lib/types.ts) model AuthorCard separately from Preview. Pending cards have no publication time. Render their content and status inside MyCards without a public detail link or bookmark control. Link published rows to their detail. Read nullable photo fields from [the existing schemas](../../backend/app/schemas.py) on both card and trial responses. No new route on the API, database change or library is required.

### Draft lifetime and account changes

In lib/card-draft.ts keep one versioned record in sessionStorage. Bind it to the verified login using a server-derived, purpose-specific opaque tag based on the per-login CSRF value. Never persist the token or cookie. The tag only separates drafts. The server checks every private request. Store the category, title, difference, materials, steps and minutes as editable values. Keep the file, object URL, photo declaration and description in the current form only. On return ask the author to select the photo and answer the equivalence question again. Require a description only when the photo adds information.

Read only after authentication and before the first save. Validate the record shape and session tag. Discard corrupt or mismatched records without rendering them. Save on edits, including incomplete input. Check ownership before removal so a stale form cannot erase a newer session's draft. Attempt to clear the record on success, confirmed discard, verified session expiry or account replacement. If removal fails, including after a failed write, warn that older text may return in this login, including after success or discard. Offer discard again once storage works. Remind the author to check Kartlarım before submitting restored text. Never submit automatically. Clear obsolete records on invitation acceptance. Visiting /invite or failing to accept an invitation does not prove expiry. Never restore from an unverified page. Use opener-free links for new tabs. Browser-created duplicates can inherit an initial storage snapshot. They do not share subsequent edits.

**Author decision, 2026-12-22.** Keep full page loads when storage fails. Catch access, read, write and removal errors. Attempt to remove stale snapshots and keep current input in the form. Warn persistently about unsaved changes. For ordinary same-tab links with data at risk, reuse one Dialog. Offer “Yazmaya devam et” first. Cancel restores focus and values. When only the photo is at risk, “Fotoğrafı bırak ve çık” releases the file and keeps saved text. Reserve “Taslağı bırak ve çık” for unsaved text loss or explicit discard. Warn if cleanup fails as described above. Confirm follows the chosen link once. Use beforeunload for browser exits while changes are at risk. Browsers may suppress it. Disable the guard before confirmed departure, success or forced expiry.

Extend the current session abort signal and account-change broadcast to draft writes, file previews, requests and callbacks. On expiry hide private content, disable writes, abort requests, revoke object URLs and clear private queries before redirect. Check session and form identity after asynchronous work, including error decoding and before applying effects. Hide private content and stop callbacks before a page enters the back/forward cache. On restoration reload through the authenticated page read. Keep matching storage until verification. Only confirmed expiry or account replacement triggers session cleanup. If verification is inconclusive, show only retry without rendering cached content. A network failure alone must not erase input.

### Forms and accessible photos

CardForm uses the existing React Hook Form and Zod conventions. Match [the card contract](../client/client_architecture_spec.md) after trimming, counting Unicode code points. Require a category, title (1–80), difference (1–240), steps (1–800) and one photo. Allow materials up to 300 and integer minutes from 1 to 2147483647. Omit blank optional values. Keep [TrialForm](../../frontend/components/trials/TrialForm.tsx) outcome labels, note length (1–500), exit guard and access-loss handling. Reject embedded NUL characters. Show errors on submission, associate them with their controls and focus the first invalid field.

Share PhotoInput across both forms. Offer a single JPEG, PNG or WebP. Reject multiple files and sizes above 5,000,000 bytes. MIME is a picker hint. The API validates actual format, single frame, 25 MP and 10,000 pixels per side. Show the full preview, allow replacement and removal, and release each object URL when replaced, removed or unmounted. Reset the picker so the same file can be selected again. Clear obsolete photo fields on replacement or removal. An invalid trial file requires correction or explicit removal before text-only submission.

Ask whether the surrounding text conveys all meaningful details. Require an explicit answer for a selected photo. If it does not, require a trimmed description of 1–350 characters. Otherwise allow an optional description up to 350. Without a file, hide and omit both fields. Extend Photo in [CardPreview](../../frontend/components/cards/CardPreview.tsx), CardDetail, MyCards and TrialList. Use the supplied description for unique information and empty alt for equivalent content. For older rows without a declaration, use an available description or empty alt. Keep meaningful text available if loading fails. Use the authenticated same-origin URL directly and preserve one focus stop for the card link.

### Submission, recovery and verification

Extend [api.ts](../../frontend/lib/api.ts) to send FormData with the browser's multipart boundary, existing CSRF header and session signal. Preserve JSON for trials without a photo. Send one request_id per logical submission. Freeze the normalized fields, route, card ID and original File during the attempt. Disable duplicate submits. On an uncertain outcome retain that snapshot and retry with the same UUID. For retries and 409 conflicts compare normalized fields including the photo declaration and description, route, target and original File identity. Whitespace edits that leave normalized values unchanged preserve the UUID and any conflict. Changed submissions get a new UUID. Every restored draft includes a reminder to check Kartlarım if the previous submission lost its confirmation. The original file cannot be recovered from storage.

On 201 or replayed 200 show the returned card status and a link to Kartlarım. For trials merge the returned row by ID, announce success and restore focus to the trigger. Map 413 to the photo and 422 to known fields only. Keep edits for 403, 409, 503 and transport errors. Explain conflicts without silently changing the UUID. Respect Retry-After when present. On 401 expire the session. On trial access loss remove the source and other people's content, release the file and retain only the current user's selectable note under the existing exit guard.

Verify field boundaries, multipart contents, JSON compatibility, retry identity, stale responses and storage exceptions in Vitest. In Chromium cover both routes, pending visibility, pagination, invalid files, lost responses, reload, cancelled and confirmed navigation without storage, back navigation and account switches during requests. Check keyboard focus, announcements and image descriptions with a screen reader. Record manual results separately from automated tests.

## 4B.4 Alternatives Considered

### Save unfinished cards on the server

Server drafts could survive a closed tab or a switch to another device. They would also send private text to the server before the author submits it.

Rejected by author: The [client contract](../client/client_architecture_spec.md) limits recovery to one verified login and tab. Server drafts would require new access checks, retention rules and an API. With tab storage, closing the tab can lose the text. Reloading always requires selecting the photo again.

### Rely on form memory alone

Keeping all fields in memory avoids storage errors and stale records. A normal page load would erase even a valid text draft.

Rejected by author: The approved recovery goal requires text to survive reload when storage works. When storage fails, the author can cancel an in-page departure and keep editing. A browser-controlled exit can still lose changes if the browser suppresses the warning.

### Send every trial as multipart

One request format would simplify the form's submit handler. It would also require the photo endpoint to accept missing files or the JSON endpoint to parse uploads.

Rejected by author: The [trial API](../PLAN.md#4b3--deneme-fotoğrafı--teknik-plan) already supports both cases. Keep the existing JSON path for text and use multipart only with a file. Test both paths and preserve the selected route on retry.

## 4B.4 Detailed Implementation

Frontend implementation and test paths start at `frontend/`. Documentation and CI paths start at the repository root. Create only files marked **new**. Keep each step with its tests in a separate local commit after independent review. Update `docs/STATUS.md` at each step with results and blockers. Keep the new navigation links disabled until both destinations work.

1. **Match the existing API.** Extend `lib/types.ts` with card input, author rows and nullable photo metadata from [schemas.py](../../backend/app/schemas.py). In `lib/api.ts` add the author cursor read and card submission. Let the existing trial method select JSON or FormData. Append only the fields allowed by each endpoint. Preserve CSRF, cancellation and no-store. Check cancellation after decoding success or errors. Expose Retry-After and filter individual validation issues against known fields. In `lib/queries.ts` carry photo metadata through detail refresh and bookmark updates. Hydrate `['mine']` with `pages: [firstPage]` and `pageParams: [null]`. Exclude author rows from the feed `['cards', filter]` and saved `['saved']` caches. Update `tests/fixtures/demo.ts` to match the service and nullable fields. Set `photo`, `photo_alt` and `photo_equivalent` to null in text-only trial mocks in `tests/trial-form.test.tsx` and `tests/card-access.test.tsx` in this step. Extend `tests/api.test.ts` for exact URLs, bodies, headers, aborts, mixed validation issues and error statuses. Extend `tests/bookmarks.test.tsx` to catch lost descriptions after refresh.

2. **Limit drafts to one login.** In `lib/session.ts` derive a separate opaque draft tag on the server after a successful authenticated read. Use lowercase hexadecimal SHA-256 of the UTF-8 encoding of `elseform.card-draft.v1:` concatenated with the login CSRF value. In `lib/query-client.ts` separate session fields from optional initial query data so the form can omit the list entirely. In `app/providers.tsx` pass the tag and existing cancellation signal to the form. Block writes before clearing private state on expiry or account replacement. Hide private content on persisted `pagehide` and reload on persisted `pageshow`. Test valid Back, offline retry with untouched storage and confirmed 401 cleanup and redirect separately. In `components/auth/InviteGate.tsx` clear the old draft after successful acceptance and before broadcasting. A server redirect can bypass Providers. If a draft exists on invite entry, recheck /api/me/cards with no-store. Ignore the body. Delete only the unchanged snapshot on a confirmed 401. Cancel the check on acceptance or unmount. Test a server redirect, a direct visit with a valid login and an inconclusive network failure separately. In **new** `lib/card-draft.ts` use sessionStorage key `elseform.card-draft.v1` with numeric `version` 1, string `tag` and string fields `category`, `title`, `difference`, `materials`, `steps` and `minutes`. Reject malformed or mismatched records before rendering. Test same-login reload and a new login to the same account. Read before writing, check ownership before deleting and report storage failures to the caller. Never serialize files, photo fields or credentials. Add **new** `tests/card-draft.test.ts` for malformed data, stale owners and throwing storage methods. Extend `tests/session.test.tsx` and `e2e/session.spec.ts` for expiry, failed acceptance, account replacement, late completion and browser history.

3. **Share the photo control and finish trials.** Add **new** `components/ui/PhotoInput.tsx` using the existing Field, RadioGroup and TextArea. Own the picker and preview URL there. Keep the selected file and declaration in the parent form. Expose the picker for error focus. Share the validation rules in **new** `lib/photo-schema.ts` and use them from `lib/trial-schema.ts`. In `components/trials/TrialForm.tsx` include photo edits in the exit guard and retain the immutable request snapshot through edits until comparison on resubmission. Use the same comparison for 409 and uncertain delivery. Release the snapshot on success, replacement, discard, access loss or expiry. Ignore callbacks after unmount or loss of access. Preserve the existing note recovery flow in `components/cards/CardDetail.tsx`. In `components/trials/TrialList.tsx` merge results by ID and render photos. Extend Photo in `components/cards/CardPreview.tsx` and its detail caller for descriptions, legacy rows and failed loads. Reset failure state when the URL changes.

   Add **new** `tests/photo-input.test.tsx` for count, byte and description limits, same-file selection and URL cleanup. Extend `tests/trial-form.test.tsx` for removal, invalid files, duplicate clicks, a photo-only change after 409 and whitespace-only edits after a lost confirmation. Extend `tests/card-access.test.tsx` for revoked access during upload and `e2e/trials.spec.ts` for both transports, lost confirmation, one visible result and focus return.

4. **Open both private pages.** Add **new** `app/mine/page.tsx` and **new** `app/cards/new/page.tsx` using the same private read. Pass the first page only to Kartlarım. Update `DESIGN.md` in this step to document text recovery and photo reselection after full page navigation. On failure show a retry link without mounting a form or an empty list. In **new** `components/cards/MyCards.tsx` use the private key, server order and cursor. Keep loaded rows on retry. Show pending content without public controls. Link published cards. In **new** `lib/card-schema.ts` validate trimmed fields and optional minutes before conversion. In **new** `components/cards/CardForm.tsx` restore before saving edits, compose PhotoInput, reuse Dialog for departure and handle browser exits. Preserve the request snapshot across uncertain outcomes, focus field errors and announce confirmation. Disable the guard and attempt draft cleanup on success. Show the cleanup warning if removal fails. Enable both paths in the existing AppShell availability lists in `app/page.tsx`, `app/saved/page.tsx` and `app/cards/[id]/page.tsx` and on both new pages. In the detail shell require a verified session before enabling the new links. Cover malformed IDs in the navigation tests.

   Add **new** `tests/card-form.test.tsx` for Unicode limits, integer bounds, optional omissions, storage warnings, 413, 422, conflict, cooldown and retry. Add **new** `tests/my-cards.test.tsx` for a single initial read without refetch, empty, failed and paginated results. Add **new** `e2e/card-creation.spec.ts` using existing account helpers. For K4 submit and verify confirmation. Only the author sees the pending row in Kartlarım and can load its photo. The second account gets 404 for that photo. Neither sees the card in Keşfet and both get 404 for direct detail. Test ordinary departure and return separately from reload. Both retain saved text and require photo reselection. Test cancel and confirm with blocked storage, lost responses and storage recovery after failed writes and cleanup on success or discard in both logins. For K5 switch accounts during uploads and pagination. Delay the broadcast after changing cookies and verify that the old CSRF header yields 401 without appending rows. Extend `e2e/responsive.spec.ts` and `e2e/accessibility.spec.ts` for navigation, keyboard order, errors and narrow screens.

5. **Verify and document.** Run frontend lint, format, type checks, Vitest, build and Chromium using [package.json](../../frontend/package.json). Run the remaining [CI checks](../../.github/workflows/ci.yml) including the dependency audit. Record actual screen reader results for equivalent, unique and missing images separately in `docs/TESTING.md` alongside the automated coverage. Mark unperformed checks explicitly. In `README.md` describe the two routes and recovery limits. Update `docs/client/client_architecture_spec.md` with implemented storage and retry behavior and `SECURITY.md` with the login boundary and cleanup limitations. In `docs/PLAN.md` record the approved design and remaining 4C scope. Keep `./design_draft.md` at the repository root aligned with review decisions.

**Test environment adjustment.** The previous [E2E configuration](../../compose.e2e.yaml) pointed uploads at a read-only fixture directory. The test API now mounts the two seed photos individually as read-only files and writes uploads under `/app/photos/v1` in its own container. This keeps the development photo volume separate. Production configuration, dependencies, database and agent behavior are unchanged.

**Review correction, 2026-12-27.** Browsers encode each line break in a multipart text field as CRLF. The API counted two characters, so multi-line text at the approved limit was rejected with 422. The shared form parser now converts CRLF to LF before validation, as the JSON route already receives it. This is the only backend change in 4B.4. Limits, schema and routes are unchanged.

---

# 4C · Human Review, Publication and Archive

- **Author** Mustafa Kocaman
- **Date** 2026-12-27
- **Status** High EGM draft on `b640d90`. The author decided archive access, safety closure, submission history, photo reuse and retention on 2026-12-27. The author approved the goals, technical plan, alternatives and implementation steps on the same day. The author then approved edits R1–R15 and simplifications P1–P3 from the [Goldfish review](4c/goldfish_review_report.md), and this text includes them. The author gave final implementation approval on the same day. All seven steps are implemented. The screen reader check passed on the same day.

## 4C Overview

An author submits a card and today it waits forever. This phase lets a reviewer read it, approve it or return it with a reason. The author can correct a returned card and send it again. An approved card appears in **Keşfet**. Its author can later archive it, and a reviewer can close it if a safety risk appears after publication.

## 4C Problem

[Card creation](../../backend/app/services/cards.py) always writes `pending`. No route changes that status, so publishing currently means editing the database by hand. The [user model](../../backend/app/models.py) has a `role` column that no code reads. There is no record of who decided what or why.

Four details of the existing code can turn a simple status update into a safety or data problem.

1. A reviewer may decide on text they never saw. Reviewer A opens a card. Reviewer B rejects it and the author sends new text. A's open screen still shows the old text, and approving there would publish the new one.
2. [Trial submission](../../backend/app/services/trials.py) returns 404 for any unpublished card before it looks for an earlier result. If a trial is saved, its response is lost and the card is then archived, a retry tells the person their saved trial was not shared.
3. Every read outside **Kartlarım** requires `published`. Archiving would therefore hide a card's history from the author and from people who tried it.
4. The [phase plan](../PLAN.md#4c--i̇nsan-incelemesi-yayın-ve-arşiv) had reserved migration `0003` for reviews. That revision already belongs to trial photos, so 4C uses `0004`.

## 4C Author Decisions

The author made these choices on 2026-12-27. They close the "before 4C" row in the [decision table](../PLAN.md#uygulama-öncesi-kararlar-ve-geri-alma).

| Topic | Decision | Accepted cost |
|---|---|---|
| Archive access | The card's author and people who tried it before archiving can read the card, its trials and photos. Other participants get 404. | Detail, history and both photo routes need a shared read rule. |
| Safety closure | A reviewer closes a published or archived card in the app and gives a reason. No participant can read it afterwards, including its author. | A new route, a confirmation dialog and permission tests. Reopening is not offered. |
| Submission history | Resubmission overwrites the same card. Each submission has an increasing number, and every decision names that number. | The rejected text and any replaced photo cannot be shown later. |
| Photo on resubmission | The stored photo stays unless the author chooses a new file. | The form and API must handle both cases. |
| Retention | Archived, rejected and closed content and all decisions stay until the pilot ends. Phase 5 decides the deletion method and date before the pilot opens. | A deletion request during the pilot needs manual work by the operator. |

## 4C Goals

These outcomes complete [R3 and R4](../SPEC.md#1-requirements) and the remaining [K4](../design/PRODUCT_DESIGN_SPEC.md) cases.

1. Only a reviewer can list pending cards and decide on them. A participant who calls those routes gets 403 and changes nothing. A reviewer cannot approve or reject their own card and does not see it in the queue.
2. Every approval or rejection applies to the submission the reviewer saw. A decision on an older submission returns 409, unless it repeats a decision this reviewer already saved. The decision record, card status and publication time are saved together or not at all. Two simultaneous decisions leave exactly one.
3. A rejection requires a reason of 1–500 characters after trimming. The author reads it in **Kartlarım**, corrects the card and sends it again with the stored photo or a new one. Repeating the same resubmission after a lost response creates no second submission. No route changes the content of a pending, published, archived or closed card.
4. The approve button stays disabled until the card photo has loaded in the reviewer's browser. If the photo fails, the reviewer can reject or skip the card but not approve it.
5. After archiving, the card leaves **Keşfet** and **Kaydedilenler** and accepts no new bookmark or trial. Saved trials stay. The author and earlier triers can still read the card. If archiving finishes before a trial, the trial is refused and its note stays on screen. If the trial was already saved, repeating it returns the saved result.
6. After a safety closure, the card, its trials and all related photos return 404 to every participant, including on URLs that worked before. Closure takes priority over archive access.

## 4C Non-Goals

- Reopening a closed card, editing published content, card versions and permanent deletion.
- Closing one trial by itself. A dangerous trial can only be hidden by closing the whole card.
- A channel for reporting trials, and naming the pilot's reviewer and backup. [Phase 5](../PLAN.md#faz-5--pilot-hazırlığı) must settle both before the pilot opens.
- Notifications, automatic moderation, review statistics, a list of archived cards for reviewers, and a screen for assigning roles. An operator assigns reviewers on the server. A reviewer opens an archived card through its direct link.
- Pilot counting. [Phase 4D](../PLAN.md#4d--pilot-ölçümleri) follows with migration `0005`.

## 4C Technical Plan

### Card states and records

`Review` records decisions. `Card.status` stays the value every read checks, and both change in one transaction. Add one status, `closed`. Existing queries accept only `published`, so they hide closed cards without a change, including after a rollback to the 4B.4 application.

```text
create ----------> pending --approve--> published --archive (author)--> archived
                   ^     |                  |                              |
  resubmit (author)|     |reject            +--------close (reviewer)------+
                   |     v                                 v
                  rejected                               closed   (no way back in 4C)
```

Migration `0004` follows `0003` and changes three things.

| Table | Change |
|---|---|
| `cards` | `submission` integer, not null, default 1, at least 1. `resubmit_photo` boolean, null until the first resubmission. It records whether the latest resubmission sent a file. The status check also accepts `closed`. |
| `reviews` | New. `card_id`, `reviewer_id`, `submission`, `decision` (`approved`, `rejected`, `closed`), `reason` and `created_at`. Reason is null for an approval and 1–500 trimmed characters otherwise. At most one approval or rejection per card and submission, and at most one closure per card, through partial unique indexes. |
| `users` | A check limits `role` to `participant` and `reviewer`. |

Leave existing published cards without a review row. Nobody reviewed them, and the migration must not invent a decision. [Before the pilot](../PLAN.md#uygulama-öncesi-kararlar-ve-geri-alma) no published card may lack an approval. Downgrade raises an error, as in `0003`, because removing `closed` could reopen dangerous content.

`Card.request_id` keeps the identity of the original submission. Overwriting it on resubmission would let a delayed retry of the first request create a second card.

### Who can read what

Replace the scattered `published` checks for reads with two SQL conditions in [services/cards.py](../../backend/app/services/cards.py). Keep `published` for the feed, bookmarks and new trials.

- **Readable card** covers detail, trial history and trial photo. It accepts `published`, and `archived` with a publication time for the author, an earlier trier or a reviewer.
- **Readable card photo** accepts every readable card, `pending` for the author or a reviewer, and `rejected` or any `archived` card for the author.

Every other combination returns 404, including the detail of a pending or rejected card. The database allows an archived row without a publication time, which the detail response cannot represent.

| Status | Author | Earlier trier | Reviewer | Other participant |
|---|---|---|---|---|
| `pending` | Kartlarım and photo | 404 | Queue and photo, except for their own card in the queue | 404 |
| `rejected` | Kartlarım with reason, and photo | 404 | 404 | 404 |
| `published` | Yes | Yes | Yes | Yes |
| `archived` | Yes | Yes | Yes, because closing it requires reading it | 404 |
| `closed` | 404, and absent from Kartlarım | 404 | 404 | 404 |

An earlier trier is a user with a saved trial on that card. Bookmarking alone gives no archive access, and removing a bookmark from an archived card returns 404 as today. The server evaluates access on every request, and responses keep `private, no-store`.

Detail gains `status` (`published` or `archived`) and `can_close`. The client hides **Denedim** and **Kaydet** on an archived card. The server refuses both writes anyway.

### Reviewer role

An operator runs `python -m app.reviewers` in the API container with `list`, `grant <user_id>` or `revoke <user_id>`. `list` prints every user, because `grant` needs the ID of someone who is not a reviewer yet. No HTTP route changes a role. The `Reviewer` dependency reads the role from the database once per request, in the transaction that writes the decision. Revoking therefore takes effect on the next request, and a decision already in progress may finish.

[authenticated](../../backend/app/auth.py) also returns the caller's own reviewer flag in an `X-Reviewer: 1` response header. [initialQuery](../../frontend/lib/session.ts) already reads headers from the first private request, so the **İnceleme** link needs no extra call. The header only controls the link. A participant who opens `/review` directly gets 403 from the API and sees “İçerik artık erişilebilir değil”.

### Routes

All writes require the session, Origin and CSRF checks used today. Validation errors use the existing field and code list, extended with `submission`, `decision` and `reason`. A rejection or closure without a reason returns `reason/required`, a blank one `reason/too_short` and a long one `reason/too_long`. A reason sent with an approval returns `reason/invalid`.

| Route | Body | Result |
|---|---|---|
| `GET /api/reviews/pending?cursor=` | – | Reviewer only. Oldest first by creation time and ID, 12 per page, own cards excluded. Each row is a `PendingCard`, which is `AuthorCard` plus `author` and `previous_reason`. |
| `POST /api/cards/{id}/reviews` | JSON `submission`, `decision` (`approved` or `rejected`), `reason` | 200 with a `ReviewView` of `card_id`, `submission`, `decision`, `reason` and `created_at`. 403 for a participant or for one's own card. 409 if that submission is no longer pending, unless the request repeats this reviewer's saved decision. |
| `POST /api/cards/{id}/resubmit` | The card form without `request_id`, plus the rejected `submission` number. `photo` is optional. | Author only, otherwise 404. 200 with `AuthorCard`, now `pending` with the next number. A repeat of the saved resubmission returns 200 with the card's current status. 409 in every other case. |
| `POST /api/cards/{id}/archive` | none | Author only, otherwise 404. 200 with `AuthorCard` for `published` and for a repeat on `archived`. 409 for `pending` or `rejected`. |
| `POST /api/cards/{id}/close` | JSON `reason` | Reviewer only, otherwise 403. Works on `published` and `archived`, including the reviewer's own card, because it only reduces access. 200 with `ReviewView`. Repeating it returns 200 with the first closure and its reason. 409 for `pending` or `rejected`. |

`GET /api/me/cards` adds `rejected` and `archived` rows with `submission` and, for a rejected card, the latest rejection in `reason`. It never returns `closed` rows.

On a `closed` card, decide, resubmit and archive return 404, including repeats. A 409 would tell the author that the card still exists. Only close answers with 200.

### Transactions and retries

Every status change locks the card row with `FOR UPDATE` under READ COMMITTED and checks status and number after obtaining the lock. The locking query is the first read of that `Card` in its transaction, or it uses `populate_existing`, because SQLAlchemy does not refresh a row it already holds. Trials and bookmarks already take `FOR SHARE` on the same row, so either the archive or the trial finishes first and the other sees the result.

After the lock, decide, resubmit and archive check in this order. Missing card or wrong author, then `closed`, then the reviewer's own card, then an identical saved request, then status and number.

- **Decide.** If this reviewer already saved the same decision and reason for that number, return it with 200, even when the card has moved on. Otherwise the card must be `pending` at that number, or the result is 409. Insert the review and update the card in one commit. Take one `clock_timestamp()` after the lock and use it for both `reviews.created_at` and `published_at`. `now()` would return the time before the wait.
- **Resubmit.** Read, prepare and reauthenticate as card creation does, sharing its two upload slots. Lock the card before storing a new file, which is the order trials use. A request for number N is accepted when the card is `rejected` at N. Replace all form fields, raise `submission` to N+1 and set `resubmit_photo` to whether a file was sent. Without a file, keep the photo key and digest but save the new declaration and description. If the card is already at N+1, compare every field, the presence of a file with `resubmit_photo` and the digest of a sent file. Return 200 on a match and 409 otherwise. Only the author can resubmit and the lock admits one writer, so the number is enough to recognize a retry.
- **Replaced photo.** The old file loses its reference on commit. Existing [maintenance](../../README.md#özel-fotoğraf-deposu) removes it. Do not delete it in the request, because an uncertain commit could leave the card pointing at a missing file. A new file follows the current rollback and uncertain-commit rules.
- **Archive and close.** Archive sets `archived_at`. Close inserts a `closed` review with the card's current `submission` and leaves `archived_at` unchanged. Each updates the card in the same commit.
- **Trial retry after archiving.** Lock a `published` or `archived` card, then look for the saved trial. On an archived card, return the saved trial only when it belongs to this user and this card, with the usual 409 for changed content. In every other archived case return 404, so a stranger cannot tell an archived card from a missing one.
- **Creation retry.** The original UUID on a `rejected` or `archived` card returns the current card if the content still matches, and 409 after a resubmission changed it. A `closed` card returns 404.

### Screens

**İnceleme (`/review`)** shows one card at a time with the author, all fields, the photo and any previous reason. **Onayla** is disabled until the photo's load event fires for this card and submission, with a visible explanation. The review card is keyed by ID and submission. **Reddet** opens a required reason field. **Sonraki kart** skips an uncertain card and leaves it pending. After a decision, announce the result, move to the next card and focus its title. On 409 or 404, remove the card from the local queue and explain that its status changed. On 403, clear the queue and show the unavailable message. On an unclear response, keep the reason and let the reviewer send the same decision again.

When the local queue empties, load the next page. After the last page, read once more from the start, because a resubmitted card keeps its creation time and can sort before the current position. Show “İncelenecek kart yok” only when the server returns no card. If only skipped cards remain, say how many and offer them again.

The API returns the same photo address for every submission. On `/review`, `/mine` and the correction form the client adds `?v=<submission>` to it, so a replaced photo is loaded again. The photo check runs in the browser. The server cannot prove that a person looked at it.

**Kartlarım (`/mine`)** labels the four visible states in text. A rejected card shows its reason and **Düzeltip yeniden gönder**, which opens the card form in place, filled from that row. The stored photo is shown with **Fotoğrafı değiştir**, and its declaration and description stay editable. These edits are not written to the tab draft, because that single record belongs to a new card. Reloading returns to the last submitted text, so leaving with changes asks for confirmation. Only one correction is open at a time. **Vazgeç** and opening another row use the same confirmation. A session that ends closes the form without a warning, as on the card form.

Choosing a new file clears the declaration and description. Removing that file restores the stored photo with its saved declaration and description. The stored photo itself has no remove button.

After 409 or 404, the correction stays visible but cannot be sent. Explain that the card may already be in review. After 503 or no response, the same request can be sent again. When the author leaves the form after any failed send, read the list again, because an earlier send may have been saved.

A published card offers **Arşivle**. The dialog says that the card leaves the lists, accepts no new results and keeps its history. Cancel comes first. Archived cards that were published keep a link to their read-only detail.

After archiving or resubmitting, update the row, focus its heading and announce “Kart arşivlendi” or “Kart yeniden incelemede”. A repeated resubmission can return a card that was already decided. In that case announce the returned status and show any new reason. If archiving gets 409, read the list again once. If it gets 404, remove the row.

**Card detail** shows “Arşivlendi” on an archived card. Reviewers see **Güvenlik nedeniyle kapat** with a required reason and a warning that this cannot be undone in the app. After closing, the unavailable view says “Kart kapatıldı” and its heading, or the dialog title, receives focus.

If a trial or a bookmark in an open detail gets 404, read the detail once before marking the card unavailable. Only an archived card is shown read-only, with an unsent note and “Kart arşivlendi. Notun paylaşılmadı.” Every other result uses the existing unavailable screen and keeps the note. Someone without archive access therefore never learns that the card was archived. The same read-only view appears whenever a detail read returns an archived card, and the card then leaves the open lists. The dialog keeps the title of the card that was opened.

If a trial was sent and its result is still unknown when the card turns out to be archived, keep its form and request so the person can send it again. A saved result then appears in the history and focus moves to the **Denemeler** heading. A 404 shows the message above. Do not say that the note was not shared before the server answers.

The archive and close dialogs stay open after 403, 409, 503 or no response. They keep the reason and show an error. Cancelling returns focus to the button that opened the dialog.

An archived card leaves **Keşfet** and **Kaydedilenler** but stays in **Kartlarım**. A closed card leaves all three, and its open detail becomes unavailable. Late responses must not undo either change. Other open screens learn about the change from their next server response, as [the threat model](../security/threat-model.md) already states.

### Rollout and rollback

Do not deploy before step 6 passes, because the current web app would label a rejected card “Yayında”. Deploy `0004` first, then the API and web app together, and then assign at least two reviewers. With one reviewer, that person's own cards can never be published. To roll back, stop writes, return to the 4B.4 application and keep the new columns and tables. Archived, rejected and closed cards stay hidden there. A resubmitted card stays `pending`.

## 4C Alternatives Considered

### Keep every submission or a copy of its text

A copy would let a reviewer compare the corrected card with the rejected one and prove what was refused.

Rejected by author: It keeps text that a reviewer judged unsafe and widens what must later be deleted. Full versions also complicate every card query and photo cleanup, and [SPEC](../SPEC.md#1-requirements) leaves card versions out of the PoC. The stored reason and submission number remain. The rejected wording does not.

### Close cards with a server command

A command would avoid a public route and a new dialog.

Rejected by author: The person who spots the risk could not act without someone who has server access. The app route needs permission tests and offers no way back, so a mistaken closure stays until a later phase or manual work by the operator.

### Limit archived cards to the author, or hide them from everyone

Either choice needs fewer read rules.

Rejected by author: People who tried a card would lose access to results they wrote. They also could not confirm a trial whose response was lost before archiving.

### Ask for the photo again on every correction

The current form and upload route would work almost unchanged.

Rejected by author: Fixing one word would require finding and uploading the same photo. An author who no longer has the file could not correct the card.

### Mark closure with a separate column

A `closed_at` column would preserve whether the card was published or archived when it was closed.

Not chosen in the approved plan: Every query would need a second condition, and the 4B.4 application would show closed cards again after a rollback. The `closed` status loses the previous status, but `archived_at` still shows whether the card had been archived.

### Create a new card for each resubmission

Card creation already handles files, retries and lost responses, so a correction could reuse it as is.

Not chosen in the approved plan: The rejected card would remain beside its replacement, and the reason would belong to a different card. The [data contract](../data/architecture_spec.md#yazma-ve-okuma) moves the same card from `rejected` back to `pending`.

### Give each resubmission its own request UUID

Card creation and trials recognize a retry by a UUID, and the [data contract](../data/architecture_spec.md#yazma-ve-okuma) says that a corrected card takes a new key.

Not chosen in the approved plan: The submission number already identifies the request, so a UUID would add a column, a form field and client code. Without it, two tabs that send identical corrections both report success. Step 7 updates the contract.

### Use separate JSON and multipart routes for resubmission

Trials do this to keep their original JSON route unchanged.

Not chosen in the approved plan: Resubmission has no existing client to protect. One multipart route with an optional photo has one retry identity and one set of errors. Text-only corrections therefore use one of the two upload slots and can receive 503 with `Retry-After` when both are busy.

## 4C Detailed Implementation

Backend and frontend paths start at `backend/` and `frontend/`. Other paths start at the repository root. Create only files marked **new**. Put each step and its tests in a separate local commit after review, and record results in `docs/STATUS.md`. No new dependency is needed. Each button appears in the commit that tests it, and the **İnceleme** link appears in step 6.

After step 1, three lanes can run at the same time in separate local worktrees.

| Lane | Work | Shared files |
|---|---|---|
| A | Step 2, then step 4 | `app/main.py` registration and `tests/test_validation_responses.py` |
| B | Step 3 | The same two files |
| C | Steps 5 and 6 with component tests | None |

Merge one lane at a time and record its results in `docs/STATUS.md` after the merge, not inside the lane. The [cross-lane tests](#cross-lane-tests) follow the merge of A and B. Browser tests follow the merge of all three. Docker image builds, Chromium and image scans run alone. In steps 1–6 run the tests for the changed behavior. Step 7 runs the full suites once.

1. **Store decisions, assign reviewers and fix the contract.** In `app/models.py` add `Review`, the two `Card` columns, the `closed` status and the role check. Add **new** `migrations/versions/0004_reviews.py` after `0003`. Give `submission` a server default of 1 so the 4B.4 application can still insert cards after a rollback. Replace the status constraint, which PostgreSQL named `cards_status_check`. Name every new constraint. Before adding the role check, stop with a clear error if any other role exists. Downgrade raises. Add **new** `app/reviewers.py` with `list`, `grant` and `revoke`. An unknown user ID exits with an error and changes nothing. `list` prints ID, name and role only, for every user.

   In `app/schemas.py` add `ReviewView`, `PendingCard`, the decision, close and resubmission inputs and the three names in `FieldIssue`. Extend `AuthorCard` with `submission`, `reason` and the new statuses, and `Detail` with `status` and `can_close`, and fill them in the existing responses. In `app/auth.py` load the role with the session, set `X-Reviewer` and add the `Reviewer` dependency that returns 403. In `frontend/lib/types.ts` and `frontend/lib/api.ts` add the same types and calls, and the three field names in the `issue` list of `api.ts`, which drops unknown names. Add an optional `reviewer?: true` to `InitialQuery` in `frontend/lib/query-client.ts` and set it in `frontend/lib/session.ts`. Omit it for participants, so exact session assertions stay valid. In `frontend/tests/fixtures/demo.ts` add the new fields and a stub for each new call, because tests use it as the full API type.

   Extend `tests/test_migrations.py` for an empty database, a `0003` database with rows in all four old statuses, both partial unique indexes, reason limits, the stop on an unknown role, an insert that relies on the `submission` default and the refused downgrade. Add **new** `tests/test_reviewers.py` for the three commands, a revoked role, and `X-Reviewer` for a reviewer and a participant. Extend `frontend/tests/api.test.ts` for the new calls. Extend `tests/seed.py` with `--reviewer`, which creates a reviewer and an invitation for that user inside the isolated environment only.

2. **Apply the read rules.** In `app/services/cards.py` add the two conditions from [Who can read what](#who-can-read-what). Use the first for detail and history in `app/routers/cards.py` and for trial photos in `app/routers/trials.py`, and the second for card photos. Keep `published` for the feed, bookmarks and new trials. Return `rejected` and `archived` rows from `own_cards`, and load the latest rejection reasons for one page in a single query. Let `create_card` replay `rejected` and `archived` cards, and keep 404 for `closed`.

   In `app/services/trials.py` look for the saved trial before refusing an archived card, following [Transactions and retries](#transactions-and-retries). Extend `tests/test_cards.py` with every cell of the access table on detail, history, card photo and trial photo. Include a bookmark-only user, a wrong card and trial pair, an anonymous caller, and an archived row without a publication time. Test `status`, `can_close`, the latest reason and the absence of closed rows in **Kartlarım**. Extend `tests/test_card_creation.py` for a matching creation retry on a rejected, an archived and a closed card.

3. **Decide, archive and close.** Add **new** `app/services/reviews.py` and **new** `app/routers/reviews.py` with the queue, decision, archive and close operations. Register the router in `app/main.py` and every new route in `VALIDATION_FIELDS`. An unregistered route would echo the input in its error. The JSON models reject unknown fields and NUL characters. Reason errors must carry the location of `reason`, because `validation_error` matches exact locations.

   Add **new** `tests/test_reviews.py` for roles, own cards, queue order and paging, reason limits of 0, 1, 500 and 501, stale numbers, repeated decisions, equal decision and publication times, and a role revoked between two requests. Add **new** `tests/test_archive.py` for repeated archive and close, wrong states including `closed`, and closure after archiving. With two database connections test approve against reject, archive against bookmark in both orders, and close against archive. Extend `tests/test_validation_responses.py` for the OpenAPI contract and for private text in errors and logs of these routes. Add parallel bookmarks here to finish [GA-09](../security/security-gap-analysis.md#ga-09--data-integrity).

4. **Accept corrected cards.** In `app/routers/card_form.py` let the caller mark the photo as optional. Card creation and trials keep requiring it. Without a file, still validate the declaration and description. Give `_prepare` and `upload_schema` a mode for the optional photo. Add the route to `app/routers/cards.py` and to `VALIDATION_FIELDS`, and the write to `app/services/cards.py`. Reuse `upload`, `store`, `rollback_photo` and the OpenAPI helpers.

   Add **new** `tests/test_resubmission.py` for a kept photo, field limits, another user's card, each wrong status, the original creation UUID after a changed resubmission, and repeats that differ in one field, in file bytes or in having a file. Rows with a preset digest cover the repeats, because storing a file works only on Linux. Extend `tests/photo_cases.py` on Linux for a new photo, two simultaneous resubmissions, a failed write, an uncertain commit, and maintenance that removes the replaced file but keeps the current one. Extend `tests/test_validation_responses.py` for the OpenAPI contract and for private text in errors and logs of the resubmission route.

   <a id="cross-lane-tests"></a>**Cross-lane tests.** After merging lanes A and B, add approve against an old number after resubmission, a repeated decision after resubmission, the previous reason in the queue, archive against trial in both orders and a trial retry after archiving. Then repeat every access table cell for a card closed through the route.

5. **Finish Kartlarım.** In `lib/queries.ts` extract the list part of `removeInaccessible` and reuse it for an `["archived", id]` marker. `visiblePage`, `syncSaved` and `refreshDetail` respect the marker, so late responses cannot restore an archived card. Closing uses the full existing cleanup. Move the shared inputs of `components/cards/CardForm.tsx` into **new** `components/cards/CardFields.tsx`. Give `components/ui/PhotoInput.tsx` a `stored` prop with the address, declaration and description, and let `lib/photo-schema.ts` require a declaration without a file. In `lib/card-schema.ts` add `correctionSchema`. The submission number identifies a retry, so the form keeps no separate copy of the request. In `lib/api.ts` omit `photo` when there is no file. Update the confirmation in `CardForm.tsx` so a replayed rejected or archived card shows its real status.

   Add **new** `components/cards/CorrectionForm.tsx` with its own exit warning and request snapshot, and no tab draft. Extend `components/cards/MyCards.tsx` for four statuses, the reason, correction and archive, which uses the existing `Dialog` directly. Before updating a row, cancel running `["mine"]` reads, because a late page would restore the old row. Extend `tests/my-cards.test.tsx` for focus, announcements, 409, 404 and a late page. Add **new** `tests/correction-form.test.tsx` for kept, replaced and restored photos, a new photo address after resubmission, a lost response followed by approval or a second rejection, 409, 404, 503, a second row and cancelled exit.

6. **Open the review screen.** Add **new** `app/review/page.tsx` and **new** `components/reviews/ReviewQueue.tsx`. Pass load results out of `Photo` in `components/cards/CardPreview.tsx`. Add **new** `components/reviews/ReasonForm.tsx` for the required reason, and use it for rejection in the queue and inside the close dialog in `components/cards/CardDetail.tsx`. Keep the closure result there outside `AvailableDetail`, because the cleanup unmounts that component with its heading and message. Show the archived state and hide **Kaydet**. In `components/cards/CardDetailDialog.tsx` keep the opened card's title after the card leaves the list. Hide **Denedim** in `components/trials/TrialList.tsx`. Every detail read that returns `archived` sets the marker from step 5 and removes the card from both lists. Add one helper to `lib/queries.ts` that reads the detail after a write returns 404, and use it in `components/trials/TrialForm.tsx` and `components/cards/BookmarkButton.tsx`. Compute the navigation list in **new** `lib/navigation.ts`, which accepts a missing session so the detail page keeps its current links. Use it in `app/page.tsx`, `app/saved/page.tsx`, `app/mine/page.tsx`, `app/cards/new/page.tsx`, `app/cards/[id]/page.tsx` and the review page.

   Add **new** `tests/review-queue.test.tsx` for the approve button before load, after load, after a failed photo, after moving to the next card and after the same card returns with a new photo. Also test conflict, repeat, skipped cards, the restart from the first page, a revoked role and the empty state. Extend `tests/card-access.test.tsx` for a trial and a bookmark that get 404 with an archived, published or missing detail, and for an unconfirmed trial on an archived card, including focus after it succeeds. Test that opening an archived card from the feed removes it there and keeps the dialog title. Test closing with success, 403, 409 and no response, and check the message and focus on the page and in the dialog. Use the reviewer invitation from step 1 in `e2e/accounts.ts`.

   After merging the lanes, add **new** `e2e/moderation.spec.ts`. One journey with an author, a reviewer and a participant covers reject, correct with a new photo, approve, publish and archive. Short cases cover a blocked photo request, archive during an open trial, a lost trial response before archiving, and closure on a previously opened photo URL. The API tests cover each role after closure. The spec ignores pending cards left by other tests. Extend `e2e/accessibility.spec.ts` and `e2e/responsive.spec.ts` for the new screens and dialogs in both themes.

7. **Verify and document.** Run the backend, frontend, Compose, migration, Chromium, image scan and dependency checks listed in [CI](../../.github/workflows/ci.yml). Run Chromium alone, because parallel Docker work caused timeouts in 4B.4. Ask for a manual screen reader check of the queue, the disabled approve button, the rejection reason and both dialogs, and record it separately in `docs/TESTING.md`. Update `README.md` with reviewer commands, rollout and rollback. Drafts of these documents can start with the lanes, but check them against the finished code. In the data contract, replace the new key for a corrected card with the submission number. Align `docs/SPEC.md`, `docs/data/architecture_spec.md`, `docs/client/client_architecture_spec.md`, `docs/design/PRODUCT_DESIGN_SPEC.md`, `DESIGN.md`, `SECURITY.md`, `docs/security/threat-model.md`, `docs/security/security-gap-analysis.md` and `docs/PLAN.md` with the implemented behavior.

### Existing tests that must change

The [test policy](../TESTING.md#test-yazarken) forbids changing tests to make code pass. The assertions below describe rules that the approved 4C goals replace. Change only these, in the same commit as the behavior, and keep the rest of each test. No frontend assertion needs to change. New fields in the fixture `frontend/tests/fixtures/demo.ts` are data, and its new methods are stubs.

| Test | Today | After 4C |
|---|---|---|
| `test_trials.py`, saved trial repeated after archiving | 404 | 200 with the saved trial. A new UUID still gets 404. |
| `test_trials.py`, trial without a stored digest repeated on an archived card | 404 | 409 for its owner, because the content cannot be verified. |
| `test_card_creation.py`, the author's rejected and archived cards | Absent from the list, photo 404, creation retry 404 | Listed, photo 200, creation retry 409 because these rows have no digest. |
| `test_migrations.py`, refused downgrade from the latest revision | Message from `0003` | Message from `0004`, because the downgrade now stops there. Add a separate case that upgrades only to `0003` and still expects the original message. |

### Acceptance evidence

| Goal | Evidence required before 4C is complete |
|---|---|
| 1 and 2 | API tests for each role and the two-connection races. Exactly one decision row, one status and one publication time remain. |
| 3 | API and Linux photo tests, and the browser journey from rejection to publication. |
| 4 | Component tests, including a replaced photo in the same session, and a browser test with a blocked photo request. |
| 5 | Both orders of archive against trial, a lost trial response, and the note still visible in the browser. |
| 6 | Each role gets 404 on detail, history, card photo and trial photo after closure, including URLs opened earlier. The API tests cover all roles, and one browser case covers an open photo URL. |

**Dependency exception.** `uv audit --locked` reports `GHSA-rr9w-vmjp-9cg9` for Pillow 13.0.0 and no fixed version was listed on 2026-12-27. On the same day the author approved an exception for this advisory only. It is recorded in [SECURITY](../../SECURITY.md#i̇stisnalar) and ends when a fixed version is listed.

*Drafted with EGM*

---

# 4D · Pilot Measurement

- **Author** Mustafa Kocaman
- **Date** 2026-12-28
- **Status** High EGM draft on `b6aa417`. On 2026-12-28 the author chose the participant notice and approved the design. An independent [Goldfish review](4d/goldfish_review_report.md) followed on the same day, and this text includes its edits R1–R14. The author gave final implementation approval on 2026-12-28. All five steps are implemented. The [test policy](../TESTING.md#pilot-ölçümleri--4d) maps the evidence.

## 4D Overview

The pilot asks whether people really try someone else's idea and report the result. This phase records who took part, when each member first opened another member's card, and prints the counts defined in [SPEC §5](../SPEC.md#5-pilot-ölçümü-ve-karar-kuralı). Until an operator starts a pilot, the only visible change is one sentence on the invitation screen.

## 4D Problem

Trials are stored, but three facts needed for the decision are missing. The database does not know when the pilot started, who its members were, or who opened a card without trying it. Without openings there is no active user count and no conversion rate.

Two details make a simple page counter wrong.

1. A `GET` can come from a background tab, and lists and prefetching show cards nobody opened. [SPEC](../SPEC.md#5-pilot-ölçümü-ve-karar-kuralı) and the [client contract](../client/client_architecture_spec.md) exclude all of these.
2. An opening request can fail while the trial that follows it succeeds. The report must show that gap instead of hiding it.

## 4D Author Decisions

| Topic | Decision | Accepted cost |
|---|---|---|
| Participant notice | The invitation screen says that first openings are recorded. | Accounts that joined earlier do not see it. The operator tells them before starting the pilot. |
| Report access | Only an operator with server access can start a pilot or read the counts. | No screen shows progress during the pilot. |
| Missing openings | The report lists them and stays unconfirmed. Nothing fills them in. | The author judges each remaining gap by hand and records the judgement with the pilot result. |

These consequences already follow from SPEC §5.

- Members are fixed at the start. People who accept an invitation later can use the app but are not counted. Start only after clearly more than 30 people have joined, because the target is 30 active users.
- A card counts only if its author is a member. If the account that wrote the starter cards is excluded, opening and trying those cards does not count.
- A card that is archived or closed later keeps its past openings and trials in the count.

## 4D Goals

1. An operator starts a pilot with a fixed member list and start time in one step, after seeing the list. At most one pilot is open at a time.
2. The first real opening of another member's published card during the pilot is stored once per member and card, with its first time. Repeats, own cards, lists, prefetching, hidden tabs and plain `GET` requests store nothing.
3. The report applies the SPEC §5 rules, including the start inside and the end outside the 14 days. It shows the four metrics, the targets, missing openings and whether the result is final.
4. Measurement never delays or blocks reading a card or sharing a trial, and a failed request changes nothing on screen. The one exception is a 401, which ends the session as on every other request.
5. The network budget in [client §2.3](../client/client_architecture_spec.md#23-başarılı-akışta-tarayıcı-istek-bütçesi) holds in a real browser. For a pilot member the main flow uses 5 data requests including the opening, or 7 with two extra pages.

## 4D Non-Goals

- A statistics screen, repeat visits, time spent on a card and any tracking service.
- Scheduling a future start, changing members after the start and stopping a pilot early.
- Deleting opening records. [Phase 5](../PLAN.md#faz-5--pilot-hazırlığı) decides their deletion method and date together with the content.

## 4D Technical Plan

### Pilot records

Migration `0005` follows `0004` and adds three tables. It changes no existing table.

| Table | Columns and rules |
|---|---|
| `pilots` | `id`, `starts_at`. The end is `starts_at` plus 336 hours and is never stored. A fixed number of hours avoids a dependency on the session time zone. |
| `pilot_members` | `pilot_id`, `user_id`. Composite primary key. |
| `card_views` | `pilot_id`, `user_id`, `card_id`, `first_viewed_at`. Composite primary key on the first three. (`pilot_id`, `user_id`) references `pilot_members`, so the database refuses an opening by a non-member. `card_id` references `cards`. |

`Base` in [models.py](../../backend/app/models.py) gives every table an `id` and `created_at`. Move both to an abstract `Record` class and let the existing models inherit from it. Their schema stays the same, which `alembic check` proves. Downgrade raises an error, as in `0004`, because dropping these tables would destroy the measurement.

### Recording an opening

One SQL condition in **new** `services/pilot.py` decides whether an opening counts. A pilot is open at the database time, the viewer and the card's author are different members of it, and the card is `published`. Two places use it.

- **Card detail** gains `count_view`. It is true when the condition holds and no opening is stored yet. An archived card, a non-member and every request outside a pilot get false. A closed card has no detail at all.
- **`PUT /api/me/pilot/views/{card_id}`** checks the condition again and writes with one `INSERT … SELECT … ON CONFLICT DO NOTHING`. If that adds no row, a second statement looks for this member's stored opening in the open pilot. A new or stored opening returns 200 with `{"is_viewed": true}`, even if the card was archived or closed in the meantime, and the first time never changes. Every other valid ID returns 404. An ID that is not a number returns 422 with the field `card_id`. Session, Origin and CSRF checks come from the existing `Actor` dependency.

The condition and `first_viewed_at` use the same `now()`, so no opening can carry a time outside the pilot. The write does not lock the card itself. Its foreign key check may wait briefly for an archive or closure, but never for a trial. If the card is archived at the same moment, the statement either saw it published, which is a valid opening, or returns 404.

A member can infer from these answers whether a card's author is in the pilot. This is an accepted cost. No response shows another person's openings.

`trials.py` does not change. Submitting a trial already requires a published card and stores the server time.

### Browser behavior

**New** `lib/pilot.ts` exports `usePilotView(card)`, called by `AvailableDetail` in [CardDetail.tsx](../../frontend/components/cards/CardDetail.tsx). The dialog and the full page share that component. The hook accepts a card that has not loaded yet, because it must run before the component's early return.

- One opening is one mount of `AvailableDetail` for one card. A ref marks it as sent, so a later read of the same detail does not send again.
- With `count_view` true and `document.visibilityState` equal to `visible`, it sends one `PUT`. In a hidden tab it waits until the tab becomes visible. Leaving the card removes only this listener. A request already sent may finish.
- After a network error or a 5xx it tries once more, immediately. After that it stops. The next opening reads `count_view` again and repairs the gap.
- Errors stay silent. A 404 here does not remove the card, because the shared cleanup in `lib/queries.ts` is not called. A 401 ends the session, as on every other request.

The invitation screen adds: “Pilot boyunca hangi kartları ilk ne zaman açtığın, fikri değerlendirmek için kaydedilir.”

### Operator commands

**New** `app/pilot.py` follows [reviewers.py](../../backend/app/reviewers.py).

```sh
python -m app.pilot start --exclude 1 7
python -m app.pilot start --exclude 1 7 --confirm 3f9a1c2b
python -m app.pilot report
```

Without `--confirm`, `start` prints the ID, role and escaped name of everyone who would become a member, the total and a short code. It writes nothing. The code is the first eight hexadecimal digits of the SHA-256 of the sorted member IDs. With `--confirm` the command writes only if the code still matches the members being saved. A mistyped exclusion or a person who joined after the preview therefore stops the start, even when the total is the same. It also refuses an unknown excluded ID and a second open pilot.

The command first locks `pilots` with `SHARE ROW EXCLUSIVE`, which does not block readers, and then takes `starts_at` from `clock_timestamp()`. The start time and members are saved in one commit. Roles are visible in the preview, so the operator decides whether reviewers take part.

`report` covers the latest pilot. Without one it exits with an error.

### Report rules

| Value | Rule |
|---|---|
| Valid trial | Author and trier are different members, and the trial time is inside the pilot. The current card status is not checked. |
| Active users | Different users with an opening |
| Triers | Different active users with a valid trial |
| Tried cards | Different cards in those triers' valid trials |
| Conversion | 100 × triers / active users. Not calculated when there are no active users. |
| Missing openings | Valid trials whose user has no opening of that card, listed as user and card IDs |

A lost opening can lower active users, triers and tried cards but never raise them. Conversion can become too high or too low. The report can only find a lost opening when a valid trial exists. If a member only read cards and every request failed, nothing shows it, so the output calls active users a minimum. Before accepting a narrow miss, check the API access log for failed `PUT /api/me/pilot/views` requests.

The report reads trials before openings, so an opening saved during the report cannot look missing.

The report prints one state. “Ara sonuç” means the pilot is still open. “Kesinleşmedi” means it ended with missing openings, and “Kesin” that it ended without any. The three targets and whether each is met appear in every state.

A gap can also appear without any failure. Someone may open a card just before the start and send the trial just after it. Reopening the card during the pilot repairs it while the card is still published. After the end no gap can be repaired.

### 4D Rollout and rollback

Deploy `0005` first, then the API and web app. Before a pilot starts, `count_view` is always false. To roll back, return to the 4C application and keep the new tables. During an open pilot, openings made on the old version are lost, and the report shows them only where a trial followed. Avoid a rollback in those 14 days, and record it with the result if one is needed.

## 4D Alternatives Considered

### Send a request for every opening and let the server ignore the rest

Rejected by author: It needs no new detail field, but every opening outside a pilot, by a non-member or of an own card would cost a useless write request.

### Record openings while answering the detail request

Rejected by author: It needs no extra request, but it counts background tabs and prefetching, which SPEC excludes.

### Let the trial store a missing opening

Rejected by author: The report would never show a gap, which also hides a broken measurement. SPEC asks to investigate gaps before the result is final.

### Show the counts in the app

Rejected by author: One person needs them, and a screen adds a permission surface for data about individual behavior.

## 4D Detailed Implementation

Each step starts with a failing test and ends in its own local commit.

1. **Store pilots and openings.** Change `app/models.py`, `app/schemas.py`, `app/routers/cards.py` and `app/main.py`, including `VALIDATION_FIELDS` for the new route. Add **new** `migrations/versions/0005_pilot.py`, `app/services/pilot.py` and `app/routers/pilot.py`. Add **new** `tests/test_pilot.py` for each excluded case, 401, 403, 404, 422, a repeat, a repeat after archiving and two simultaneous requests. Route tests place `starts_at` clearly before, inside or after the pilot. Exact boundaries call the service inside one transaction, where `now()` does not change. Extend `tests/test_migrations.py` for an empty database, an upgrade from `0004` with rows, the composite keys and the refused downgrade.
2. **Start and report.** Add **new** `app/pilot.py` and the report in `app/services/pilot.py`. Extend `tests/test_pilot.py` with stored fixed times for the thresholds and boundaries. The start test checks the saved members and that `starts_at` lies between two database times. Also cover a different list of the same size, a person who joins after the preview, all three states, conversion with and without active users, and the list of missing openings.
3. **Record from the browser.** Add **new** `lib/pilot.ts` and change `components/cards/CardDetail.tsx`, `components/auth/InviteGate.tsx`, `lib/api.ts`, `lib/types.ts` and `tests/fixtures/demo.ts`. Add **new** `tests/pilot.test.tsx` for a visible and a hidden tab, one request per opening in Strict Mode and after a new read of the detail, one retry, leaving during the retry, a silent failure and a 404 that keeps the card.
4. **Check in Chromium.** Extend `backend/tests/seed.py` with `--pilot-member`, which works only in the isolated stack. It locks `pilots`, opens a pilot if none is open, adds the authors of all published cards and one new guest as members, and commits this together with the invitation. Parallel workers then share one pilot. Extend `e2e/accounts.ts`. Add **new** `e2e/pilot-views.spec.ts` for the list, the first opening, reopening, a hidden tab, and a trial shared while the `PUT` fails and while it never answers. An init script overrides `document.visibilityState` for the hidden tab. Add **new** `e2e/network.spec.ts` for the 5 and 7 request flows of a member. The second flow loads both extra pages in **Tümü** before choosing Food, because Food has only one extra page in the sample data. Count `/api/` requests except photo addresses.

   Both specs share trials only on “Zeytinli erişte salatası”, which no other spec uses, because `trials.spec.ts` and `journey.spec.ts` count or order the trials of their cards. Accounts in other specs are not members, so their requests do not change.
5. **Verify and document.** Run every check in [CI](../../.github/workflows/ci.yml), with Chromium alone and two workers locally. Update `README.md` with the commands, the notice to earlier accounts, the access log check, rollout and rollback. Align `SECURITY.md`, `docs/SPEC.md`, `docs/data/architecture_spec.md`, `docs/client/client_architecture_spec.md`, `docs/design/PRODUCT_DESIGN_SPEC.md`, `docs/security/threat-model.md`, `docs/security/security-gap-analysis.md`, `docs/TESTING.md`, `docs/PLAN.md` and `docs/STATUS.md`.

### 4D existing tests that must change

In `test_migrations.py`, a downgrade from the latest revision now stops at `0005`, so two assertions expect its message instead of the one from `0004`. A separate case upgrades only to `0004` and still expects the original message. No other assertion changes. The new field in `frontend/tests/fixtures/demo.ts` is data, and its new method is a stub.

### 4D acceptance evidence

| Goal | Evidence required before 4D is complete |
|---|---|
| 1 | A confirmed start stores exactly the previewed members and one start time. The preview writes nothing. A different list of the same size, a member who joined later, an unknown ID and a second open pilot are refused. |
| 2 | API tests for every excluded case, a repeat after archiving and two simultaneous requests, plus component and browser tests for a hidden tab and reopening. |
| 3 | With fixed times, 30, 10 and 5 pass together, and 29, 9 and 4 each fail alone. Ten people trying one card fail. The exact start counts. The exact end and one microsecond before the start do not. Later archive or closure changes nothing. Each report state, the missing openings and conversion with and without active users are tested. |
| 4 | In Chromium a card is read and a trial is shared while every opening request fails, and again while it never answers. |
| 5 | A member's recorded browser requests are exactly 5 including one opening, and 7 with two extra pages. |

*Drafted with EGM*
