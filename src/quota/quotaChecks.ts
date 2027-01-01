import { QuotaError } from './QuotaError.js'
import { limits } from './limits.js'
import { holdReservation, reservedBy } from './reservations.js'
import { rootUsage } from './rootUsage.js'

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
  holdReservation(root, key, bytes, ttl)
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

/** Usage block for /list. bytes is only measured when a byte quota is on (the walk costs). */
export async function usageInfo(root: string, projects: number) {
  const l = limits()
  return { bytes: l.bytes ? await rootUsage(root) : null, projects, limits: l }
}
