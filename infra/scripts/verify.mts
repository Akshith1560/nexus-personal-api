// Keep core checks isolated from any configured development or hosted database.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const core = fileURLToPath(new URL('../../apps/core/', import.meta.url))
const checks = [
  ['ruff', 'check'],
  ['ruff', 'format', '--check'],
  ['mypy', 'src'],
  ['pytest', '-q', '--cov=nexus_core'],
] as const

const directory = mkdtempSync(join(tmpdir(), 'nexus-checks-'))
try {
  const database = join(directory, 'test.db').split(sep).join('/')
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: 'sqlite+aiosqlite:///' + database,
    STORAGE_MODE: 'memory',
    CACHE_MODE: 'memory',
    AI_PROVIDER: 'mock',
    RATE_LIMIT_RPM: '120',
    CORS_ORIGINS: '[]',
  }
  for (const args of checks) {
    execFileSync('uv', ['run', '--locked', ...args], { cwd: core, env, stdio: 'inherit' })
  }
} finally {
  rmSync(directory, { recursive: true })
}
