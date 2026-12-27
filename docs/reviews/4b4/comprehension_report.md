**What this proposes**

Authors can submit a card with one photo and track its status in Kartlarım. Readers can add an optional photo to a trial. The browser restores card text within a verified login, warns about unsaved work and reuses the same request ID when retrying an unchanged submission.

**How the existing system works, per this document**

The browser currently submits text trials only. The API already supports card submissions, private author listings and photo trials. Because there is no session-only GET, the new pages use the private listing to verify login.

**Findings**

- **Major · Lines 573, 610, 612, 664.** With functioning text storage and a selected photo, leaving triggers a warning. The only described confirmation discards the draft. Clarify whether confirming photo loss preserves saved text for the promised navigation recovery, and test that path separately from blocked storage.
- **Major · Lines 574, 610, 612.** If a previous snapshot exists and both writing and removal fail, a discarded or submitted draft could reappear when storage recovers. Specify what the author sees and what cleanup guarantee remains possible.
- **Nit · Lines 570, 574, 666.** “Verify pending visibility from both accounts” leaves the expected results implicit. State that only the author sees the pending card in Kartlarım and neither account sees it in Keşfet.

Read `comprehension.md` first, then `docs/PLAN.md` lines 552–651 and 652–671 only. No external definitions or links verified.
