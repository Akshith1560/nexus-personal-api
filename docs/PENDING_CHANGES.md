# NEXUS — Pending Changes & Next Verification Steps

## Ready on `rc/phase8-live-one-ui-stabilization` (Phase 8.3)
1. Push updated `rc/phase8-live-one-ui-stabilization` to GitHub and verify green CI on Run #26:
   - `Nexus checks`:
     - `core`: `verify.py` (`92/92` tests) + `verify-services.sh` (`58/58` service integration tests)
     - `gateway`: `typecheck` + `vitest run` (`9/9` tests)
     - `console`: `typecheck` + `build` (`42/42`) + `run-live-e2e.sh` (verify loopback `HTTP 429` cascade is eliminated and check whether all 15+ browser tests pass)
   - `Lighthouse`: `performance >= 0.95`, `cumulative-layout-shift <= 0.05`, `accessibility >= 0.98`, `best-practices >= 0.95`, `seo >= 0.95`, plus `lighthouse-reports` artifact uploaded.
2. If any test in Run #26 still fails, download `playwright-failure-artifacts` from the Actions UI (requires GitHub login) and inspect the exact trace/error before making targeted changes.
3. Open PR from `rc/phase8-live-one-ui-stabilization` into `main` only after both CI workflows report 100% PASS.
4. Phase 9 (held until merge gate): genuine AI providers, zero-cost deployment hardening (Render/Neon/Upstash/Vercel), and removal of legacy unused `apps/console/src/app/hub.tsx` and `apps/console/src/app/ai.tsx`.
