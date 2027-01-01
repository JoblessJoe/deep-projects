// Piece / chunked / whole-file knowledge uploads.
import { join, dirname, basename } from 'node:path'
import { createWriteStream } from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { open, readFile, writeFile, rename, rm, stat, truncate } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { listProjects, validKnowledgeName, assertInsideKnowledge } from './projects/index.js'
import { json, fail, parse } from './http.js'
import { QuotaError, quotaResponse, limits, checkQuota, checkFileSize, capStream, invalidateUsage, reserve, release, meterStream } from './quota.js'

// --- piece upload (parallel, out of order, resumable) -----------------------
// A big file arrives as fixed-size pieces (?idx=) written at idx*chunk into a
// hidden .parts-<name> file; .parts-<name>.json records which pieces landed
// (and the file's size/piece size/mtime, so a changed file never mixes with an
// old attempt). ?status=1 lists received pieces (resume), ?finish=1 verifies
// all are there, renames into place and unpacks zips.
// ponytail: in-process lock only; fine for one dsh server per projects root.
const partLocks = new Map<string, Promise<unknown>>()
export function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (partLocks.get(key) ?? Promise.resolve()).then(fn)
  const tail = run.then(() => undefined, () => undefined)
  partLocks.set(key, tail)
  void tail.then(() => { if (partLocks.get(key) === tail) partLocks.delete(key) })
  return run
}

// Active piece uploads, for the dock: lets any tab (or a reloaded page) see an upload it didn't start.
// `root` scopes the dock: per-user scoping must never show one user's uploads to another.
export const activeParts = new Map<string, { slug: string; name: string; got: number; n: number; total: number; chunk: number; at: number; root: string }>()

/** Drop dock entries that got no data for 90 s (abandoned uploads). Called on every upload call and on /uploads. */
export function pruneParts(): void {
  const now = Date.now()
  for (const [k, v] of activeParts) if (now - v.at > 90_000) activeParts.delete(k)
}

const part0 = (dest: string) => join(dirname(dest), `.parts-${basename(dest)}`)
type PartMap = { total: number; chunk: number; v: string; got: number[] }

export async function pieceUpload(request: Request, dest: string, q: URLSearchParams, slug: string, name: string, root: string): Promise<Response> {
  const bad = (error: string) => json({ ok: false, code: 'badBody', error }, 400)
  const total = Number(q.get('total'))
  const chunk = Number(q.get('chunk'))
  const v = q.get('v') ?? ''
  if (!Number.isInteger(total) || total < 1 || !Number.isInteger(chunk) || chunk < 1 || chunk > 256 * 1024 * 1024) {
    return bad('bad total/chunk')
  }
  const pieceMax = limits().pieceBytes
  if (pieceMax && chunk > pieceMax) return bad(`chunk too large (max ${pieceMax})`)
  // reject before any file is created; bytes of an earlier attempt are already counted in usage
  // status / finish-only calls add no bytes (a retried finish must not be charged twice)
  const finishOnly = q.get('finish') !== null && q.get('idx') === null
  if (!finishOnly) checkFileSize(total)
  pruneParts()
  const part = part0(dest)
  // hold the not-yet-written rest of the file against the quota (other uploads see it); expires if abandoned
  if (q.get('idx') !== null) await reserve(root, part, Math.max(0, total - await stat(part).then(s => s.size, () => 0)), true)
  const n = Math.ceil(total / chunk)
  const mapFile = part + '.json'
  // valid map or a fresh one (stale data from a different file is dropped); call inside the lock
  const ensure = async (): Promise<PartMap> => {
    try {
      const m = JSON.parse(await readFile(mapFile, 'utf8')) as PartMap
      if (m.total === total && m.chunk === chunk && m.v === v && Array.isArray(m.got)) return m
    } catch { /* none yet */ }
    await rm(part, { force: true })
    const m: PartMap = { total, chunk, v, got: [] }
    await writeFile(mapFile, JSON.stringify(m))
    return m
  }

  if (q.get('status') !== null) return json({ ok: true, got: (await withLock(part, ensure)).got })

  const idxRaw = q.get('idx')
  if (idxRaw !== null) {
    const idx = Number(idxRaw)
    if (!Number.isInteger(idx) || idx < 0 || idx >= n) return bad('bad idx')
    if (!request.body) return bad('empty body')
    const expected = Math.min(chunk, total - idx * chunk)
    await withLock(part, async () => { await ensure(); await (await open(part, 'a')).close() })
    const ws = createWriteStream(part, { flags: 'r+', start: idx * chunk })
    await pipeline(Readable.fromWeb(request.body as any), capStream(expected, 'piece'), ws)
    invalidateUsage(root)
    // 408 = the client retries the piece
    if (ws.bytesWritten !== expected) {
      return json({ ok: false, code: 'shortPiece', error: `piece ${idx}: ${ws.bytesWritten} of ${expected} bytes` }, 408)
    }
    await withLock(part, async () => {
      const m = await ensure()
      if (!m.got.includes(idx)) m.got.push(idx)
      await writeFile(mapFile, JSON.stringify(m))
      activeParts.set(part, { slug, name, got: m.got.length, n, total, chunk, at: Date.now(), root })
    })
  }

  if (q.get('finish') !== null) {
    const early = await withLock(part, async (): Promise<Response | null> => {
      if (!(await stat(mapFile).then(() => true, () => false))) {
        // map gone = already finished (a retry after a lost response)
        const ok = (await stat(dest).then(s => s.size === total, () => false)) ||
          (/\.zip$/i.test(dest) && await stat(dest.slice(0, -4)).then(s => s.isDirectory(), () => false))
        return ok ? json({ ok: true, done: true }) : json({ ok: false, code: 'incomplete', error: 'nothing to finish' }, 409)
      }
      const m = await ensure()
      if (new Set(m.got).size !== n) {
        return json({ ok: false, code: 'incomplete', got: m.got, error: `${m.got.length}/${n} pieces arrived` }, 409)
      }
      activeParts.delete(part)
      await truncate(part, total)
      await rename(part, dest)
      await rm(mapFile, { force: true })
      release(root, part)
      return null
    })
    if (early) return early
    if (/\.zip$/i.test(dest)) await unpackZip(dest, root)
    return json({ ok: true, done: true })
  }
  return json({ ok: true, done: false })
}

/** Unpack <name>.zip into <name>/ and drop the archive. The unpacked size is checked against the
 *  quota first, and on any failure the archive and partial output are removed (a retried finish must
 *  not report success for a zip that was never unpacked). */
async function unpackZip(dest: string, root: string): Promise<void> {
  const { execFile } = await import('node:child_process')
  const { promisify } = await import('node:util')
  const run = promisify(execFile)
  const out = dest.slice(0, -4)
  try {
    const { stdout } = await run('python3', ['-c', 'import sys,zipfile;print(sum(i.file_size for i in zipfile.ZipFile(sys.argv[1]).infolist()))', dest])
    const unpacked = Number(stdout.trim())
    if (!Number.isFinite(unpacked)) throw new Error('cannot read zip')
    checkFileSize(unpacked)
    await checkQuota(root, unpacked - (await stat(dest)).size)
    await run('python3', ['-m', 'zipfile', '-e', dest, out])
  } catch (e) {
    await rm(out, { recursive: true, force: true })
    throw e
  } finally {
    await rm(dest, { force: true })
    invalidateUsage(root)
  }
}

/** Knowledge-upload handler (after slug guard): whole file, ?offset= chunks, or ?chunk= pieces. */
export async function knowledgeUpload(request: Request, root: string): Promise<Response> {
    // name may be a relative path (folder upload): every segment must be a plain name
    const name = (parse(request).get('name') ?? '').trim()
    const parts = name.split('/')
    if (!validKnowledgeName(name)) {
      return json({ ok: false, code: 'badName', error: 'invalid file name' }, 400)
    }
    if (!(await listProjects(root)).some(r => r.slug === parse(request).get('slug'))) {
      return json({ ok: false, code: 'notFound', error: 'no such project' }, 404)
    }
    const { mkdir } = await import('node:fs/promises')
    const destDir = join(root, parse(request).get('slug')!, 'knowledge')
    const dest = join(destDir, ...parts)
    await mkdir(dirname(dest), { recursive: true })
    try { await assertInsideKnowledge(root, parse(request).get('slug')!, dirname(dest)) } catch { return json({ ok: false, code: 'badName', error: 'invalid file name' }, 400) }
    if (parse(request).get('chunk') !== null) {
      try { return await pieceUpload(request, dest, parse(request), parse(request).get('slug')!, name, root) } catch (error) { return error instanceof QuotaError ? quotaResponse(error) : fail(request, error, 'uploadFailed', 500) } finally { invalidateUsage(root) }
    }
    if (!request.body) return json({ ok: false, code: 'badBody', error: 'empty body' }, 400)
    // Chunked mode (?offset=&total=): the client sends big files in pieces
    // (proxies like Cloudflare cap one request at ~100 MB) into a hidden
    // .part file; a piece at the wrong offset gets 409 + the real size so
    // the client can resume. No offset = whole file in one request.
    const q = parse(request)
    const chunked = q.get('offset') !== null
    const offset = Number(q.get('offset') ?? 0)
    const total = Number(q.get('total') ?? 0)
    const key = randomUUID()
    const tmp = chunked
      ? join(dirname(dest), `.part-${createHash('sha1').update(name).digest('hex').slice(0, 10)}-${parts[parts.length - 1]}`)
      : join(dirname(dest), `.upload-${randomUUID()}`)
    try {
      const lim = limits()
      const declared = Number(request.headers.get('content-length') ?? 0)
      if (lim.pieceBytes && declared > lim.pieceBytes) return json({ ok: false, code: 'badBody', error: `body too large (max ${lim.pieceBytes})` }, 400)
      if (chunked) checkFileSize(total)
      checkFileSize(chunked ? offset + declared : declared)
      await reserve(root, key, declared)
      if (chunked) {
        if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(total) || total < 0) {
          return json({ ok: false, code: 'badBody', error: 'bad offset/total' }, 400)
        }
        const have = offset === 0 ? 0 : await stat(tmp).then(st => st.size, () => -1)
        if (have !== offset) return json({ ok: false, code: 'offsetMismatch', size: Math.max(have, 0), error: 'offset mismatch' }, 409)
      }
      await pipeline(Readable.fromWeb(request.body as any), meterStream(root, key, chunked ? offset : 0, declared), capStream(lim.pieceBytes, 'body'), createWriteStream(tmp, { flags: chunked && offset > 0 ? 'a' : 'w' }))
      invalidateUsage(root); release(root, key)
      if (chunked) {
        const size = (await stat(tmp)).size
        if (size < total) return json({ ok: true, name, done: false, size })
      }
      // the body may have been bigger than declared / another upload may have raced: re-measure, drop if over
      try { await checkQuota(root, 0) } catch (e) { await rm(tmp, { force: true }); throw e }
      await rename(tmp, dest)
      // zip: unpack next to itself into <name>/ and drop the archive, so agents and search see real files
      if (/\.zip$/i.test(dest)) await unpackZip(dest, root)
    } catch (error) {
      // chunked: keep the .part so the client can resume; whole-file: drop it
      if (!chunked) await rm(tmp, { force: true })
      if (error instanceof QuotaError) return quotaResponse(error)
      return fail(request, error, 'uploadFailed', 500)
    } finally {
      release(root, key)
      invalidateUsage(root)
    }
    return json({ ok: true, name, done: true })
}
