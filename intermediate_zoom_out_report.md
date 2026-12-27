# 8 · Intermediate zoom out

Target design_draft.md in full and reports 5–7. Fresh reviewer audit.

- A1 · Major · Detailed Implementation 127, 136–138. Successful real writes require Linux fcntl and RENAME_NOREPLACE. Seed trial rows and WebP fixtures on Windows as in test_card_creation.py. Verify successful upload, detail and history together in Compose.
- C2 clarification. The published card uses FOR SHARE and storage writers hold shared advisory locks. Same-card writers can reach the proposed barrier.
- D2 and P1 clarification. Lines 129 and 152 already cover NUL and write suspension. Align the earlier text and add a negative test.
