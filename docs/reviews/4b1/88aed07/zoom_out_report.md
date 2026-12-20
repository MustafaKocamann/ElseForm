# 4B.1 · Initial architecture review

Stage 5 · [PLAN](../../../PLAN.md) at 88aed07. Both independent reviewers read their roles, the full plan and relevant baseline material. The architecture reviewer applied the zoom-out standard. Both considered Z1–Z3 and C1–C2 addressed in principle.

| ID | Severity | New Finding |
|---|---|---|
| Z5 | Major | PLAN, Onaylanan PoC kararları and Veri conflict with [SPEC §4](../../../SPEC.md) and [data rules §49](../../../data/architecture_spec.md#L49). Distinguish the approved limits and transient digest from future columns. |
| Z6 | Nit | PLAN, Kalıcılık assumes free ports and a test caller. [Compose](../../../../compose.yaml) fixes ports and the [image](../../../../backend/Dockerfile) excludes tests. Use isolated db and api with a caller fed via stdin. |
| C5 | Major | PLAN, Manuel bakım and F4. If the database drops the lock after reference lookup, a scan using that stale list could delete a later writer's file. Freeze candidate names first, then query references, stop on error and inject disconnects during F4. This uses memory and can defer cleanup by one run. |

The catalyst identified a way to keep reads available without relying solely on timely detection of connection loss.
