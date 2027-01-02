---
name: nexus-verify
description: Verify Nexus core changes with isolated SQLite databases and compare hosted CI with the checked-out commit.
---

From the repository root run git status -sb and git rev-parse HEAD. Preserve unrelated edits. Use Node.js 24, Python 3.11+ and uv. Run node infra/scripts/verify.mts. The migration test creates its own temporary database. Never run a downgrade against an inherited DATABASE_URL. Check git diff --check. Run gh run list --commit followed by the full commit hash and compare both workflows. Record local and hosted results separately. Treat missing hosted results as pending.
