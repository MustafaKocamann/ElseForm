# 7 · Critic review

Target design_draft.md 1–117. Independent design, structure and prose reviewers.

- D1 · Design · Major · 60, 71, 75, 82. GA-02 may evict a visible target if a hidden source causes 404 on UUID reuse. Use opaque 409 for a different card after authorizing the target. Test both routes.
- D2 · Design · Major · 46, 52, 71. Reject NUL in photo_alt before storage. The current card check runs outside parse. Test 422 without writes.
- D3 · Design · Major · 44–48. The image semaphore starts after buffering. Bound concurrent request bodies before reading and release capacity on slow uploads and disconnects.
- S1 · Structure · Nit · 9, 15, 22. Markdown line anchors can fail in rendered views. Use section headings.
- P1 · Style · Major · 54. Explicitly suspend both write routes on rollback if the older writer ignores photo identity.
- P2 · Style · Nit · 15, 92. Replace “at risk” with the client and schema consequences.
- P3 · Style · Nit · 20, 46. Define the author's equivalence declaration alongside the conditional description.
- P4 · Style · Nit · 62, 67. Name discard_unbound failures and define is_owner by author equality.
