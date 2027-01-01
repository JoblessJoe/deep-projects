import { json } from '../http/index.js'

export class QuotaError extends Error {
  code = 'quotaExceeded'
  constructor(msg: string, public limit: number, public used: number) { super(msg) }
}

/** The one JSON shape for a quota rejection (HTTP 413). */
export const quotaResponse = (e: QuotaError) =>
  json({ ok: false, code: e.code, error: e.message, limit: e.limit, used: e.used }, 413)
