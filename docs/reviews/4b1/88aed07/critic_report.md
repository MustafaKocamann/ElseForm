# 4B.1 · Feature review

Stage 7 · [PLAN](../../../PLAN.md) 202–237 at 88aed07. Three fresh reviewers read their roles and the baseline. Design and structure applied the feature standard.

| ID | Severity | Evidence and disposition |
|---|---|---|
| D7a | Major | New Finding · Decisions 1 and Ölçüm. At 1600 px a valid 10000 × 1 input requires a fractional 0.16 px edge. Specify rounding and minimum one pixel. Test both orientations. |
| D7b, S7 | Major | Partially Resolved · Decisions 1, 3 and 4. Prior D4 and S1 lack an output comparison. The technical section already discusses maintenance alternatives and Tekrar gönderimi excludes output equality. |
| D7c, E7a | Major | New Finding · Onaylanan PoC kararları conflicts with STATUS, SPEC §4, data rules 41–49, DESIGN 422 and product D4. Distinguish later schema work, approved policy and pending implementation. |
| D7d | Nit | New Finding · Onaylı kurallar and Tekrar gönderimi. Limit removal advice to definite failure. Preserve identical payload and ID after uncertain delivery per DESIGN 411. |
| E7b | Nit | New Finding · Ölçüm should explicitly say one upload and two concurrent uploads. |
| E7c | Nit | New Finding · Tekrar gönderimi should distinguish a retry from a revised submission after rejection, which uses a new ID. |
