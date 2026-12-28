Status: resolved in the plan, awaiting final implementation approval

# Goldfish Review Report · 4D

**Target** [docs/PLAN.md](../../PLAN.md#4d--pilot-measurement) at `bd441b9`, lines 988–1145. Line numbers below refer to that commit.

**Result** No Blocker. Three independent reviewers reported 17 Major and 12 Nit findings, 29 in total with repeats. They reduce to 14 plan edits (R1–R14), all applied. One suggestion was not adopted.

## Method

Three fresh, read-only reviewers ran in parallel. The EGM package asks for five sequential stages. As in 4C, this is a deliberate deviation, because the plan does not change between stages. Style review and the intermediate zoom out did not run separately.

| Reviewer | Covers | Raw IDs | Time |
|---|---|---|---|
| Comprehension, plan only | Contradictions, undefined cases, evidence | C1–C9 | 62 s |
| Design and scope | SPEC §5, concurrency, privacy, size | D1–D9 | 163 s |
| Implementation readiness | Code, tests, browser flow | B1–B11 | 200 s |

The parent session checked the main claims against the code and sample data. No application test ran. PostgreSQL behavior in R2 and R4 comes from its documented rules. A check in a throwaway database did not run because Docker was stopped, so the tests in step 1 must prove it.

## Applied edits

| ID | Severity | Findings | Problem | Edit |
|---|---|---|---|---|
| R1 | Major | C2, D2 | `--confirm` compared only the total. A mistyped exclusion could start an irreversible pilot with the wrong members. | Confirm a short code of the member IDs, compared with the members being saved. |
| R2 | Major | D1, B3 | The insert returns no row for a repeat and for a refusal, so 200 and 404 could not be told apart. | A second statement looks for the stored opening. A repeat after archiving returns 200. |
| R3 | Major | C4, D3 | A lost opening without a trial leaves no trace, and conversion can move either way. | State the limit in the report and check the access log before accepting a narrow miss. |
| R4 | Nit | D5, D6, B8 | Time source and lock were unspecified. | Lock first, then `clock_timestamp()` for the start. One `now()` for checking and storing an opening. Name the foreign key wait. |
| R5 | Major | C5 | An unrepaired gap left no verdict and no place for the author's judgement. | Show the targets in every state and record the judgement with the result. |
| R6 | Major | D4, C8 | The plan wrongly claimed that answers do not reveal membership. | State that a member can infer an author's membership. Accept it, because no openings are revealed. |
| R7 | Major | B4 | The hook had no rule for early return, new reads, Strict Mode or leaving the card. | Define one opening as one mount and specify the ref, the listener and the retry. |
| R8 | Major | B1, C6 | Food has one extra page, so 7 requests were not reachable there. Photo requests would be counted, and a non-member could pass with 5. | Load extra pages in **Tümü**, exclude photos and use a member. |
| R9 | Major | B2 | New trials on shared cards could break `trials.spec.ts` and `journey.spec.ts`. | Use a card no other spec names. |
| R10 | Major | B6 | Two workers could open two pilots. | Lock `pilots` and commit the pilot, members and invitation together. |
| R11 | Major | B5, B7 | Exact times and a hidden tab had no test method. | Test boundaries in one transaction and override the visibility state. |
| R12 | Major | C7 | The evidence missed a successful start, the report states, conversion and a request that never answers. | Add each case. |
| R13 | Major | C1, D8, C3, D7, B10 | The 401 rule contradicted goal 4, and `report` did not name its pilot. | Name the exception. Report the latest pilot, or exit with an error. |
| R14 | Nit | B9, B11, C9, D9 | 422, the fixture method, closed cards and `SECURITY.md` were missing. | Add them. |

## Not adopted

**Refuse any second pilot** (part of D7). It is simpler, but one mistaken start would then block the real pilot for good. The approved rule stays: one open pilot at a time.

## Confirmed claims

- The counting rules match SPEC §5. Later archiving, closure and role changes do not affect them.
- Moving `id` and `created_at` to `Record` leaves the generated table definitions unchanged. The reviewer compared them for all seven tables. `alembic check` still has to pass in step 1.
- Exactly two existing assertions must change, both in `test_migrations.py`.
- The 5 request flow is reachable in the current components.
