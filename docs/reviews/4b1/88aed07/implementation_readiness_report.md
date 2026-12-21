# 4B.1 · Implementation readiness

Stage 9 · [PLAN](../../../PLAN.md) 238–290 at 88aed07. All three reviewers confirmed the assigned reads. Readiness and code reviewers applied the implementation standard. Installed Starlette internals were inaccessible to the code reviewer. No assertion about automatic handle closure is assumed.

| ID | Severity | New Finding |
|---|---|---|
| R9a, B9d | Major | Önerilen servis sınırı, step 3 and F5. A key without references could belong to a different in-flight transaction. Require proof of creation and protect that other file even after collision and rollback. |
| R9b, B9c | Major | Okuma and F3. [Current GET](../../../../backend/app/routers/cards.py) returns FileResponse by path. Define I/O errors before headers and handle disposal on success, failure or disconnect. |
| R9c, B9b | Major | Kalıcılık. [Compose](../../../../compose.yaml) publishes fixed ports. The [image](../../../../backend/Dockerfile) excludes tests. Specify caller, session and port setup. |
| B9a | Major | Steps 1–3 and Kalıcılık. Identify file ownership including the persistence test. The later general list partially covers this. |
| R9d | Nit | Step 3 and F4. Define the exact temporary name grammar and protect similar unmanaged names. |
| T9a | Major | F2 expects HTTP bodies for upload failures before those routes exist. Split service, current GET and future POST checks. |
| T9b | Nit | Okuma. Legacy regular files remain readable. Incidental link acceptance must end. |
| T9c | Nit | Manuel bakım and F5. Specify the rollback caller's lock mode. |
