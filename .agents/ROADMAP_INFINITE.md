# Nexus execution order


Checkpoint v0.3.0 implements product phases 7–10. Stage 5 still needs a full Compose rehearsal and an approved external rollout. See [handoff](../ANTIGRAVITY_HANDOFF.md).
The orchestration stages below wrap the product phases in CODEX_PROMPT.md. Each row has a $0 incremental budget. Scores give user impact, architectural leverage and rollout risk on a 1–5 scale. Lower risk is better. Work top to bottom. Revert isolated commits or disable new features if a gate fails. Never downgrade a deployed database as a routine rollback.

## Now (V1.0)

| Stage and priority | Target and outcome | Scores | Exit evidence |
|---|---|---|---|
| 1 P0 | apps/core and infra/scripts • distinguish liveness from dependency health, protect logs and test migrations | 5/5/1 | Hosted checks passed at 126b17c |
| 1 P0 | apps/core/src/nexus_core/middleware and auth • centralize authorization before every replay, test revocation and scope changes | 5/5/3 | Local tests cover expiry, revocation, scope loss, JWT rotation and busy slots |
| 1 P1 | packages/contracts • export OpenAPI 3.1 deterministically and validate paths and envelopes | 4/5/1 | Local schema parity passed, including raw resume and SVG exceptions |
| 1 P1 | apps/core/tests and .github/workflows • disposable Postgres and Redis parity, restore fixtures, Windows and Linux checks | 5/5/2 | CRUD, concurrent rotation, TTL and restore evidence on isolated services |
| 1 P1 | apps/console and infra • measure cold starts, confirm CORS, credential handling and free provider terms | 5/4/2 | Green CI, reviewed dependency and secret hygiene, approved staging health and rollback drill before release |

## Next (V1.1–V1.5)

| Stage | Target and outcome | Scores | Exit evidence |
|---|---|---|---|
| 2 | apps/core/src/nexus_core/modules/hub and apps/console • original phase 6, private bookmarks then note revisions, habit logs, integer expenses and bulk transfer | 5/5/3 | Each feature defaults off until scope, validation, export round trip and mobile E2E checks pass |
| 3 | apps/console • keyboard, slow network, optical fallbacks, power and motion settings | 4/3/2 | Cross-browser visual checks, nine Axe combinations, no layout shift and existing Lighthouse thresholds |

## Future (V2.0)

| Stage | Target and outcome | Scores | Exit evidence |
|---|---|---|---|
| 4 | apps/core and packages/contracts • original phase 7, mock-first AI, scoped tools, signed delivery queue and system routes | 4/5/4 | Offline eval fixtures, bounded retries, consent for external destinations, no paid fallback |
| 4 | apps/gateway • original phase 8, typed Hono proxy and schema parity | 4/4/3 | Standalone and proxy behavior match under auth, rate and error tests |
| 5 | infra and apps/console • complete original phases 9–10, local metrics and synthetic probes, backup restore drills | 5/5/3 | Measured recovery time, redacted telemetry, tested rollback and approved deployment |

## Horizon (∞)

Stage 6 repeats one measured change at a time (3/4/1). Review aggregate failures and user feedback, record a baseline, prototype behind a disabled flag, compare against the baseline, then retire or promote. Update this file, the changelog and handoff. Defer voice, retrieval and spatial extensions until a measured need and a free private execution path exist.

Explicit approval is required for live migrations, external publication beyond authorized repository pushes, provider provisioning, DNS, production secrets and rollback changes. No card or paid fallback.
