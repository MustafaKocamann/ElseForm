# 4B.1 · Independent EGM re-review

**Hold implementation.** The [plan](../../../PLAN.md) at `88aed07ecbdd9d679ad0a5d7cbbc88d450354cad` records approved policy. Technical approval is separate. No service, schema, endpoint or application test changed.

## Prior findings at the reviewed revision

[Original review](../consolidated_review_report.md) · 20 Resolved, 4 Partially Resolved, 0 Unresolved. These are design judgments. New failure modes are assessed separately.

| ID | Severity | Status | PLAN evidence and residual issue |
|---|---|---|---|
| Z1 | Major | Resolved | Steps 4–5 and F5 cover successful reuse and disposal of the spare key. |
| Z2 | Major | Resolved | Tekrar gönderimi compares original bytes via digest independent of encoding. |
| C1 | Major | Resolved | Decision 4 covers metadata, scope, retention, deletion and server-only use. |
| C2 | Major | Resolved | Manuel bakım excludes writers through final deletion under a live lock. |
| A1 | Major | Resolved | Step 2 and F1 separate wrong MIME from invalid content. |
| A2 | Major | Resolved | F5 separates database uniqueness from filename collision. |
| D1 | Blocker | Resolved | Decision 3 and Hata sonrası temizleme identify operator, unique keys and deferral after uncertain outcomes. |
| D2 | Major | Resolved | Okuma and F3 require legacy and new WebP through authenticated GET. |
| D3 | Major | Resolved | Decisions 1 and 5, step 2 and F1 specify preflight, frames, dimensions, slots and overload. |
| D4 | Major | Partially Resolved | Manuel bakım compares loss and downtime. Decision 1 omits lossy conversion costs versus multiple formats. |
| S1 | Major | Partially Resolved | Okuma establishes compatibility. The reason for rejecting multiple output formats remains implicit. |
| I1 | Blocker | Resolved | Manuel bakım names the administrator and holds exclusion until the last delete. F4 tests both directions. |
| I2 | Major | Resolved | F5 uses two real transactions and a test caller. Production retries remain separate. |
| I3 | Major | Partially Resolved | Decision 4 makes equality independent of storage. Tekrar gönderimi leaves old photos without digests undecided. |
| I4 | Major | Resolved | Decisions 1 and 5 fix MIME handling and capacity. Ölçüm requires one and two loads. |
| R1 | Blocker | Resolved | Decisions 1 and 5 and F1–F2 fix limits, frames, alpha, output and error distinctions. |
| R2 | Blocker | Resolved | Step 3, Manuel bakım and F3–F4 define namespace, protected files, link rejection, command and exclusion. |
| R3 | Major | Partially Resolved | Önerilen servis sınırı and F5 specify caller and race. A generic invalid input error cannot by itself distinguish 413 from 422. |
| R4 | Major | Resolved | Kalıcılık defines UID, isolated writable volume, seed, authenticated read and API recreation. |
| B1 | Major | Resolved | F3–F4 cover internal links, invalid WebP, shared keys and unreferenced old files. |
| B2 | Major | Resolved | Kalıcılık and 4B genel dosya identify Compose, Dockerfile and separate storage for UID 10001. |
| B3 | Major | Resolved | F5 synchronizes independent sessions after storage without changing trial submission. |
| T1 | Major | Resolved | Step 3 requires opening every component without following links and serving the validated handle. |
| T2 | Major | Resolved | F4 restores permissions before the first run and requires no change on the second. |

| Prior consolidated item | Status | Basis |
|---|---|---|
| 1 · Blocker | Resolved | Writer exclusion now spans the sweep. Disconnects are a separate case. |
| 2 · Blocker | Resolved | Policy, overload and MIME handling are approved. |
| 3 · Major | Partially Resolved | Cleanup is specified. R3 and sequential test scope need clarification. |
| 4 · Major | Partially Resolved | Original equality is approved. I3 remains open. |
| 5 · Major | Resolved | WebP compatibility and a separate persistence test are specified. |
| 6 · Major | Partially Resolved | D4 and S1 lack an output comparison. |

Prior Nits Z3, I5, A3, E1–E3, T3 and T4 are Resolved by Kalıcılık, K4–K5 and GA-01 links, single-photo and frame rules, D4 qualification, Depolama and the F2 privacy list. F2 test feasibility is a separate concern.

## New Finding · Traceability and decisions

All citations refer to [PLAN, 4B](../../../PLAN.md#4b--fotoğraf-ve-kart-oluşturma) at the reviewed SHA. These are proposed changes pending resolution.

| Priority | Reports | Evidence and action |
|---|---|---|
| 🔴 Blocker | C5, I8a | Manuel bakım and F4. A lost database connection can invalidate exclusion before the scanner notices. Freeze candidate names before querying references. See failure sequence below. |
| 🔴 Blocker | R9a, B9d | Önerilen servis sınırı and F5. Reference absence cannot establish ownership. Return a private creation receipt only after exclusive creation. Require it for immediate disposal, including after rollback. |
| 🟡 Major | D7a, I8c | Decision 1 and F2. A 10000 × 1 input scales to 1600 × 0.16. Round to nearest pixel with a minimum of one. Test both orientations. |
| 🟡 Major | Z5, D7c, E7a, I8b, A6a | Decisions 2–4, Veri and F5. Reconcile [SPEC §4](../../../SPEC.md), [data rules](../../../data/architecture_spec.md#L49), [DESIGN](../../../../DESIGN.md#L422) and [D4](../../../design/PRODUCT_DESIGN_SPEC.md#L201). STATUS is corrected separately. Assign migration before the first later writer. No persistent digest in 4B.1. |
| 🟡 Major | A6b, I8d, T9b | Okuma and step 3. Reject links. Inventory legacy records and storage before mounting the new volume. Incidental link acceptance is no compatibility promise. |
| 🟡 Major | R9b, B9c, T9a | Okuma, F2 and F3. Specify GET failure mapping and handle lifetime. Upload error bodies require a later route. |
| 🟡 Major | Z6, B9a, B9b, R9c | Kalıcılık. The file list at 4B genel dosya already covers most paths. Add a specific persistence test caller and isolate ports and login. |
| 🟢 Nit | A6c, I8d, T9c, R9d | F4–F5. Caller reacquires the shared transaction lock. Reserve exclusive mode for sweeps. Limit temporary names to `^\.tmp-[0-9a-f]{32}$` and protect near matches. |
| 🟢 Nit | E7b, E7c, D7d | Ölçüm and Tekrar gönderimi. Measure one and two simultaneous uploads. After unknown delivery retry identical content with the same ID. A revision after rejection is a new submission. |

D7b and S7 continue prior D4 and S1. A single WebP output simplifies the existing reader at a lossy conversion cost. Preserving input formats adds MIME and metadata handling. The plan already compares downtime and age-based deletion. Keep the approved format.

### Why the two deletion risks block implementation

Both were reported as Major. This assessment raises them because either can leave a committed row without its file.

1. A scanner reads references, loses its connection, then enumerates names after a new writer commits. Its stale list omits that file. [PostgreSQL transaction locks](https://www.postgresql.org/docs/17/explicit-locking.html#ADVISORY-LOCKS) end with the transaction. Under the exclusive lock collect managed names first, then issue fresh reference queries. Never extend that set or reuse keys. Abort on detected failure and restart from scratch. A writer losing its transaction must abandon its key and never bind it in a replacement transaction.
2. A second writer collides with a name created by the first before its row commits. Shared locks allow both writers. If the loser calls cleanup by name, neither reference query sees the winner. Without a creation receipt, leave the file for maintenance. With a receipt, require a definite unbound outcome and fresh checks across both tables. Unknown commit always defers deletion.

## F1–F5 feasibility

| Test | What can be verified after approval |
|---|---|
| F1 | Service fixtures with exact lengths, short reads, false length, frame and independent edge and area boundaries. Reserve slots before opening a decoder. [Pillow's WebP reader](https://pillow.readthedocs.io/en/stable/_modules/PIL/WebPImagePlugin.html) can read the stream during opening. Hold two workers at a barrier and require rejection before release. Recover slots on exceptions. Record peak memory, duration and output bytes. Distinguish oversized input from invalid content. |
| F2 | Verify original digest, oriented corner markers, dimensions, alpha, quality argument and absence of location metadata. Check service exceptions and captured logs with sentinels. Inspect current GET error bodies separately. Defer upload HTTP bodies. |
| F3 | Exercise authenticated old and new bytes, MIME, no-store, 401 and 404. Include linked parent and leaf, temporary names and pathname replacement after validation. Propose sanitized 503 for pre-header storage faults, subject to GET contract approval. After headers abort the stream on failure. Close the handle on completion, cancellation and error. |
| F4 | Force rollback and successful commit with lost acknowledgement separately. Keep both until reconciliation and retain only the committed file afterwards. Pause before final unlink, observe lock waits from a third connection and separately terminate maintenance during scanning while starting a writer. Protect both tables, all statuses, legacy files and unmanaged names. Repeat after restoring permissions and check counts. |
| F5 | Commit the author first. Use two independent connections to the same migrated database with bounded waits. Synchronize after store and commit the winner without waiting for the loser. On rollback reacquire the shared lock in a fresh transaction. Test collision with an uncommitted owner. For sequential reuse return the existing row from a test caller using identical input. Assert one row, one surviving file and unchanged bytes. This cannot prove persistent digest equality. |

For persistence propose a host test at `backend/tests/test_photo_persistence.py` using an isolated Compose project, db and api only, with a port override replacing the fixed binding or a verified free port 8000. Feed a synthetic fixture through `docker compose exec -T api python -` using installed application code. Create a test invitation, accept it through the existing API and retain the session. Recreate only api and compare authenticated bytes and headers. Keep JSON regressions and read-only E2E separate. A [volume can obscure existing data](https://docs.docker.com/engine/storage/volumes/#mounting-a-volume-over-existing-data). Stop rollout on missing files, links or namespace conflicts and verify legacy bytes after mounting.

## Boundaries

A missing file does not erase a stored digest. A missing original digest prevents proof of photo equality. Decide legacy retry behavior before production writes. Keep photo-free JSON unchanged. Define whether a changed declaration or description changes the request. Later API and form tests must reject blank required descriptions and distinguish 350 from 351 characters. Empty legacy fields do not establish equivalence. Use empty alt only when nearby text conveys the same information. No AA claim follows from this review.

## Method

Five stages ran in order without checkpoints. Ten fresh-context roles received no parent conversation. All confirmed assigned reads. No reviewer failed. Preflight verified 32 local text inputs including the target, 25 unique linked files, AGENTS.md and five additional prior reports. The old consolidated report is already linked. No external document links or attachments in the target. AGENTS and STATUS included local edits. Stage 8 also read the first three new reports.

1. [Architecture and alternatives](zoom_out_report.md) · full plan, 4B.1 only
2. [Comprehension](comprehension_report.md) · 202–237 and 238–290 only, A6a–A6c in order
3. [Design, structure and language](critic_report.md) · 202–237
4. [Architecture recheck](intermediate_zoom_out_report.md) · full plan, 4B.1 only
5. [Implementation readiness](implementation_readiness_report.md) · 238–290

Resolve the blocking cases and revise the technical plan before requesting explicit human approval. No F1–F5 result is claimed.
