# Stage 9 · 4B.4

Readiness, codebase and style reviewers confirmed the detailed range and 19 sources. Readiness and codebase reviewers also confirmed the implementation standard.

- **A1 Major** · L656 · The two excluded caches are unnamed. The author list still needs first-page hydration.
- **A2 Major** · L658 · The storage record and login tag are underspecified. An account identifier alone survives a new login.
- **A3 Major** · L658 · The persisted-page check lacks a failure path. An unsuccessful check must keep old content hidden.
- **A4 Nit** · L668 · The draft location could be misread. Frontend and repository paths are mixed.
- **T1 Major** · L666 · The other account's expected photo access is unclear. The photo is private while the card is pending.
- **T2 Nit** · L666 · K4–K5 implies all cases. Filter and bookmark races and moderation extend beyond this change.
- **T3 Nit** · L656 · Both caches is ambiguous. Feed and saved use distinct keys.
- **B1 Major** · L656 · Typed mock trials omit nullable photo fields. The first commit can fail TypeScript before step 3.
- **B2 Major** · L656 · A response identity check is missing from pagination. Broadcast delivery may lag a successful response.
- **B3 Major** · L660 · Conflict checks currently compare only note and outcome. Changing only a photo must unblock a distinct submission.
