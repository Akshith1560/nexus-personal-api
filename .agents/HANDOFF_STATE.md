# NEXUS Handoff State (Updated 2026-12-25)

- **Active Branch**: `feat/live-one-ui-complete` (branched from `origin/docs/add-security-policy` `180221b`, containing `origin/main` `59270fa`, `origin/feat/samsung-ui-production-ready` `b21282a`, and `SECURITY.md`).
- **Design System Invariant**: Samsung One UI-inspired original NEXUS identity (`DESIGN.md`).
- **Live-First Status**: `NEXT_PUBLIC_DEMO_MODE` defaults to `"false"`. All 42 Next.js App Router routes built and verified with zero TypeScript errors.
- **Backend Verification**: 77/77 pytest passed; `packages/contracts/openapi.json` synchronized.
- **Next Immediate Step**: Apply the cumulative ZIP/patch locally on Windows PowerShell 5.1, push `feat/live-one-ui-complete` to GitHub, verify CI + Playwright screenshots, and configure `NEXT_PUBLIC_API_URL` on Vercel for live production connectivity.

## Priority 2/3 Checkpoint (2026-12-25)
- Branch: `feat/priority-2-3-webhooks-redis-gateway` (based on `feat/live-one-ui-complete` `cd72d8d`)
- Transactional webhook outbox: `webhooks.secret_ciphertext` (HKDF-SHA256 + Encrypt-then-MAC `v1:`), HMAC-SHA256 delivery signing (`X-Nexus-Signature-256`), Alembic migration `9b2e4d1a7c3f`, SSRF registration & socket-level dispatch guard, local `aiohttp.web` receiver tests.
- Redis atomic primitives: Lua sliding-window `rate_limit_hit` + `SET NX EX` durable cross-instance `Replay` idempotency + extended `infra/scripts/verify-services.sh`.
- Edge gateway: `apps/gateway` typed Hono proxy (`src/config.ts`, `src/headers.ts`, `src/contract.ts`, `src/app.ts`, `src/index.ts`, `wrangler.toml`) with strict header allowlist stripping, SSE streaming, RFC 9457 errors, and 44-path / 64-operation OpenAPI contract parity (`6/6` Vitest + `tsc --noEmit` 0 errors).
- Core verification: `84 passed`, `94%` coverage, `ruff` + `mypy --strict` (41 files) clean.
