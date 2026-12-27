# 4B.4 initial review

## Input preflight

Verified 20 readable text files, no images or attachments. Target `docs/PLAN.md` lines 552–671. Feature 552–651. Implementation 652–671. The reading list below uses repository-relative paths.

- `.github/workflows/ci.yml`
- `backend/app/schemas.py`
- `DESIGN.md`
- `docs/client/client_architecture_spec.md`
- `docs/CODE_STANDARDS.md`
- `docs/design/PRODUCT_DESIGN_SPEC.md`
- `docs/INTENT.md`
- `docs/SPEC.md`
- `docs/TECH_STACK.md`
- `docs/TESTING.md`
- `frontend/app/providers.tsx`
- `frontend/components/cards/CardPreview.tsx`
- `frontend/components/layout/AppShell.tsx`
- `frontend/components/trials/TrialForm.tsx`
- `frontend/lib/api.ts`
- `frontend/lib/session.ts`
- `frontend/lib/types.ts`
- `frontend/package.json`
- `SECURITY.md`

## Stage 5 · a5f2ed8

Both independent reviewers confirmed the assigned reads.

### Zoom out

- Z1 Major (586, 608–614, 668). DESIGN.md line 393 promises photo retention on return. Full page navigation destroys the File. Align the promise, distinguish stored text from explicit discard and test navigation and reload separately.
- Z2 Nit (568, 578, 666). Limit K4 to submission and pending visibility. Moderation and archiving belong to 4C.
- Z3 Nit (602, 664). Follow SavedList pagination and retry conventions while keeping author rows separate from public filtering.

### Inventive catalyst

- I1 Major (614, 656, 658, 664). A delayed broadcast could allow a switched cookie to mix private pages. Compare the response session header before accepting rows, define missing or rotated header behavior and test delayed broadcast. This adds a dependency on the response header.
- I2 Nit (626, 660). Clearing a snapshot on every edit risks duplicate submissions after whitespace-only edits. Compare normalized fields, route, target and File at submit time. Retaining the File longer costs memory.
