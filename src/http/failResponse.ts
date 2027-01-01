import { describe, json } from './responses.js'
import { logError } from './errorLog.js'

/** Log, then answer with a JSON error. The one place route errors turn into responses. */
export function fail(request: Request | null, error: unknown, code: string, status: number): Response {
  logError(request, error)
  return json({ ok: false, code, error: describe(error) }, status)
}
