Status: resolved

# Goldfish Annotated Review Report

**Target** [docs/PLAN.md](../../PLAN.md#4b4--forms-and-my-cards) at a5f2ed8, lines 552–671. On 2026-12-23 the author approved all 25 proposed edits. The plan incorporates them, including the step 4 update to DESIGN.md. I1 and B2 remain contested on the evidence below. No findings were escalated, declined or left unaddressed. Implementation awaits final approval.

## Prioritized Findings & AI Suggestions

### Z1 · Zoom out · Major

- **Affected scope** [Draft lifetime and account changes L612](../../PLAN.md#L612)
- **Discrepancy** Photo retention conflicts with DESIGN.md 393.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** A page load releases the selected file.
- **Proposed edit at L612** Update DESIGN.md in step 4. On a photo-only departure offer “Fotoğrafı bırak ve çık”, keep stored text and request the photo again on return. Test link navigation and reload separately.

### I1 · Inventive catalyst · Major

- **Affected scope** [Draft lifetime and account changes L614](../../PLAN.md#L614)
- **Discrepancy** Switched cookies could mix author pages before a broadcast.
- **AI suggestion** CONTEST
- **Rationale and justification** frontend/lib/api.ts createApi sends X-CSRF-Token even on GET. backend/app/auth.py lines 48–55 rejects a supplied mismatch with 401 before returning rows. Keep that header and test a delayed broadcast. A second response header check would duplicate the existing guard.
- **Proposed edit at L614** Keep the existing design.

### C1 · Comprehension · Major

- **Affected scope** [Draft lifetime and account changes L612](../../PLAN.md#L612)
- **Discrepancy** Photo loss and draft discard share one action.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** A saved draft should survive navigation.
- **Proposed edit at L612** Use the photo-only action from Z1. Reserve “Taslağı bırak ve çık” for losing unsaved text or explicit discard.

### C2 · Comprehension · Major

- **Affected scope** [Draft lifetime and account changes L610](../../PLAN.md#L610)
- **Discrepancy** Failed cleanup can leave a prior snapshot.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Storage can reject both update and removal.
- **Proposed edit at L610** Warn when cleanup cannot be confirmed. An older draft can reappear in the same login. Offer discard again when storage works, advise checking Kartlarım, never auto-submit and reject mismatched tags. Test blocked write and removal followed by recovery.

### D1 · Design · Major

- **Affected scope** [Pages and data flow L586](../../PLAN.md#L586)
- **Discrepancy** Photo retention differs from the design contract.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Ordinary departure destroys the File.
- **Proposed edit at L586** Apply Z1 and test a same-login return with saved text and no File.

### D2 · Design · Major

- **Affected scope** [Draft lifetime and account changes L614](../../PLAN.md#L614)
- **Discrepancy** History restoration and confirmed expiry overlap.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Providers currently expires persisted pages. Redirects can skip Providers.
- **Proposed edit at L614** On persisted pages hide stale content, stop callbacks and reload for verification without deleting storage. On confirmed expiry delete the matching draft. Follow step 2 for redirects. Test valid Back, 401 and offline separately.

### D3 · Design · Major

- **Affected scope** [Draft lifetime and account changes L612](../../PLAN.md#L612)
- **Discrepancy** A failed removal can revive old text after success.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** A warning about lost edits alone misses stale data.
- **Proposed edit at L612** Apply C2 after both success and discard. Test recovery in the same and a different login.

### L1 · Style · Major

- **Affected scope** [Goals L573](../../PLAN.md#L573)
- **Discrepancy** The recovery goal mentions only reload.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Normal navigation also destroys the File.
- **Proposed edit at L573** Specify reselection after any full page load and preserve successfully stored text unless explicitly discarded.

### R1 · Intermediate zoom out · Major

- **Affected scope** [Draft lifetime and account changes L614](../../PLAN.md#L614)
- **Discrepancy** Cached restoration still calls expiry.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Destructive expiry contradicts step 2.
- **Proposed edit at L614** Apply D2 through the existing authenticated page read. Keep the matching draft on valid restoration.

### R2 · Intermediate zoom out · Major

- **Affected scope** [Draft lifetime and account changes L612](../../PLAN.md#L612)
- **Discrepancy** A single exit action discards recoverable text.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Only the photo may be at risk.
- **Proposed edit at L612** Reuse one Dialog with the two distinct confirmation labels from Z1 and C1. Include the failed cleanup warning from C2.

### A1 · Implementation readiness · Major

- **Affected scope** [Detailed Implementation L656](../../PLAN.md#L656)
- **Discrepancy** The two excluded caches are unnamed.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** The author list still needs first-page hydration.
- **Proposed edit at L656** Use ['mine'] with pages [firstPage] and pageParams [null]. Keep author rows out of ['cards', filter] and ['saved']. Assert one initial read. Test private pagination with a changed cookie and delayed broadcast. The existing CSRF header must yield 401 without appending rows.

### A2 · Implementation readiness · Major

- **Affected scope** [Detailed Implementation L658](../../PLAN.md#L658)
- **Discrepancy** The storage record and login tag are underspecified.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** An account identifier alone survives a new login.
- **Proposed edit at L658** Use sessionStorage key elseform.card-draft.v1. Store version 1, tag and string fields category, title, difference, materials, steps and minutes. Derive tag server-side as lowercase hex SHA-256 of UTF-8 'elseform.card-draft.v1:' plus the login CSRF value. Reject malformed or mismatched records before rendering. Test reload and same-account re-login.

### A3 · Implementation readiness · Major

- **Affected scope** [Detailed Implementation L658](../../PLAN.md#L658)
- **Discrepancy** The persisted-page check lacks a failure path.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** An unsuccessful check must keep old content hidden.
- **Proposed edit at L658** Hide the page on pagehide for cached navigation. Reload on persisted pageshow. On an inconclusive network failure, show only retry, leave storage intact and never hydrate stale content. Test offline restoration separately from confirmed 401 cleanup and redirect under D2.

### T1 · Implementation style · Major

- **Affected scope** [Detailed Implementation L666](../../PLAN.md#L666)
- **Discrepancy** The other account's expected photo access is unclear.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** The photo is private while the card is pending.
- **Proposed edit at L666** Only the author sees the row in Kartlarım and can load the photo. Direct pending detail returns 404 for both accounts. A second account gets no row and a 404 for the private photo.

### B1 · Codebase details · Major

- **Affected scope** [Detailed Implementation L656](../../PLAN.md#L656)
- **Discrepancy** Typed mock trials omit nullable photo fields.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** The first commit can fail TypeScript before step 3.
- **Proposed edit at L656** Update trial-form.test.tsx and card-access.test.tsx mock responses in step 1 with null photo, photo_alt and photo_equivalent. Keep interaction tests in step 3.

### B2 · Codebase details · Major

- **Affected scope** [Detailed Implementation L656](../../PLAN.md#L656)
- **Discrepancy** A response identity check is missing from pagination.
- **AI suggestion** CONTEST
- **Rationale and justification** frontend/lib/api.ts createApi sends X-CSRF-Token even on GET. backend/app/auth.py lines 48–55 rejects a supplied mismatch with 401 before returning rows. Keep that header and test a delayed broadcast. A second response header check would duplicate the existing guard. See backend/tests/test_cards.py line 65. Also retain the existing abort check after decoding.
- **Proposed edit at L656** Keep the existing design.

### B3 · Codebase details · Major

- **Affected scope** [Detailed Implementation L660](../../PLAN.md#L660)
- **Discrepancy** Conflict checks currently compare only note and outcome.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Changing only a photo must unblock a distinct submission.
- **Proposed edit at L660** Use the same comparison for 409 and uncertain retries. Include normalized fields, declaration, description, File, route and target. Test photo-only changes after conflict and whitespace edits after lost responses.

### Z2 · Zoom out · Nit

- **Affected scope** [Goals L568](../../PLAN.md#L568)
- **Discrepancy** K4 extends beyond 4B.4.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Moderation belongs to 4C.
- **Proposed edit at L568** Limit K4 to submission, confirmation and pending visibility.

### Z3 · Zoom out · Nit

- **Affected scope** [Pages and data flow L602](../../PLAN.md#L602)
- **Discrepancy** Private pagination lacks a reuse reference.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Public filtering does not apply to pending rows.
- **Proposed edit at L602** Follow SavedList loading and retry behavior with an author-only key and rendering. Skip visiblePage.

### I2 · Inventive catalyst · Nit

- **Affected scope** [Detailed Implementation L660](../../PLAN.md#L660)
- **Discrepancy** Editing whitespace can reset retry identity.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** The normalized submission can remain identical.
- **Proposed edit at L660** Compare normalized fields, endpoint, target and File on resubmission. Keep the UUID for the same submission after whitespace edits and test a lost confirmation.

### C3 · Comprehension · Nit

- **Affected scope** [Detailed Implementation L666](../../PLAN.md#L666)
- **Discrepancy** Pending visibility lacks expected results.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Both accounts need assertions.
- **Proposed edit at L666** Only the author sees the pending row in Kartlarım. Neither account sees it in Keşfet.

### S1 · Structural · Nit

- **Affected scope** [Non-Goals L578](../../PLAN.md#L578)
- **Discrepancy** The 4C link opens the plan at the top.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Readers must locate the section manually.
- **Proposed edit at L578** Link directly to the 4C human review heading in docs/PLAN.md.

### L2 · Style · Nit

- **Affected scope** [Draft lifetime and account changes L608](../../PLAN.md#L608)
- **Discrepancy** Restoration sounds like every description is mandatory.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** The declaration determines the requirement.
- **Proposed edit at L608** Select the photo and answer the equivalence question again. Describe it only when it adds information.

### L3 · Style · Nit

- **Affected scope** [The Problem L564](../../PLAN.md#L564)
- **Discrepancy** Upload loss sounds like a current defect.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Browser uploads are planned.
- **Proposed edit at L564** If the new form clears text after a failed upload, the author could lose several paragraphs.

### A4 · Implementation readiness · Nit

- **Affected scope** [Detailed Implementation L668](../../PLAN.md#L668)
- **Discrepancy** The draft location could be misread.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Frontend and repository paths are mixed.
- **Proposed edit at L668** Refer to ./design_draft.md at repository root.

### T2 · Implementation style · Nit

- **Affected scope** [Detailed Implementation L666](../../PLAN.md#L666)
- **Discrepancy** K4–K5 implies all cases.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Filter and bookmark races and moderation extend beyond this change.
- **Proposed edit at L666** Name the K4 submission and K5 session cases individually.

### T3 · Implementation style · Nit

- **Affected scope** [Detailed Implementation L656](../../PLAN.md#L656)
- **Discrepancy** Both caches is ambiguous.
- **AI suggestion** PROPOSE FIX
- **Rationale and justification** Feed and saved use distinct keys.
- **Proposed edit at L656** Name feed and saved as in A1.
