# 5 · Initial zoom out

Target design_draft.md at 61c85cf, full text. Independent fresh contexts zoom and catalyst.

- Z1 · Nit · Zoom out · Detailed Implementation step 3. Parameterize backend/app/routers/cards.py upload_schema so the trial and card upload contracts do not drift.
- Z2 · Nit · Zoom out · Transaction and retries step 3. rollback_photo already rolls back and cleans up. Avoid a second rollback. JSON needs only db.rollback().
- Z3 · Major · Inventive catalyst · Reads and errors. Streaming may hold a database connection until a slow client finishes. The request-scoped session in backend/app/auth.py stays open and PhotoResponse closes only the file. Copy the selected key and end the read transaction before opening the file. Test pool release with a paused stream.
