# Security Policy

## Supported Versions

Security fixes are maintained for the active `main` branch and the current production-readiness release branch (`feat/samsung-ui-production-ready`).

| Branch / Version | Supported |
| --- | --- |
| `main` | Yes |
| `feat/samsung-ui-production-ready` | Yes |
| Older handoff snapshots | No |

## Scope

In-scope components include:

- FastAPI core API (`apps/core`) — authentication, API keys, rate limiting, idempotency replay, and Personal Hub data isolation
- Next.js web console (`apps/console`) — session handling, headers, and client-side data boundaries
- Deployment configurations (`apps/core/Dockerfile`, `render.yaml`, `apps/console/vercel.json`)

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for suspected security vulnerabilities.

1. Use GitHub's private **Security Advisories** feature (`Security` -> `Advisories` -> `Report a vulnerability`) on `Akshith1560/nexus-personal-api`.
2. Include reproduction steps, affected endpoints or files, impact assessment, and any suggested remediation.
3. Expect an initial acknowledgment within 72 hours and coordinated disclosure once a fix is verified.
