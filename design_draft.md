# 4B.3 · Deneme fotoğrafı

- **Author** Mustafa Kocaman
- **Status** Draft · High EGM · Elephant · Overview and goals pending review
- **Date** 2026-12-22

## Overview

Someone who tries a published card may want to show a result that is hard to describe in a short note. [Phase 4B.3](docs/PLAN.md#L254) lets them attach one optional photo to that attempt. People who can read the card can see the result alongside the corresponding note, including when they load older attempts.

## The Problem

The [trial endpoint](backend/app/routers/trials.py) accepts a result, a note and a request ID. The [model](backend/app/models.py) already has a photo key, but the [response](backend/app/schemas.py) carries no photo information. The [retry check](backend/app/services/trials.py) compares only the card, result and note. A changed photo could therefore be mistaken for a retry of the original submission.

The [client specification](docs/client/client_architecture_spec.md#L85) also describes a summary alongside the saved trial. The [current client](frontend/lib/api.ts#L88) expects the trial directly. Changing that response shape would put existing submissions at risk.

## Goals

1. Keep the result and note mandatory. Accept existing photo-free JSON requests, preserve the direct trial response and keep older records readable.
2. Return consistent photo information on submission, in the first five trials and on later pages. For a photo that adds information beyond the text, require a description of up to 350 characters. Require none for a trial without a photo.
3. Check the card, trial and current access together on every photo read. A mismatched card or loss of access must prevent retrieval even with a previously valid URL. Keep storage keys and file digests private.
4. For the same user and request ID, an identical retry leaves one trial and at most one permanent photo. A filename change alone is harmless. Adding, removing or changing photo bytes, including embedded metadata, returns 409 on an otherwise valid retry. A new request ID allows a [separate attempt](docs/SPEC.md#L21).
5. Reject invalid uploads without publishing a partial result. After an uncertain write, a retry must preserve any committed photo and avoid duplicating the trial.

## Non-Goals

Photo selection, removal before submission, draft recovery and browser presentation belong to 4B.4. This phase excludes editing saved trials, changing publication rules, adding a summary envelope, and sending photos to agents or analytics.
