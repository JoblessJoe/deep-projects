// Whole-file upload in one request, or in ?offset= chunks for proxies that cap request size.
import { createWriteStream } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { rename, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fail, json, parse } from '../http/index.js'
import {
  QuotaError, capStream, checkFileSize, checkQuota, invalidateUsage, limits, meterStream, quotaResponse, release, reserve,
} from '../quota/index.js'
import { unpackZip } from './unpackZip.js'

/** Chunked mode (?offset=&total=): the client sends big files in pieces
 *  (proxies like Cloudflare cap one request at ~100 MB) into a hidden
 *  .part file; a piece at the wrong offset gets 409 + the real size so
 *  the client can resume. No offset = whole file in one request. */
export async function streamedFileUpload(request: Request, root: string, name: string, parts: string[], dest: string): Promise<Response> {
  if (!request.body) return json({ ok: false, code: 'badBody', error: 'empty body' }, 400)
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
      const mismatch = await checkChunkOffset(tmp, offset, total)
      if (mismatch) return mismatch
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

/** Validates ?offset/?total and that the hidden .part file is exactly `offset` bytes long. */
async function checkChunkOffset(tmp: string, offset: number, total: number): Promise<Response | null> {
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(total) || total < 0) {
    return json({ ok: false, code: 'badBody', error: 'bad offset/total' }, 400)
  }
  const have = offset === 0 ? 0 : await stat(tmp).then(st => st.size, () => -1)
  if (have !== offset) return json({ ok: false, code: 'offsetMismatch', size: Math.max(have, 0), error: 'offset mismatch' }, 409)
  return null
}
