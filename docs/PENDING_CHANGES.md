# NEXUS — Pending Changes & Next Verification Steps

## Ready on `rc/phase8-live-one-ui-stabilization`
1. Push `rc/phase8-live-one-ui-stabilization` to GitHub and verify green CI on:
   - `Nexus checks` (`core` + `verify-services.sh`, `gateway`, `console` + `run-live-e2e.sh`)
   - `Lighthouse` (`performance >= 0.95`, `cumulative-layout-shift <= 0.05`, `accessibility >= 0.98`, `best-practices >= 0.95`, `seo >= 0.95`)
2. Open PR from `rc/phase8-live-one-ui-stabilization` into `main` only after both CI workflows report PASS.
3. Optional post-certification cleanup: remove unreferenced legacy `apps/console/src/app/hub.tsx` and `apps/console/src/app/ai.tsx` after CI confirms all App Router suites pass.
