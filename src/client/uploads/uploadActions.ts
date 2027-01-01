import type { FileToUpload } from './droppedFiles.js'
import { runUploadBatch } from './runUploadBatch.js'
import { emitUploadChange, uploadBatches, uploadRefreshers } from './uploadStore.js'
import type { UploadBatch, UploadJob } from './uploadTypes.js'

export async function runUploadsToCompletion(b: UploadBatch): Promise<void> {
  b.running = true; emitUploadChange()
  try {
    for (;;) {
      await runUploadBatch(b)
      if (!b.more.length) break
      b.jobs.push(...b.more.splice(0))
    }
  } finally {
    if (b.cancel) for (const j of b.jobs) if (j.state === 'wait' || j.state === 'up') { j.state = 'err'; j.err = 'cancelled' }
    b.cancel = false; b.running = false; emitUploadChange()
    uploadRefreshers.get(b.slug)?.()
  }
}

export function startUploads(slug: string, items: FileToUpload[]): void {
  const jobs: UploadJob[] = items.filter(i => i.file.size > 0)
    .map(i => ({ path: i.path, size: i.file.size, sent: 0, state: 'wait' as const, file: i.file }))
  if (!jobs.length) return
  const prev = uploadBatches.get(slug)
  if (prev?.running) { prev.more.push(...jobs); emitUploadChange(); return } // joins the running batch
  const b: UploadBatch = { slug, jobs, more: [], t0: Date.now(), running: false, cancel: false, live: new Set() }
  uploadBatches.set(slug, b)
  void runUploadsToCompletion(b)
}

export function retryUploads(slug: string): void {
  const b = uploadBatches.get(slug)
  if (!b || b.running) return
  for (const j of b.jobs) if (j.state === 'err') { j.state = 'wait'; j.err = undefined }
  b.t0 = Date.now()
  void runUploadsToCompletion(b)
}

export function cancelUploads(slug: string): void {
  const b = uploadBatches.get(slug)
  if (!b?.running) return
  b.cancel = true
  b.live.forEach(x => x.abort())
}

export function clearUploads(slug: string): void {
  if (!uploadBatches.get(slug)?.running) { uploadBatches.delete(slug); emitUploadChange() }
}
