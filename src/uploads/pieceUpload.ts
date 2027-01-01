// Piece upload (parallel, out of order, resumable).
// A big file arrives as fixed-size pieces (?idx=) written at idx*chunk into a
// hidden .parts-<name> file; .parts-<name>.json records which pieces landed
// (and the file's size/piece size/mtime, so a changed file never mixes with an
// old attempt). ?status=1 lists received pieces (resume), ?finish=1 verifies
// all are there, renames into place and unpacks zips.
import { createWriteStream } from 'node:fs'
import { open, readFile, rename, rm, stat, truncate, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { json } from '../http/index.js'
import { capStream, checkFileSize, invalidateUsage, limits, release, reserve } from '../quota/index.js'
import { activeParts, pruneParts } from './activeUploads.js'
import { unpackZip } from './unpackZip.js'
import { withLock } from './uploadLock.js'

const partFileFor = (dest: string) => join(dirname(dest), `.parts-${basename(dest)}`)
type PartMap = { total: number; chunk: number; v: string; got: number[] }

/** Everything one piece-upload call knows about the file being assembled. */
type PieceUpload = {
  request: Request
  q: URLSearchParams
  dest: string
  part: string
  mapFile: string
  slug: string
  name: string
  root: string
  total: number
  chunk: number
  v: string
  pieceCount: number
}

const badBody = (error: string) => json({ ok: false, code: 'badBody', error }, 400)

export async function pieceUpload(request: Request, dest: string, q: URLSearchParams, slug: string, name: string, root: string): Promise<Response> {
  const total = Number(q.get('total'))
  const chunk = Number(q.get('chunk'))
  const v = q.get('v') ?? ''
  const invalid = await validatePieceRequest(q, total, chunk, root, partFileFor(dest))
  if (invalid) return invalid
  const part = partFileFor(dest)
  const upload: PieceUpload = {
    request, q, dest, part, mapFile: part + '.json', slug, name, root, total, chunk, v, pieceCount: Math.ceil(total / chunk),
  }

  if (q.get('status') !== null) return json({ ok: true, got: (await withLock(part, () => ensurePartMap(upload))).got })

  if (q.get('idx') !== null) {
    const failed = await receivePiece(upload, Number(q.get('idx')))
    if (failed) return failed
  }
  if (q.get('finish') !== null) return finishPieces(upload)
  return json({ ok: true, done: false })
}

/** Size/chunk limits, quota check and reservation; returns an error response or null. */
async function validatePieceRequest(q: URLSearchParams, total: number, chunk: number, root: string, part: string): Promise<Response | null> {
  if (!Number.isInteger(total) || total < 1 || !Number.isInteger(chunk) || chunk < 1 || chunk > 256 * 1024 * 1024) {
    return badBody('bad total/chunk')
  }
  const pieceMax = limits().pieceBytes
  if (pieceMax && chunk > pieceMax) return badBody(`chunk too large (max ${pieceMax})`)
  // reject before any file is created; bytes of an earlier attempt are already counted in usage
  // status / finish-only calls add no bytes (a retried finish must not be charged twice)
  const finishOnly = q.get('finish') !== null && q.get('idx') === null
  if (!finishOnly) checkFileSize(total)
  pruneParts()
  // hold the not-yet-written rest of the file against the quota (other uploads see it); expires if abandoned
  if (q.get('idx') !== null) await reserve(root, part, Math.max(0, total - await stat(part).then(s => s.size, () => 0)), true)
  return null
}

/** Valid piece map or a fresh one (stale data from a different file is dropped); call inside the lock. */
async function ensurePartMap(u: PieceUpload): Promise<PartMap> {
  try {
    const m = JSON.parse(await readFile(u.mapFile, 'utf8')) as PartMap
    if (m.total === u.total && m.chunk === u.chunk && m.v === u.v && Array.isArray(m.got)) return m
  } catch { /* none yet */ }
  await rm(u.part, { force: true })
  const m: PartMap = { total: u.total, chunk: u.chunk, v: u.v, got: [] }
  await writeFile(u.mapFile, JSON.stringify(m))
  return m
}

/** Write one piece at its offset and record it; returns an error response or null. */
async function receivePiece(u: PieceUpload, idx: number): Promise<Response | null> {
  if (!Number.isInteger(idx) || idx < 0 || idx >= u.pieceCount) return badBody('bad idx')
  if (!u.request.body) return badBody('empty body')
  const expected = Math.min(u.chunk, u.total - idx * u.chunk)
  await withLock(u.part, async () => { await ensurePartMap(u); await (await open(u.part, 'a')).close() })
  const ws = createWriteStream(u.part, { flags: 'r+', start: idx * u.chunk })
  await pipeline(Readable.fromWeb(u.request.body as any), capStream(expected, 'piece'), ws)
  invalidateUsage(u.root)
  // 408 = the client retries the piece
  if (ws.bytesWritten !== expected) {
    return json({ ok: false, code: 'shortPiece', error: `piece ${idx}: ${ws.bytesWritten} of ${expected} bytes` }, 408)
  }
  await withLock(u.part, async () => {
    const m = await ensurePartMap(u)
    if (!m.got.includes(idx)) m.got.push(idx)
    await writeFile(u.mapFile, JSON.stringify(m))
    activeParts.set(u.part, { slug: u.slug, name: u.name, got: m.got.length, n: u.pieceCount, total: u.total, chunk: u.chunk, at: Date.now(), root: u.root })
  })
  return null
}

/** ?finish=1: verify every piece arrived, move the file into place, unpack zips. */
async function finishPieces(u: PieceUpload): Promise<Response> {
  const early = await withLock(u.part, (): Promise<Response | null> => assemblePieces(u))
  if (early) return early
  if (/\.zip$/i.test(u.dest)) await unpackZip(u.dest, u.root)
  return json({ ok: true, done: true })
}

async function assemblePieces(u: PieceUpload): Promise<Response | null> {
  if (!(await stat(u.mapFile).then(() => true, () => false))) {
    // map gone = already finished (a retry after a lost response)
    const ok = (await stat(u.dest).then(s => s.size === u.total, () => false)) ||
      (/\.zip$/i.test(u.dest) && await stat(u.dest.slice(0, -4)).then(s => s.isDirectory(), () => false))
    return ok ? json({ ok: true, done: true }) : json({ ok: false, code: 'incomplete', error: 'nothing to finish' }, 409)
  }
  const m = await ensurePartMap(u)
  if (new Set(m.got).size !== u.pieceCount) {
    return json({ ok: false, code: 'incomplete', got: m.got, error: `${m.got.length}/${u.pieceCount} pieces arrived` }, 409)
  }
  activeParts.delete(u.part)
  await truncate(u.part, u.total)
  await rename(u.part, u.dest)
  await rm(u.mapFile, { force: true })
  release(u.root, u.part)
  return null
}
