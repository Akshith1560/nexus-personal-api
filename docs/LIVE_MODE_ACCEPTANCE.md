# Live Mode Acceptance Report (2026-12-25)

## Root Causes of Original Demo-Mode Behavior
1. `apps/console/src/lib/env.ts` defaulted `NEXT_PUBLIC_DEMO_MODE` to `"true"` whenever unset, causing production builds to silently boot in simulated demo mode.
2. `apps/console/src/app/page.tsx` initialized `health` to `"Simulated"`, `latency` to `"12 ms"`, and `items` to 3 hardcoded entries (`Portal`, `Arrival`, `The Hobbit`).
3. The entire console was implemented as a single `page.tsx` with React `useState` tabs (`tab === 0..5`), so clicking navigation never updated the URL, broke browser back/forward, and caused direct links to 404.
4. `apps/console/src/app/page.tsx` rendered `<Command /> K` in the upper-right header, creating the unwanted visible `K` element.
5. `apps/console/src/app/ai.tsx` sent `prompt_slug` alongside `prompt`, conflicting with FastAPI's `template_slug` / `require_single_source` validation, and requested invalid scope `ai:invoke` instead of `ai:exec`.

## Verified Remediation
- `env.ts` now defaults `NEXT_PUBLIC_DEMO_MODE` to `"false"`.
- Zero hardcoded catalog counts, simulated latencies, or fake health badges remain in production views.
- Missing `NEXT_PUBLIC_API_URL` displays an honest **Live backend setup required** banner pointing to `/settings/connectivity`.
- Unreachable backend displays **Backend disconnected** with a Retry button.
- Backend `/v1/ai/providers` and `/v1/ai/complete` explicitly expose `is_mock: true` for test-provider runs and `503 AI provider not configured` when `AI_PROVIDER=disabled`.
