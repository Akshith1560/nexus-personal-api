# NEXUS Handoff State

- **Active Branch**: `rc/phase8-live-one-ui-stabilization`
- **Prior Verified Checkpoint**: `215478d1583d039c4b1199127ed5f229554b9bb1`
- **Authoritative CI Evidence**:
  - Run #23 (`00a6a31`): `core` **PASS** (92/92 unit, 58/58 Postgres/Redis), `gateway` **PASS** (9/9), `Lighthouse` **PASS** (`1,821,683 bytes` artifact), `console` **FAIL** (`run-live-e2e.sh`: 9 PASS, 6 FAIL).
  - Run #24 (`215478d`): `core` **PASS**, `gateway` **PASS**, `Lighthouse` **PASS** (`1,995,353 bytes` artifact), `console` **FAIL** (`run-live-e2e.sh`; uploaded `playwright-failure-artifacts` `29,876 bytes`, ID `17865288211`).
- **Phase 8.2 Source Fixes Applied**:
  - `apps/console/src/lib/nexus-context.tsx`: Added `refreshSeqRef` guard so stale `/health` probes never overwrite newer connection state.
  - `apps/console/src/app/settings/connectivity/page.tsx`: Synced `urlDraft`/`keyDraft` on hydration/clear, added explicit `id`/`htmlFor`, URL protocol validation, and `role="status"`.
  - `apps/console/src/app/hub/notes/[id]/page.tsx`: Added explicit loading state, `beforeunload` dirty guard, `Restore to editor` revision button, and explicit `id`/`htmlFor` labels.
  - `apps/console/src/app/expenses.tsx`: Parallelized list + summary fetch (`Promise.all`) and added `role="region"`, `aria-label`, and `data-currency` to currency summary cards.
  - `apps/console/tests/hub.spec.ts`: Added explicit note-editor visibility wait, revision-restore assertion, and semantic currency summary region assertions.
- **Stable Main**: `59270fa` (untouched until all mandatory CI gates pass).
- **Phase 9 Status**: Held per Chapter 16 until Run #25 `console` job passes 100%.
