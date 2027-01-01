import { apiUrl } from '../api/hostApi.js'
import { sendWithXhr } from './sendWithXhr.js'
import { UPLOAD_MAX_PARALLELISM, UPLOAD_MAX_TRIES, UPLOAD_PIECE_BYTES, UPLOAD_START_PARALLELISM } from './uploadConstants.js'
import { emitUploadChange, emitUploadProgress, uploadRefreshers } from './uploadStore.js'
import type { UploadBatch } from './uploadTypes.js'

const sleepMs = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

/** Per-file bookkeeping while its pieces are in flight. */
type PieceProgress = { done: number; inflight: Map<number, number>; remaining: number; failed: boolean }
/** [job index, piece index] */
type PieceRef = [number, number]

/**
 * One pass over every 'wait' job of a batch: files go up as pieces, several at once
 * (adaptive: +1 after a clean streak, halved on a failure). Never throws; failures land on the job.
 */
export class BatchUploader {
  private readonly jobs: UploadBatch['jobs']
  private readonly progress: PieceProgress[] = []
  private target = UPLOAD_START_PARALLELISM
  private streak = 0
  private active = 0
  private exhausted = false
  private cursor = 0
  private queue: PieceRef[] = []
  private chain: Promise<unknown> = Promise.resolve()
  private finishAll: () => void = () => {}

  constructor(private readonly batch: UploadBatch) {
    this.jobs = batch.jobs
  }

  async run(): Promise<void> {
    await new Promise<void>((resolve) => { this.finishAll = resolve; this.spawn() })
  }

  private pieceCount(job: number): number {
    return Math.ceil(this.jobs[job].size / UPLOAD_PIECE_BYTES)
  }

  private urlFor(job: number, extra: string): string {
    return apiUrl('knowledge-upload?slug=' + encodeURIComponent(this.batch.slug) + '&name=' + encodeURIComponent(this.jobs[job].path) +
      '&total=' + this.jobs[job].size + '&chunk=' + UPLOAD_PIECE_BYTES + '&v=' + this.jobs[job].file.lastModified + extra)
  }

  private updateSent(job: number): void {
    const progress = this.progress[job]
    let sent = progress.done
    for (const n of progress.inflight.values()) sent += n
    this.jobs[job].sent = Math.min(sent, this.jobs[job].size)
    emitUploadProgress()
  }

  private failJob(job: number, error: unknown): void {
    this.jobs[job].state = 'err'
    this.jobs[job].err = (error as Error)?.message || 'failed'
    if (this.progress[job]) this.progress[job].failed = true
    emitUploadChange()
  }

  private finishJob(job: number): void {
    this.jobs[job].state = 'done'
    this.jobs[job].sent = this.jobs[job].size
    emitUploadChange()
    uploadRefreshers.get(this.batch.slug)?.() // show each file as soon as it lands
  }

  private onPieceOk(): void {
    if (++this.streak >= this.target * 2 && this.target < UPLOAD_MAX_PARALLELISM) { this.target++; this.streak = 0; this.spawn() }
  }

  private onPieceFailed(): void {
    this.target = Math.max(1, this.target >> 1)
    this.streak = 0
  }

  /** One request with retries. 4xx (except 408/429) is final; everything else backs off and retries. */
  private async request(job: number, extra: string, body: Blob | null, onProgress: (n: number) => void = () => {}): Promise<any> {
    for (let fails = 0; ; ) {
      if (this.batch.cancel) throw new Error('cancelled')
      try {
        const r = await sendWithXhr(this.urlFor(job, extra), body, onProgress, this.batch.live)
        if (r.json?.ok) return r.json
        const err = Object.assign(new Error(r.json?.error || 'HTTP ' + r.status), {
          fatal: r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429,
        })
        throw err
      } catch (e) {
        if ((e as any).fatal || this.batch.cancel || ++fails >= UPLOAD_MAX_TRIES) throw e
        this.onPieceFailed()
        await sleepMs(Math.min(1000 * 2 ** fails, 15000) * (0.5 + Math.random()))
      }
    }
  }

  /** Ask the server what it already has (resume), then list the pieces still to send. */
  private async planJob(job: number): Promise<number[]> {
    const file = this.jobs[job]
    file.state = 'up'; file.err = undefined; file.sent = 0; emitUploadChange()
    const n = this.pieceCount(job)
    let got: number[] = []
    if (n > 1) {
      try { got = (await this.request(job, '&status=1', null)).got ?? [] } catch (e) { this.failJob(job, e); return [] }
    }
    const have = new Set(got)
    let doneBytes = 0
    for (const i of have) doneBytes += Math.min(UPLOAD_PIECE_BYTES, file.size - i * UPLOAD_PIECE_BYTES)
    this.progress[job] = { done: doneBytes, inflight: new Map(), remaining: n - have.size, failed: false }
    this.updateSent(job)
    if (this.progress[job].remaining === 0) {
      try { await this.request(job, '&finish=1', null); this.finishJob(job) } catch (e) { this.failJob(job, e) }
      return []
    }
    return Array.from({ length: n }, (_, i) => i).filter(i => !have.has(i))
  }

  private async sendPiece(job: number, idx: number): Promise<void> {
    const progress = this.progress[job]
    if (progress.failed) return
    const start = idx * UPLOAD_PIECE_BYTES
    const end = Math.min(start + UPLOAD_PIECE_BYTES, this.jobs[job].size)
    const single = this.pieceCount(job) === 1
    try {
      await this.request(job, '&idx=' + idx + (single ? '&finish=1' : ''), this.jobs[job].file.slice(start, end), (x) => { progress.inflight.set(idx, x); this.updateSent(job) })
      progress.inflight.delete(idx); progress.done += end - start; this.updateSent(job); this.onPieceOk()
      if (single) this.finishJob(job)
      else if (--progress.remaining === 0) { await this.request(job, '&finish=1', null); this.finishJob(job) }
    } catch (e) {
      progress.inflight.delete(idx)
      this.failJob(job, e)
    }
  }

  /** Hand out pieces one at a time; moving to the next file asks the server about it (serialised). */
  private takePiece(): Promise<PieceRef | null> {
    const next = this.chain.then(async (): Promise<PieceRef | null> => {
      while (!this.queue.length) {
        if (this.batch.cancel || this.cursor >= this.jobs.length) return null
        const job = this.cursor++
        if (this.jobs[job].state !== 'wait') continue
        this.queue = (await this.planJob(job)).map(i => [job, i] as PieceRef)
      }
      return this.queue.shift()!
    })
    this.chain = next.catch(() => null)
    return next
  }

  private async worker(): Promise<void> {
    try {
      while (this.active <= this.target) {
        const piece = await this.takePiece()
        if (!piece) { this.exhausted = true; break }
        await this.sendPiece(piece[0], piece[1])
      }
    } finally {
      this.active--
      if (this.exhausted && this.active === 0) this.finishAll()
      else this.spawn()
    }
  }

  private spawn(): void {
    while (!this.exhausted && this.active < this.target) { this.active++; void this.worker() }
  }
}
