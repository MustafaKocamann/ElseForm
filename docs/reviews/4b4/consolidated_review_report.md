# 4B.4 · Consolidated Goldfish review

Reviewed a5f2ed8 with ten fresh contexts across five stages. All assigned inputs were read. The [preflight and first review](zoom_out_report.md), [comprehension](comprehension_report.md), [critique](critic_report.md), [second review](intermediate_zoom_out_report.md) and [readiness](implementation_readiness_report.md) retain the source findings. C1–C3 follow the order of the comprehension findings.

## Traceability matrix

Raw findings retain their severity. Related items share the same remedy in the [resolution report](goldfish_review_report.md).

| ID | Reviewer | Severity | Evidence | Task |
|---|---|---|---|---|
| Z1 | Zoom out | Major | [Draft lifetime and account changes L612](../../PLAN.md#L612) | Update DESIGN.md in step 4. On a photo-only departure offer “Fotoğrafı bırak ve çık”, keep stored text and request the photo again on return. Test link navigation and reload separately. |
| I1 | Inventive catalyst | Major | [Draft lifetime and account changes L614](../../PLAN.md#L614) | Verify existing session checks for private pages. |
| C1 | Comprehension | Major | [Draft lifetime and account changes L612](../../PLAN.md#L612) | Use the photo-only action from Z1. Reserve “Taslağı bırak ve çık” for losing unsaved text or explicit discard. |
| C2 | Comprehension | Major | [Draft lifetime and account changes L610](../../PLAN.md#L610) | Warn when cleanup cannot be confirmed. An older draft can reappear in the same login. Offer discard again when storage works, advise checking Kartlarım, never auto-submit and reject mismatched tags. Test blocked write and removal followed by recovery. |
| D1 | Design | Major | [Pages and data flow L586](../../PLAN.md#L586) | Apply Z1 and test a same-login return with saved text and no File. |
| D2 | Design | Major | [Draft lifetime and account changes L614](../../PLAN.md#L614) | On persisted pages hide stale content, stop callbacks and reload for verification without deleting storage. On confirmed expiry delete the matching draft. Follow step 2 for redirects. Test valid Back, 401 and offline separately. |
| D3 | Design | Major | [Draft lifetime and account changes L612](../../PLAN.md#L612) | Apply C2 after both success and discard. Test recovery in the same and a different login. |
| L1 | Style | Major | [Goals L573](../../PLAN.md#L573) | Specify reselection after any full page load and preserve successfully stored text unless explicitly discarded. |
| R1 | Intermediate zoom out | Major | [Draft lifetime and account changes L614](../../PLAN.md#L614) | Apply D2 through the existing authenticated page read. Keep the matching draft on valid restoration. |
| R2 | Intermediate zoom out | Major | [Draft lifetime and account changes L612](../../PLAN.md#L612) | Reuse one Dialog with the two distinct confirmation labels from Z1 and C1. Include the failed cleanup warning from C2. |
| A1 | Implementation readiness | Major | [Detailed Implementation L656](../../PLAN.md#L656) | Use ['mine'] with pages [firstPage] and pageParams [null]. Keep author rows out of ['cards', filter] and ['saved']. Assert one initial read. Test private pagination with a changed cookie and delayed broadcast. The existing CSRF header must yield 401 without appending rows. |
| A2 | Implementation readiness | Major | [Detailed Implementation L658](../../PLAN.md#L658) | Use sessionStorage key elseform.card-draft.v1. Store version 1, tag and string fields category, title, difference, materials, steps and minutes. Derive tag server-side as lowercase hex SHA-256 of UTF-8 'elseform.card-draft.v1:' plus the login CSRF value. Reject malformed or mismatched records before rendering. Test reload and same-account re-login. |
| A3 | Implementation readiness | Major | [Detailed Implementation L658](../../PLAN.md#L658) | Hide the page on pagehide for cached navigation. Reload on persisted pageshow. On an inconclusive network failure, show only retry, leave storage intact and never hydrate stale content. Test offline restoration separately from confirmed 401 cleanup and redirect under D2. |
| T1 | Implementation style | Major | [Detailed Implementation L666](../../PLAN.md#L666) | Only the author sees the row in Kartlarım and can load the photo. Direct pending detail returns 404 for both accounts. A second account gets no row and a 404 for the private photo. |
| B1 | Codebase details | Major | [Detailed Implementation L656](../../PLAN.md#L656) | Update trial-form.test.tsx and card-access.test.tsx mock responses in step 1 with null photo, photo_alt and photo_equivalent. Keep interaction tests in step 3. |
| B2 | Codebase details | Major | [Detailed Implementation L656](../../PLAN.md#L656) | Verify existing session checks for private pages. |
| B3 | Codebase details | Major | [Detailed Implementation L660](../../PLAN.md#L660) | Use the same comparison for 409 and uncertain retries. Include normalized fields, declaration, description, File, route and target. Test photo-only changes after conflict and whitespace edits after lost responses. |
| Z2 | Zoom out | Nit | [Goals L568](../../PLAN.md#L568) | Limit K4 to submission, confirmation and pending visibility. |
| Z3 | Zoom out | Nit | [Pages and data flow L602](../../PLAN.md#L602) | Follow SavedList loading and retry behavior with an author-only key and rendering. Skip visiblePage. |
| I2 | Inventive catalyst | Nit | [Detailed Implementation L660](../../PLAN.md#L660) | Compare normalized fields, endpoint, target and File on resubmission. Keep the UUID for the same submission after whitespace edits and test a lost confirmation. |
| C3 | Comprehension | Nit | [Detailed Implementation L666](../../PLAN.md#L666) | Only the author sees the pending row in Kartlarım. Neither account sees it in Keşfet. |
| S1 | Structural | Nit | [Non-Goals L578](../../PLAN.md#L578) | Link directly to the 4C human review heading in docs/PLAN.md. |
| L2 | Style | Nit | [Draft lifetime and account changes L608](../../PLAN.md#L608) | Select the photo and answer the equivalence question again. Describe it only when it adds information. |
| L3 | Style | Nit | [The Problem L564](../../PLAN.md#L564) | If the new form clears text after a failed upload, the author could lose several paragraphs. |
| A4 | Implementation readiness | Nit | [Detailed Implementation L668](../../PLAN.md#L668) | Refer to ./design_draft.md at repository root. |
| T2 | Implementation style | Nit | [Detailed Implementation L666](../../PLAN.md#L666) | Name the K4 submission and K5 session cases individually. |
| T3 | Implementation style | Nit | [Detailed Implementation L656](../../PLAN.md#L656) | Name feed and saved as in A1. |
