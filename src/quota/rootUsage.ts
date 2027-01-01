import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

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
