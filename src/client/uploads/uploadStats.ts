import type { UploadBatch } from './uploadTypes.js'

export function formatEta(sec: number): string {
  if (sec < 60) return Math.ceil(sec) + 's'
  if (sec < 3600) return Math.ceil(sec / 60) + ' min'
  return Math.floor(sec / 3600) + ' h ' + Math.ceil((sec % 3600) / 60) + ' min'
}

export function batchStats(b: UploadBatch) {
  const all = [...b.jobs, ...b.more]
  const size = all.reduce((a, j) => a + j.size, 0)
  const sent = all.reduce((a, j) => a + (j.state === 'done' ? j.size : j.sent), 0)
  const secs = Math.max((Date.now() - b.t0) / 1000, 0.001)
  const speed = sent / secs
  return {
    all, size, sent, speed,
    pct: size ? Math.floor((100 * sent) / size) : 0,
    files: all.filter(j => j.state === 'done').length,
    failed: all.filter(j => j.state === 'err').length,
    eta: speed > 0 && b.running ? formatEta((size - sent) / speed) : '',
  }
}
