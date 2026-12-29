// Per-root quotas and upload caps (multi-user segment 2). Limits come from env, read at call
// time; 0 = unlimited (default), so unscoped installs behave as before.
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { Transform } from 'node:stream'
import { json } from './http.js'
import { userRoot } from './scope.js'

const num = (k: string, d: number) => { const n = Number(process.env[k]); return Number.isFinite(n) && n >= 0 && process.env[k] ? n : d }
export const limits = () => ({
  bytes: num('DSH_PROJECTS_QUOTA_BYTES', 0),
  projects: num('DSH_PROJECTS_MAX_PROJECTS', 0),
  fileBytes: num('DSH_PROJECTS_MAX_FILE_BYTES', 0),
  // default cap only when per-user scoping is on, so single-user installs behave as before
  pieceBytes: num('DSH_PROJECTS_MAX_PIECE_BYTES', userRoot() !== '' ? 16 * 1024 * 1024 : 0),
})

export class QuotaError extends Error {
  code = 'quotaExceeded'
  constructor(msg: string, public limit: number, public used: number) { super(msg) }
}

/** The one JSON shape for a quota rejection (HTTP 413). */
export const quotaResponse = (e: QuotaError) =>
  json({ ok: false, code: e.code, error: e.message, limit: e.limit, used: e.used }, 413)

// ponytail: 30 s cache + check-then-write; parallel uploads can overshoot by a request or two.
const cache = new Map<string, { at: number; bytes: number }>()
export const invalidateUsage = (root: string) => void cache.delete(root)

/** Total bytes of every file under root (knowledge, notes, .parts-*; symlinks ignored). */
export async function rootUsage(root: string): Promise<number> {
  const hit = cache.get(root)
  if (hit && Date.now() - hit.at < 30_000) return hit.bytes
  let bytes = 0
  const walk = async (dir: string): Promise<void> => {
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const p = join(dir, e.name)
      if (e.isDirectory()) await walk(p)
      else if (e.isFile()) bytes += (await stat(p).catch(() => null))?.size ?? 0
    }
  }
  await walk(root)
  cache.set(root, { at: Date.now(), bytes })
  return bytes
}

export async function checkQuota(root: string, addBytes: number): Promise<void> {
  const { bytes: max } = limits()
  if (!max) return
  const used = await rootUsage(root)
  if (used + addBytes > max) throw new QuotaError(`storage quota exceeded (${used + addBytes} of ${max} bytes)`, max, used)
}

/** One declared file size against the per-file cap. */
export function checkFileSize(size: number): void {
  const { fileBytes: max } = limits()
  if (max && size > max) throw new QuotaError(`file too large (${size} bytes, max ${max})`, max, size)
}

export function checkProjectCount(count: number): void {
  const { projects: max } = limits()
  if (max && count >= max) throw new QuotaError(`project limit reached (max ${max})`, max, count)
}

/** Pass-through stream that fails once more than `max` bytes went by (0 = no cap). */
export function capStream(max: number, what = 'upload'): Transform {
  let n = 0
  return new Transform({
    transform(chunk, _enc, cb) {
      n += chunk.length
      cb(max && n > max ? new QuotaError(`${what} exceeds ${max} bytes`, max, n) : null, chunk)
    },
  })
}

/** Usage block for /list. bytes is only measured when a byte quota is on (the walk costs). */
export async function usageInfo(root: string, projects: number) {
  const l = limits()
  return { bytes: l.bytes ? await rootUsage(root) : null, projects, limits: l }
}
