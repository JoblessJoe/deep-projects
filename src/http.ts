// Response helpers + error logging shared by routes and uploads.
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { appendFileSync, mkdirSync, statSync, renameSync } from 'node:fs'

export const parse = (request: Request) => new URL(request.url).searchParams

export function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

export function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export const LOG_FILE = join(homedir(), '.dsh', 'logs', 'deep-projects.log')
export const LOG_MAX_BYTES = 1024 * 1024

/** Log an error with route + slug context (console and ~/.dsh/logs/deep-projects.log).
 *  Never throws: logging must not turn one failure into two. */
export function logError(request: Request | null, error: unknown): void {
  try {
    let where = ''
    if (request) {
      const u = new URL(request.url)
      where = `${request.method} ${u.pathname}${u.search} `
    }
    const detail = error instanceof Error ? (error.stack ?? error.message) : String(error)
    const line = `${new Date().toISOString()} deep-projects ERROR ${where}${detail}\n`
    console.error(line.trimEnd())
    mkdirSync(dirname(LOG_FILE), { recursive: true })
    try { if (statSync(LOG_FILE).size > LOG_MAX_BYTES) renameSync(LOG_FILE, LOG_FILE + '.1') } catch { /* no log yet */ }
    appendFileSync(LOG_FILE, line)
  } catch { /* ignore */ }
}

/** Log, then answer with a JSON error. The one place route errors turn into responses. */
export function fail(request: Request | null, error: unknown, code: string, status: number): Response {
  logError(request, error)
  return json({ ok: false, code, error: describe(error) }, status)
}
