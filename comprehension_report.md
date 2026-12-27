**What this proposes**

A signed-in user may attach one optional image to a trial on a published card. A separate upload route validates the image and text, then shares retry handling with the existing JSON route. Readers retrieve the processed WebP through a URL that checks current access. The rollout adds nullable metadata first, then releases reads and writes together.

**How the existing system works, per this document**

The client submits a result, note and request ID as JSON and expects the saved trial directly. Trials already have a photo key, but responses omit it and retries compare only the card, result and note. Existing image services prepare WebP files and track stored references.

- C1 · Major · Lines 20, 46, 128. photo_equivalent lacks an explicit definition. Readers must infer what the photo is equivalent to and who makes that judgment. State whether true means the note alone conveys all information in the image, and whether a supplied description is retained when true.
- C2 · Major · Lines 60–62, 137. The race test places a barrier before insert after taking the card lock. If the lock serializes writers for the same card, the second request cannot reach the barrier. Specify the lock behavior and separate same-card serialization tests from cross-card insert races.
- C3 · Nit · Lines 54, 67, 124. Historical rows with a key and no metadata appear to return a URL with two null fields. Give one explicit response example and verify it after migration so readers can distinguish that state from a photo-free trial.
- C4 · Nit · Line 150. “Previously reported Pillow advisory” has no identifier or link. A new maintainer cannot tell which finding to recheck.
