# Security and data handling

Use GitHub private vulnerability reporting if enabled. Otherwise contact the repository owner privately. Keep credentials, raw logs and personal exports out of issues.

- Generate independent random server secrets. Keep the master key for bootstrap and issue narrowly scoped keys. Rotate compromised credentials and revoke affected sessions. A JWT secret change invalidates existing access tokens. A webhook signing key change requires re-registering destinations.
- Leave external AI and outbound delivery disabled until you trust the recipients. External models receive resolved prompt content. AI run records contain usage metadata. Idempotent replies can contain sensitive output. Treat Redis as private infrastructure.
- Only expose HTTPS. Avoid credentials in URLs. Set exact allowed origins. Browser session storage is readable by scripts on that origin. Use memory for administrator access. Disable access logs that capture query strings.
- Webhook consumers must verify X-Nexus-Signature against the exact payload bytes with HMAC-SHA256 and the one-time signing secret. For inbound actions send X-Hub-Signature-256 with sha256= followed by the hex digest, or X-Webhook-Secret over TLS. Use a unique Idempotency-Key for retries. The signature alone has no timestamp freshness check.
- POST /v1/system/backup returns plaintext application data. Verify X-Backup-Checksum against SHA-256 of the exact body and X-Backup-Signature against HMAC-SHA256 using BACKUP_SECRET when configured. Encrypt before storage. The export omits credentials, webhook configuration and deliveries, audit and usage records. Keep encrypted database backups and test restores separately.
- Rate limits and latency measurements are process-local. Configure upstream traffic controls before scaling. Review generated deploy settings, scheduled workflows, database retention and provider quotas before exposing personal data.
