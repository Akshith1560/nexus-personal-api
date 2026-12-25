# NEXUS Console Route Inventory (Verified 2026-12-25)

All 42 Next.js 16 App Router routes compiled and verified via `pnpm --filter @nexus/console build`.

| Route | Family | Auth Required | Backend Dependency | Status |
| --- | --- | --- | --- | --- |
| `/` | Main | Public + optional key | `/health`, `/ready`, `/v1/profile/status`, `/v1/catalog/stats`, `/v1/system/metrics` | PASS |
| `/playground` | Main | Optional key | `/openapi.json` + configured backend routes | PASS |
| `/api-keys` | Main | `auth:manage` | `/v1/auth/keys` (GET/POST/DELETE) | PASS |
| `/catalog` | Main | Public read / `catalog:write` | `/v1/catalog`, `/v1/catalog/stats` | PASS |
| `/hub` | Personal Hub | `hub:read` | `/v1/system/metrics` | PASS |
| `/hub/bookmarks` | Personal Hub | `hub:read`, `hub:write` | `/v1/hub/bookmarks` | PASS |
| `/hub/notes` | Personal Hub | `hub:read`, `hub:write` | `/v1/hub/notes` | PASS |
| `/hub/notes/[id]` | Personal Hub | `hub:read`, `hub:write` | `/v1/hub/notes/{id}`, `/revisions` | PASS |
| `/hub/habits` | Personal Hub | `hub:read`, `hub:write` | `/v1/hub/habits` | PASS |
| `/hub/expenses` | Personal Hub | `hub:read`, `hub:write` | `/v1/hub/expenses`, `/summary` | PASS |
| `/hub/transfer` | Personal Hub | `hub:read`, `hub:write` | `/v1/hub/export`, `/v1/hub/import` | PASS |
| `/hub/trash` | Personal Hub | `hub:read`, `hub:write` | `/v1/hub/bookmarks?include_deleted=true`, `/restore` | PASS |
| `/ai` | AI & Automation | `ai:exec`, `system:read` | `/v1/system/metrics` | PASS |
| `/ai/playground` | AI & Automation | `ai:exec` | `/v1/ai/complete`, `/v1/ai/stream`, `/v1/prompts` | PASS |
| `/ai/models` | AI & Automation | `ai:exec` | `/v1/ai/providers` | PASS |
| `/ai/prompts` | AI & Automation | `ai:exec` | `/v1/prompts` | PASS |
| `/ai/history` | AI & Automation | `ai:exec` | `/v1/ai/runs` | PASS |
| `/ai/usage` | AI & Automation | `ai:exec` | `/v1/ai/runs` | PASS |
| `/ai/webhooks` | AI & Automation | `system:read` | `/openapi.json` (honest readiness check) | PASS |
| `/ai/agents` | AI & Automation | `ai:exec`, `system:read` | Scoped key & audit boundaries | PASS |
| `/ai/integrations` | AI & Automation | `system:read` | `/v1/system/metrics` (honest readiness check) | PASS |
| `/system` | System & Security | Public | Navigation hub | PASS |
| `/system/health` | System & Security | Public | `/health`, `/ready` | PASS |
| `/system/metrics` | System & Security | `system:read` | `/v1/system/metrics` | PASS |
| `/system/activity` | System & Security | `system:read` | `/v1/system/audit` | PASS |
| `/system/backups` | System & Security | `system:read` | `/v1/system/backup/status` | PASS |
| `/system/recovery` | System & Security | `system:read` | Verified recovery runbook | PASS |
| `/security` | System & Security | Public | Credential posture | PASS |
| `/security/sessions` | System & Security | `auth:manage` | `/v1/auth/revoke` | PASS |
| `/security/audit` | System & Security | `system:read` | `/v1/system/audit` | PASS |
| `/settings` | Settings | Public | Navigation hub | PASS |
| `/settings/profile` | Settings | `profile:write` | `/v1/profile`, `/v1/profile/status` | PASS |
| `/settings/appearance` | Settings | Public | Local One UI preferences | PASS |
| `/settings/connectivity` | Settings | Public | Runtime API origin & tab-memory key | PASS |
| `/settings/privacy` | Settings | Public | Data isolation & key clear | PASS |
| `/settings/accessibility` | Settings | Public | Contrast, motion, keyboard shortcuts | PASS |
| `/settings/about` | Settings | Public | Runtime version & invariants | PASS |
| `/docs` | Documentation | Public | Documentation hub | PASS |
| `/docs/api` | Documentation | Public | Live `/openapi.json` explorer | PASS |
| `/docs/getting-started` | Documentation | Public | Local & cloud setup guide | PASS |
| `/docs/architecture` | Documentation | Public | System layer architecture | PASS |
| `/_not-found` | Boundary | Public | 404 recovery page | PASS |

## Phase 8 Build Verification (2026-12-25)
- Verified `42/42` Next.js 16 App Router routes compile and prerender cleanly (`next build --webpack`), including dynamic `/hub/notes/[id]`.
- All Personal Hub sub-routes (`/hub/bookmarks`, `/hub/notes`, `/hub/notes/[id]`, `/hub/habits`, `/hub/expenses`, `/hub/transfer`, `/hub/trash`) now consume live `useNexus().apiBase` with zero static `demo` mock fallbacks.
