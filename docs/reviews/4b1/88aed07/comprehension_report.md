**What this proposes**

4B.1 introduces a shared backend service that validates photos, converts them to WebP, stores them privately and serves authorized reads. Writers coordinate with manual cleanup through PostgreSQL locks. Later packages add upload endpoints, retry handling and forms.

**How the existing system works, per this document**

Cards require a photo key, while trials allow an empty key. The card route checks session and publication status but can follow links inside the storage root. Trial submission accepts JSON, and card creation has no endpoint yet.

**Major — Lines 233–236, 244, 285**

The schema migration must precede 4B.2–3 writes, but no package owns it. The F5 fixture asks for a successful sequential retry without explaining whether it compares the original digest, which the existing schema cannot store. Specify the 4B.1 fixture’s comparison and expected result, and assign the migration to a package.

**Major — Lines 245, 255, 281**

The draft calls existing in-root link behavior a compatibility constraint, then requires rejecting every symbolic link. Clarify whether any existing records depend on links and what must happen before rollout if they do.

**Nit — Lines 249, 263–265, 285**

“Same lock” in the rollback fixture could mean either shared writer mode or exclusive maintenance mode. Specify which mode `discard_unbound` requires and who acquires it.

Read `comprehension.md` first, then only `PLAN.md` lines 202–237 and 238–290. No edits.
