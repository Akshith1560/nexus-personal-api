# NEXUS — Pending Changes & Next Verification Steps

## Ready on `rc/phase8-live-one-ui-stabilization` (Phase 8.1)
1. Push updated `rc/phase8-live-one-ui-stabilization` to GitHub and verify green CI on:
   - `Nexus checks`:
     - `core`: `verify.py` (`92/92` tests) + `verify-services.sh` (`55/55` service integration tests with zero HTTP 429 collisions)
     - `gateway`: `typecheck` + `vitest run` (`9/9` tests)
     - `console`: `typecheck` + `build` (`42/42`) + `run-live-e2e.sh` (all `hub.spec.ts` and `workspace.spec.ts` tests passing across `320px`–`1280px` + 12 One UI Axe theme×accent checks)
   - `Lighthouse`: `performance >= 0.95`, `cumulative-layout-shift <= 0.05`, `accessibility >= 0.98`, `best-practices >= 0.95`, `seo >= 0.95`, plus `lighthouse-reports` artifact uploaded.
2. Open PR from `rc/phase8-live-one-ui-stabilization` into `main` only after both CI workflows report 100% PASS.
3. Optional post-certification cleanup: remove unreferenced legacy `apps/console/src/app/hub.tsx` and `apps/console/src/app/ai.tsx` after merge into `main`.
