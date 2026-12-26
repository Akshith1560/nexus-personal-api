# Tool routing for Nexus

Discovery snapshot at af63360. The full operator-specific inventory stays outside this public repository. Registration alone does not establish authorization or network access.

| Work | Route and evidence | Fallback |
|---|---|---|
| Repository and checks | GitHub connector available. git and gh verified main, runs, deployments, issues and PRs | git log and local checks |
| Runtime | Cloud Environment status, cloud runtime guidance and shell | Codespaces bootstrap |
| Schema | Alembic, SQLAlchemy and temporary SQLite verified | No Neon-specific connector detected. Use ephemeral PostgreSQL for parity before any live connection |
| Browser | Playwright and Axe via console tests, Chromium installed, browser control registered | Reduced-motion screenshots |
| Documentation | Context7 registered | Repository locks and installed CLI help |
| Models | Nemotron routing skill and Bridge credential-free probe returned HTTP 200 | No inference or private model server required |
| Hosting | Vercel skills available. No Render-specific tool verified | Check GitHub deployments and use local builds |
| Monitoring | No dedicated Datadog tool detected | Sanitized application logs and CI |
| Continuity | .agents/skills/nexus-verify/SKILL.md | python infra/scripts/verify.py |

For optional private MCP servers obtain the operator-approved endpoint first. Configure only in the user's private client config. Example for an approved HTTPS service in Codex TOML, replacing the example URL before use.

```toml
[mcp_servers.nexus_docs]
url = "https://example.invalid/mcp"
bearer_token_env_var = "NEXUS_DOCS_MCP_TOKEN"
```

No such endpoint is required by Nexus. Do not add credentials or personal connector inventories to git.

2026-12-26 evidence includes GitHub Actions, local Chromium, Docker, Hono and simulated provider transports. External AI, live webhook delivery and provider hosting remain unverified.
