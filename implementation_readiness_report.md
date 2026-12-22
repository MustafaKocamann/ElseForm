# 9 · Implementation readiness

Target design_draft.md lines 118–152. R denotes readiness, K codebase details and T style.

- R1 · Major · Detailed Implementation L127. Step 2 introduces HTTP tests before their endpoint exists. The new response fields also require the mapper in step 3.
- R2 · Nit · Detailed Implementation L138. Reauthentication after recreation is unspecified. The persistence harness consumes a single invitation.
- K1 · Major · Detailed Implementation L136. Real successful writes cannot run on Windows. The Linux file publisher has no Windows fallback. A1 covers this without a second storage implementation.
- K2 · Major · Detailed Implementation L128. The response schema can break intermediate commits. Nullable fields without defaults are still required in the current Pydantic model.
- K3 · Major · Detailed Implementation L133. The existing JSON OpenAPI operation is omitted. routers/trials.py currently declares only 422 explicitly. Both write operations need the documented headers and status codes.
- T1 · Major · Verification plan L148. Standalone Alembic could run against an unintended database. The pytest fixture does not configure a subsequent shell process. backend/app/config.py defaults to the application database.
- T2 · Nit · Detailed Implementation L127. The two retry orders are implicit. The matrix defines cross-route behavior.
- T3 · Nit · Verification plan L149. Missing Docker fails the test instead of skipping it. The persistence harness asserts Docker exists.
- T4 · Nit · Verification plan L150. The audit item lacks an identifier. Same advisory as C4.
