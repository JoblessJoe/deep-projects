// Bytes promised to uploads still in flight, per root. `ttl` entries (piece uploads, which may be
// abandoned) expire after 2 min without a refresh; the others are released in a finally.
const reserved = new Map<string, Map<string, { bytes: number; at: number; ttl: boolean }>>()
export const reservedBy = (root: string, except?: string): number => {
  const m = reserved.get(root)
  if (!m) return 0
  let n = 0
  for (const [k, v] of m) {
    if (v.ttl && Date.now() - v.at > 120_000) { m.delete(k); continue }
    if (k !== except) n += v.bytes
  }
  return n
}

export function holdReservation(root: string, key: string, bytes: number, ttl: boolean): void {
  let m = reserved.get(root)
  if (!m) reserved.set(root, m = new Map())
  m.set(key, { bytes, at: Date.now(), ttl })
}

export function release(root: string, key: string): void {
  const m = reserved.get(root)
  if (m?.delete(key) && !m.size) reserved.delete(root)
}
