# NEXUS Limitations-to-Strength Register (2026-12-25)

| ID | Affected Component | Severity | Root Cause | Status | Resolution / Next Action |
| --- | --- | --- | --- | --- | --- |
| LIM-001 | `apps/console/src/lib/env.ts` | Critical | `NEXT_PUBLIC_DEMO_MODE` defaulted to `"true"` | RESOLVED | Defaulted to `"false"`; added honest Setup Required & Disconnected banners |
| LIM-002 | `apps/console/src/app/page.tsx` | High | Single-page `useState` tabs broke URLs, deep links, back/forward | RESOLVED | Replaced with 42 real Next.js 16 App Router pages |
| LIM-003 | `apps/console/src/app/page.tsx` | Medium | `<Command /> K` rendered unwanted `K` badge in header | RESOLVED | Removed `K` element completely; replaced with balanced Search + Quick Controls + Settings |
| LIM-004 | `apps/console/src/app/ai.tsx` | High | Sent `prompt_slug` instead of `template_slug` and scope `ai:invoke` instead of `ai:exec` | RESOLVED | Fixed payload contract and scopes in `/ai/playground` and `/api-keys` |
| LIM-005 | `apps/console/src/app/sculpture.tsx` | Medium | Muddy double-torus-knot lacked silhouette clarity, offscreen pause, and disposal | RESOLVED | Replaced with 3 distinct interlocking beveled loops + `IntersectionObserver` pause + WebGL disposal + crisp SVG fallback |
| LIM-006 | `apps/core` Webhooks | Medium | Transactional outbox & encrypted HMAC signing secret storage not yet built | PENDING (Priority 3) | Tracked cleanly on `/ai/webhooks` via live OpenAPI inspection |
| LIM-007 | `apps/console` E2E Browsers | Medium | Playwright browser binaries unavailable in sandbox VM | BLOCKED (local/CI) | Updated `workspace.spec.ts`; run locally or via GitHub Actions CI |
| LIM-008 | Live Cloud Hosting | Medium | No Vercel/Render/Neon tokens in sandbox; requires owner auth | BLOCKED (owner auth) | Push branch to GitHub to trigger Vercel preview & Render deploy with `NEXT_PUBLIC_API_URL` |
