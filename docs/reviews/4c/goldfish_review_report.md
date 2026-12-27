Status: resolved

# Goldfish Annotated Review Report

**Target** [docs/PLAN.md](../../PLAN.md#4c--human-review-publication-and-archive) at `0b89571`, lines 695–932. Feature design is 695–877 and implementation is 879–932. Line numbers below refer to that commit. On 2026-12-27 the author approved R1–R15 and P1–P3, and the plan includes them. The code is unchanged. Implementation awaits final approval.

**Result** No Blocker. Five independent reviewers reported 36 Major and 20 Nit findings, 56 in total with repeats. They reduce to 15 plan edits (R1–R15). Three optional simplifications (P1–P3) need a separate decision.

## Intent check

From the reviewer who read only the plan.

> **What this proposes** 4C adds a human review loop. A reviewer works through a queue of pending cards and approves or rejects each one, naming the submission number they saw. An author corrects a rejected card in place, keeping or replacing the photo, and sends it again with a higher number. Authors can archive published cards. Only the author, people with a saved trial and reviewers can still read an archived card. A reviewer can irreversibly close a published or archived card, after which every reader gets 404. Migration `0004` adds a `reviews` table, three card columns, the `closed` status and a role check. A server command grants the reviewer role.

> **How the existing system works, per this document** Card creation always writes `pending`, and no route changes that, so publishing means editing the database by hand. The feed, detail, history, photos, bookmarks and trials all require `published`; only **Kartlarım** shows an author's unpublished cards. `rejected` and `archived` are already legal statuses, and `role` exists but no code reads it. Creation and trials are repeatable through a request UUID with a content and photo-digest comparison. Uploads share two slots. A separate maintenance job removes photo files that no row references.

## Method

The author asked for a faster review. Five fresh, read-only reviewers ran at the same time instead of ten in five sequential stages. The EGM package asks for sequential stages, so this is a deliberate deviation. The plan does not change between stages in an uninterrupted run, so later stages would have read the same text.

| Reviewer | EGM roles covered | Raw IDs | Time |
|---|---|---|---|
| Comprehension, plan only | Comprehension, contradictions and clarity | C1–C13 | 137 s |
| Scope | Zoom out, inventive catalyst | Z1–Z7, O1–O7 | 221 s |
| Design | Design critic, structure, access and concurrency | D1–D7 | 234 s |
| Backend readiness | Implementation readiness, codebase details | B1–B12 | 193 s |
| Frontend readiness | Implementation readiness, codebase details | F1–F13, N1–N4 | 243 s |

**Measured time** The five reviews finished in 243 s. Run one after another they would have taken 1,028 s, so running them in parallel was 4.2 times faster. The whole run, including checks and this report, took about 6 minutes. The 4B.4 commits are also 6 minutes apart (`a5f2ed8` to `dd9200c`), so the total is not faster than that review.

The separate style persona did not run. The intermediate zoom out ran on the corrected plan after Resolve. See the [final check](#final-check).

The parent session checked the code behind the main findings. No application test ran. One point is unverified, and R1 marks it.

## Plan edits

### R1 · A replaced photo keeps its address · Major

- **Raw findings** C6, Z1, D1, F1
- **Affected scope** [Screens L821](../../PLAN.md#L821), [steps 5 and 6 L899–L903](../../PLAN.md#L899)
- **Discrepancy** Every submission uses `/api/cards/{id}/photo` (`author_view` in `backend/app/services/cards.py`). `Photo` in `frontend/components/cards/CardPreview.tsx` is keyed by that address, and `next/image` ignores a second load of the same address. **Kartlarım** can keep the old photo. A reviewer may see the old image, get an enabled **Onayla** and publish a photo they never saw. Whether Chromium reuses the image after a remount despite `no-store` was not tested. If it does, this breaks goal 4.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** On `/mine`, the correction form and `/review`, append `?v=<submission>` to the card photo URL. Key the review card by ID and submission. Test a replaced photo within one browser session.
- **Not adopted** D1 also asks the photo route to reject an old number. It is not needed. An open screen for submission 1 can load the newer photo, but its decision names submission 1 and gets 409.

### R2 · One read rule cannot serve all four reads · Major

- **Raw findings** C1, B2, B12, D6, D7
- **Affected scope** [Who can read what L775–L787](../../PLAN.md#L775), [step 2 L887](../../PLAN.md#L887)
- **Discrepancy** The table gives pending and rejected cards a photo but no detail. One shared condition would open their detail or block their photo. An archived row without `published_at` is legal in the database and would make detail return 500.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** Use two conditions. “Readable card” covers detail, history and trial photo: `published`, or `archived` with a publication time for the author, an earlier trier or a reviewer. “Readable card photo” adds `pending` for the author or a reviewer, and `rejected` and any `archived` card for the author. Everything else returns 404.

### R3 · Closed cards and repeated requests lack a check order · Major

- **Raw findings** C2, C3, C4, B6, D2, Z4
- **Affected scope** [Goal 2 L733](../../PLAN.md#L733), [Routes L802–L804](../../PLAN.md#L802), [Transactions L813–L814](../../PLAN.md#L813)
- **Discrepancy** Archive, decide and resubmit have no result for `closed`. A delayed resubmission retry could return a closed card to its author, which breaks goal 6. A 409 there would reveal the closure. The route table also contradicts the replay rules, because every repeat arrives after the status has changed.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** After the lock, every route checks in this order.
  1. Ownership or reviewer role.
  2. On `closed`, archive, resubmit and decide return 404, including repeats. Only close returns 200.
  3. An identical request that was already saved returns 200 with the card's current status or the stored decision.
  4. Any other mismatch of status or number returns 409.

  Add the exception in item 3 to goal 2 and to both rows of the route table.

### R4 · Only a trial checks for an archive after 404 · Major

- **Raw findings** D3, Z2, Z5, F3, N2
- **Affected scope** [Card detail L827](../../PLAN.md#L827), [step 6 L903](../../PLAN.md#L903)
- **Discrepancy** A 404 from **Kaydet** calls `removeInaccessible`, which marks the card unavailable and unmounts the detail and trial form. An earlier trier who still has access loses the page and the retry identity of an unconfirmed trial. The plan also leaves results other than “archived” and 404 undefined.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** After a 404 from a trial or bookmark in an open detail, read the detail once before calling `removeInaccessible`. Only `status: archived` shows the read-only view. Every other result keeps today's unavailable screen and the note. Use one helper and add `BookmarkButton.tsx` to step 6. Existing tests that expect the unavailable screen stay valid.

### R5 · The queue can look empty while cards wait · Major

- **Raw findings** C5, D4, F11, Z6
- **Affected scope** [Screens L821](../../PLAN.md#L821), [step 6 L905](../../PLAN.md#L905)
- **Discrepancy** A resubmitted card keeps its creation time and can sort before the current cursor. Skipped cards have no return path. **İncelenecek kart yok** can appear while cards are pending. Losing the reviewer role during the session is undefined.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** Load the next page when the local queue empties. After the last page, read once more from the start. Show the empty text only when the server returns no card. If only skipped cards remain, say so and offer them again. On 403 clear the queue and show the unavailable message.

### R6 · Archive and closure need different cache rules · Major

- **Raw findings** C7, F2, F6
- **Affected scope** [Screens L829](../../PLAN.md#L829), [step 5 L899–L901](../../PLAN.md#L899)
- **Discrepancy** An archived card must leave **Keşfet** and **Kaydedilenler** but stay in **Kartlarım**. The existing `unavailable` marker would hide it from people who may read it. `syncSaved` can put it back into the saved list, and a late page response can restore the old row in **Kartlarım**.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** Add an `["archived", id]` marker that `visiblePage`, `syncSaved` and `refreshDetail` respect. After archiving, cancel `["mine"]` reads and replace the row. On 409 read `["mine"]` again once, and on 404 remove the row. After closing, use the full existing `unavailable` cleanup.

### R7 · Response bodies and validation are not defined · Major

- **Raw findings** B4, B5, B10, C11
- **Affected scope** [Routes L801–L805](../../PLAN.md#L801), [steps 3 and 4 L891–L895](../../PLAN.md#L891)
- **Discrepancy** Four routes have no named response model, so backend and frontend can guess differently. A route missing from `VALIDATION_FIELDS` in `backend/app/main.py` falls back to an error that echoes input. `upload_schema` always documents the photo as required.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** Decide and close return `ReviewView` with `card_id`, `submission`, `decision`, `reason` and `created_at`. Archive and resubmit return `AuthorCard`. A queue row is `PendingCard`, which is `AuthorCard` plus `author` and `previous_reason`. Archive sets `archived_at`. Close stores the card's current `submission`. Register every new route in `VALIDATION_FIELDS`, including resubmission. Give `upload_schema` and `_prepare` an optional-photo mode. A missing or blank reason returns `reason/required` or `reason/too_short`, and a reason with an approval returns `reason/invalid`.

### R8 · The correction form cannot send a kept photo · Major

- **Raw findings** C9, F7, F8, F9
- **Affected scope** [Kartlarım L823](../../PLAN.md#L823), [step 5 L899–L901](../../PLAN.md#L899)
- **Discrepancy** `cardSchema` requires a file, `photoUpload` throws without one and `multipart` always appends `photo`. `PhotoInput` shows the declaration only for a new file and clears it on selection. Results for 409, 503, cancelling and opening a second correction are undefined, so typed text can disappear.
- **AI suggestion** PROPOSE FIX
- **Proposed edit**
  - Add `correctionSchema` and its request snapshot to `lib/card-schema.ts`. `multipart` omits `photo` when there is no file.
  - `PhotoInput` gets a `stored` prop. Choosing a file clears the declaration and description. Removing that file restores the stored values. A stored photo has no remove button.
  - Only one correction is open at a time. **Vazgeç** and opening another row use the same confirmation.
  - On 409 or 404 keep the text visible, stop sending and explain that the card may already be in review. On 503 or no response allow the same request again.

### R9 · Notes, focus and messages after an action · Major

- **Raw findings** F4, F5, F10 and the dialog part of C9
- **Affected scope** [Screens L823–L829](../../PLAN.md#L823), [steps 5 and 6 L901–L903](../../PLAN.md#L901)
- **Discrepancy** **Denedim** lives in `TrialList.tsx`, which the plan does not name. Hiding the form drops the unsent note. After archive, resubmission or closure the focused button no longer exists, and no message is announced. The dialog can also lose its card title.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** Add `TrialList.tsx` to step 6. Any archived detail shows an existing unsent note with the archived message, and the dialog keeps the opened card's title. After archive or resubmission focus the row heading and announce **Kart arşivlendi** or **Kart yeniden incelemede**. After closure announce **Kart kapatıldı** and focus the page or dialog heading. On 403, 409, 503 or no response, both dialogs stay open, keep the reason and show an error. Cancelling returns focus to the button that opened the dialog.

### R10 · Hidden buttons and step order conflict · Major

- **Raw findings** B3, F12, C13, B9
- **Affected scope** [Detailed implementation L881](../../PLAN.md#L881), [step 3 L893](../../PLAN.md#L893)
- **Discrepancy** Hidden buttons cannot be tested in step 5 or 6, and no switch is named. Step 3 tests a race with resubmission, which only exists after step 4. Between steps 2 and 5 the current web app would label rejected cards **Yayında**.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** Replace the hiding rule with “Do not deploy before step 6 passes. Each button appears in the commit that tests it.” Move the approve-against-resubmission race and the previous-reason test to step 4.

### R11 · No step changes the creation retry · Major

- **Raw finding** B1
- **Affected scope** [Creation retry L817](../../PLAN.md#L817), [steps 2 and 4 L887–L897](../../PLAN.md#L887)
- **Discrepancy** `create_card` returns 404 for `rejected` and `archived`. The plan requires 200 or 409 but assigns the change to no step.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** In step 2 let `create_card` replay `rejected` and `archived` cards, keep 404 for `closed` and test a matching retry. In step 4 test that the original UUID returns 409 after a changed resubmission.

### R12 · Tests that cannot pass or are missing · Major

- **Raw findings** B7, B8, F13, Z7, N3, N4
- **Affected scope** [Steps 1–6 L883–L905](../../PLAN.md#L883), [Existing tests L911](../../PLAN.md#L911), [Acceptance evidence L926–L927](../../PLAN.md#L926)
- **Discrepancy** `images._store` fails outside Linux, so a successful new-photo test cannot pass on the Windows development machine. Several rules have no test. The typed fixture `frontend/tests/fixtures/demo.ts` will fail type checking but is not listed.
- **AI suggestion** PROPOSE FIX
- **Proposed edit**
  - Move the successful new-photo case to `tests/photo_cases.py`.
  - Step 1 also tests the stop on an unknown role and an insert that relies on the `submission` default.
  - Step 2 also tests `X-Reviewer`, `can_close`, `status`, the latest reason and the absence of closed rows in **Kartlarım**.
  - Add `demo.ts` to steps 5 and 6 as a data change. Make the session flag an optional `reviewer?: true`, so exact session assertions stay valid.
  - `seed.py --reviewer` creates a reviewer user and an invitation for that user. The browser test ignores pending cards left by other tests.
  - Assign the blocked photo to `moderation.spec.ts` and the lost trial response to `archive.spec.ts`.

### R13 · Values read before the lock · Nit

- **Raw findings** D5, C10
- **Affected scope** [Reviewer role L791](../../PLAN.md#L791), [Transactions L813–L814](../../PLAN.md#L813)
- **Discrepancy** `now()` returns the start of the transaction, not the time after the lock. SQLAlchemy does not refresh a card that was loaded before the lock. The plan gives two times for the role check.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** Use `clock_timestamp()`. The locking query is the first `Card` read in its transaction, or it uses `populate_existing`. The `Reviewer` dependency reads the role once in the transaction that writes the decision, so a decision already in progress may finish.

### R14 · Gaps before the pilot opens · Major

- **Raw findings** Z3, C8, B11
- **Affected scope** [Reviewer role L791](../../PLAN.md#L791), [Migration L769](../../PLAN.md#L769), [Pre-pilot decisions L1081](../../PLAN.md#L1081)
- **Discrepancy** Hand-published cards never had a review, but [R4](../../SPEC.md#1-requirements) requires one for every card in the pilot. A reviewer may close an archived card but has no list that leads to it. `list` may print only reviewers, which would hide the ID needed for `grant`.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** Add a pre-pilot check that no `published` card lacks an `approved` review. State that a reviewer opens an archived card through its direct link, and add an archived-card list to the non-goals. `list` prints every user.

### R15 · Two small definitions · Nit

- **Raw findings** C12, N1
- **Affected scope** [Archive access L775](../../PLAN.md#L775), [step 6 L903](../../PLAN.md#L903)
- **Discrepancy** Removing a bookmark from an archived card and the location of the navigation helper are undefined.
- **AI suggestion** PROPOSE FIX
- **Proposed edit** Removing such a bookmark keeps returning 404, as today, and R4 handles the screen. The helper is `lib/navigation.ts` and accepts a missing session, so the detail page keeps its current links.

## Optional simplifications

These keep user-visible behavior, access rules and required evidence. P1 changes the approved technical plan.

### P1 · Use the submission number as the retry identity

- **Source** O1
- **Change** Drop `resubmit_id` from the table and the form. A request for number N is accepted when the card is `rejected` at N. If the card is already at N+1 with the same fields, the same file presence and the same digest, return 200. Otherwise return 409. Keep `resubmit_photo`, because it separates a kept photo from a new one.
- **Why it is safe** Only the author can resubmit, and the row lock allows one writer.
- **Cost** Two tabs that send identical corrections both report success. Step 7 must update the [data contract](../../data/architecture_spec.md), which says a corrected card takes a new key.
- **Recommendation** Accept.

### P2 · Implement in three parallel lanes

- **Source** O3, O6
- **Change** Step 1 also fixes the response models, validation fields, TypeScript types and the `Reviewer` dependency. Then three lanes run in separate worktrees.

| Lane | Work | Waits for |
|---|---|---|
| A | Step 2, then step 4 | Step 1 |
| B | Step 3 | Step 1. Race and closure tests that use lane A wait for its merge. |
| C | Steps 5 and 6 with component tests | Step 1. Browser tests wait for lanes A and B. |

- **Cost** More agent usage and three merges. Chromium and Docker work must still run alone.
- **Recommendation** Accept. The time saved is unknown until step 1 is finished and measured.

### P3 · Build less for the same result

- **Source** O2, O4, O5, O7
- **Change** Extract the list part of `removeInaccessible` instead of writing a second mechanism. Reject and close share one reason form. One browser journey covers reject, correct, approve and archive. The API tests cover each role after closure, and the browser keeps one previously opened photo URL. Steps 1–6 run the tests for the changed behavior, and step 7 runs the full suites once. Repeat affected checks after any later change.
- **Recommendation** Accept.

## Final check

While merging R4 the parent session found a missing case. If a trial was sent, its response was lost and the card was then archived, the read-only view would have removed the retry and called a saved note unshared. The plan now keeps the form until the server answers.

One fresh reviewer then read the corrected plan, this report and the code in 248 s. It found no Blocker, 3 Major and 4 Nit issues. It confirmed that all edits were present, with R9 only partly applied, and that the submission number gives a safe server result after a lost response in every case it traced. The parent session confirmed each issue in the code and corrected the plan. No third review ran after these corrections.

| ID | Severity | Issue | Correction in the plan |
|---|---|---|---|
| V1 | Major | A repeated resubmission could announce a decided card as back in review. | Announce the returned status and any new reason. |
| V2 | Major | Closing a card removed its message and heading in the same update. | Keep the closure result outside `AvailableDetail`. |
| V3 | Major | Opening an archived card from **Keşfet** left it in the list. | Every archived detail read removes the card from both lists. |
| V4 | Nit | The dialog would lose the card title. | Step 6 names `CardDetailDialog.tsx`. |
| V5 | Nit | Lanes would conflict in `docs/STATUS.md` and `seed.py`. | Record status after each merge. Move `--reviewer` to step 1. |
| V6 | Nit | Focus was lost after a retried trial on an archived card. | Focus the **Denemeler** heading. |
| V7 | Nit | Step 1 omitted API stubs, the session type and client field names. | Step 1 names all three. |

## Checked without findings

Reviewers found no deadlock in the planned lock order. Archive against trial or bookmark gives the planned result in both orders. The rollback to 4B.4 keeps closed, archived and rejected cards hidden. All four rows in the backend test-change table are accurate. The name `cards_status_check` follows the PostgreSQL naming rule.
