import { apiUrl } from '../api/hostApi.js'
import { sendWithXhr } from './sendWithXhr.js'
import { UPLOAD_MAX_PARALLELISM, UPLOAD_MAX_TRIES, UPLOAD_PIECE_BYTES, UPLOAD_START_PARALLELISM } from './uploadConstants.js'
import { emitUploadChange, emitUploadProgress, uploadRefreshers } from './uploadStore.js'
import type { UploadBatch } from './uploadTypes.js'

export const sleepMs = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

/** One pass over every 'wait' job of the batch. Never throws; failures land on the job. */
export async function runUploadBatch(b: UploadBatch): Promise<void> {
  const jobs = b.jobs
  const rt: Array<{ done: number; inflight: Map<number, number>; remaining: number; failed: boolean }> = []
  let target = UPLOAD_START_PARALLELISM
  let streak = 0
  let active = 0
  let exhausted = false
  let cursor = 0
  let queue: Array<[number, number]> = []

  const pieces = (j: number): number => Math.ceil(jobs[j].size / UPLOAD_PIECE_BYTES)
  const url = (j: number, extra: string): string =>
    apiUrl('knowledge-upload?slug=' + encodeURIComponent(b.slug) + '&name=' + encodeURIComponent(jobs[j].path) +
      '&total=' + jobs[j].size + '&chunk=' + UPLOAD_PIECE_BYTES + '&v=' + jobs[j].file.lastModified + extra)
  const upd = (j: number): void => {
    const r = rt[j]
    let s = r.done
    for (const n of r.inflight.values()) s += n
    jobs[j].sent = Math.min(s, jobs[j].size)
    emitUploadProgress()
  }
  const fail = (j: number, e: unknown): void => {
    jobs[j].state = 'err'
    jobs[j].err = (e as Error)?.message || 'failed'
    if (rt[j]) rt[j].failed = true
    emitUploadChange()
  }
  const done = (j: number): void => {
    jobs[j].state = 'done'
    jobs[j].sent = jobs[j].size
    emitUploadChange()
    uploadRefreshers.get(b.slug)?.() // show each file as soon as it lands
  }
  const onOk = (): void => { if (++streak >= target * 2 && target < UPLOAD_MAX_PARALLELISM) { target++; streak = 0; spawn() } }
  const onBad = (): void => { target = Math.max(1, target >> 1); streak = 0 }

  /** One request with retries. 4xx (except 408/429) is final; everything else backs off and retries. */
  const call = async (j: number, extra: string, body: Blob | null, onProg: (n: number) => void = () => {}): Promise<any> => {
    for (let fails = 0; ; ) {
      if (b.cancel) throw new Error('cancelled')
      try {
        const r = await sendWithXhr(url(j, extra), body, onProg, b.live)
        if (r.json?.ok) return r.json
        const err = Object.assign(new Error(r.json?.error || 'HTTP ' + r.status), {
          fatal: r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429,
        })
        throw err
      } catch (e) {
        if ((e as any).fatal || b.cancel || ++fails >= UPLOAD_MAX_TRIES) throw e
        onBad()
        await sleepMs(Math.min(1000 * 2 ** fails, 15000) * (0.5 + Math.random()))
      }
    }
  }

  /** Ask the server what it already has (resume), then list the pieces still to send. */
  const plan = async (j: number): Promise<number[]> => {
    const job = jobs[j]
    job.state = 'up'; job.err = undefined; job.sent = 0; emitUploadChange()
    const n = pieces(j)
    let got: number[] = []
    if (n > 1) {
      try { got = (await call(j, '&status=1', null)).got ?? [] } catch (e) { fail(j, e); return [] }
    }
    const have = new Set(got)
    let doneBytes = 0
    for (const i of have) doneBytes += Math.min(UPLOAD_PIECE_BYTES, job.size - i * UPLOAD_PIECE_BYTES)
    rt[j] = { done: doneBytes, inflight: new Map(), remaining: n - have.size, failed: false }
    upd(j)
    if (rt[j].remaining === 0) {
      try { await call(j, '&finish=1', null); done(j) } catch (e) { fail(j, e) }
      return []
    }
    return Array.from({ length: n }, (_, i) => i).filter(i => !have.has(i))
  }

  const piece = async (j: number, idx: number): Promise<void> => {
    const r = rt[j]
    if (r.failed) return
    const start = idx * UPLOAD_PIECE_BYTES
    const end = Math.min(start + UPLOAD_PIECE_BYTES, jobs[j].size)
    const single = pieces(j) === 1
    try {
      await call(j, '&idx=' + idx + (single ? '&finish=1' : ''), jobs[j].file.slice(start, end), (x) => { r.inflight.set(idx, x); upd(j) })
      r.inflight.delete(idx); r.done += end - start; upd(j); onOk()
      if (single) done(j)
      else if (--r.remaining === 0) { await call(j, '&finish=1', null); done(j) }
    } catch (e) {
      r.inflight.delete(idx)
      fail(j, e)
    }
  }

  // Hand out pieces one at a time; moving to the next file asks the server about it (serialised).
  let chain: Promise<unknown> = Promise.resolve()
  const take = (): Promise<[number, number] | null> => {
    const p = chain.then(async (): Promise<[number, number] | null> => {
      while (!queue.length) {
        if (b.cancel || cursor >= jobs.length) return null
        const j = cursor++
        if (jobs[j].state !== 'wait') continue
        queue = (await plan(j)).map(i => [j, i] as [number, number])
      }
      return queue.shift()!
    })
    chain = p.catch(() => null)
    return p
  }

  let finishAll: () => void = () => {}
  const worker = async (): Promise<void> => {
    try {
      while (active <= target) {
        const t = await take()
        if (!t) { exhausted = true; break }
        await piece(t[0], t[1])
      }
    } finally {
      active--
      if (exhausted && active === 0) finishAll()
      else spawn()
    }
  }
  function spawn(): void { while (!exhausted && active < target) { active++; void worker() } }
  await new Promise<void>((resolve) => { finishAll = resolve; spawn() })
}
