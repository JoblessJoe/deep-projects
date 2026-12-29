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

export class BodyTooLargeError extends Error { constructor() { super('request body too large') } }

/** Read a JSON body of at most `maxBytes` (content-length checked first, then the bytes actually read).
 *  Malformed JSON -> {} (callers validate fields); too big -> BodyTooLargeError (dispatch answers 413). */
export async function readJson(request: Request, maxBytes = 64 * 1024): Promise<any> {
  if (Number(request.headers.get('content-length')) > maxBytes) throw new BodyTooLargeError()
  const reader = request.body?.getReader()
  const chunks: Uint8Array[] = []
  let n = 0
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    n += value.length
    if (n > maxBytes) { void reader.cancel().catch(() => {}); throw new BodyTooLargeError() }
    chunks.push(value)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {} } catch { return {} }
}

export function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export const LOG_FILE = join(homedir(), '.dsh', 'logs', 'deep-projects.log')
export const LOG_MAX_BYTES = 1024 * 1024

/** Append a line, rotating to <file>.1 past 1 MB. Throws on I/O failure (callers swallow). */
export function appendRotating(file: string, line: string): void {
  mkdirSync(dirname(file), { recursive: true })
  try { if (statSync(file).size > LOG_MAX_BYTES) renameSync(file, file + '.1') } catch { /* no log yet */ }
  appendFileSync(file, line)
}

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
    appendRotating(LOG_FILE, line)
  } catch { /* ignore */ }
}

/** Log, then answer with a JSON error. The one place route errors turn into responses. */
export function fail(request: Request | null, error: unknown, code: string, status: number): Response {
  logError(request, error)
  return json({ ok: false, code, error: describe(error) }, status)
}
