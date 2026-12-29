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

// ponytail: 30 s usage cache; in-flight uploads are covered by in-memory reservations (below),
// so parallel uploads cannot overshoot. Process-local, like the rest of the locking.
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
      if (e.isDirectory()) { if (e.name !== '.trash') await walk(p) } // deleted projects do not count
      else if (e.isFile()) bytes += (await stat(p).catch(() => null))?.size ?? 0
    }
  }
  await walk(root)
  cache.set(root, { at: Date.now(), bytes })
  return bytes
}

// Bytes promised to uploads still in flight, per root. `ttl` entries (piece uploads, which may be
// abandoned) expire after 2 min without a refresh; the others are released in a finally.
const reserved = new Map<string, Map<string, { bytes: number; at: number; ttl: boolean }>>()
const reservedBy = (root: string, except?: string): number => {
  const m = reserved.get(root)
  if (!m) return 0
  let n = 0
  for (const [k, v] of m) {
    if (v.ttl && Date.now() - v.at > 120_000) { m.delete(k); continue }
    if (k !== except) n += v.bytes
  }
  return n
}

export async function checkQuota(root: string, addBytes: number, key?: string): Promise<void> {
  const { bytes: max } = limits()
  if (!max) return
  const used = await rootUsage(root)
  const total = used + reservedBy(root, key) + addBytes
  if (total > max) throw new QuotaError(`storage quota exceeded (${total} of ${max} bytes)`, max, used)
}

/** Check the quota and, atomically with the check, hold `bytes` for upload `key` until release. */
export async function reserve(root: string, key: string, bytes: number, ttl = false, alive: () => boolean = () => true): Promise<void> {
  await checkQuota(root, bytes, key)
  if (!alive()) return // the upload ended while the check was waiting: do not re-add a reservation nobody will release
  let m = reserved.get(root)
  if (!m) reserved.set(root, m = new Map())
  m.set(key, { bytes, at: Date.now(), ttl })
}

export function release(root: string, key: string): void {
  const m = reserved.get(root)
  if (m?.delete(key) && !m.size) reserved.delete(root)
}

/** Pass-through stream for a whole-file/offset upload: enforces the per-file cap (offset + bytes so far)
 *  and grows the reservation when the body is bigger than declared (no/lying content-length). */
export function meterStream(root: string, key: string, base: number, declared: number): Transform {
  let n = 0
  let dead = false
  return new Transform({
    transform(chunk, _enc, cb) {
      n += chunk.length
      try { checkFileSize(base + n) } catch (e) { return cb(e as Error) }
      if (n <= declared) return cb(null, chunk)
      reserve(root, key, n, false, () => !dead).then(() => cb(null, chunk), cb)
    },
    destroy(err, cb) { dead = true; if (err) release(root, key); cb(err) },
  })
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
