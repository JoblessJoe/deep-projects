// Orphan clean-up: old trash, abandoned upload parts, stale search-index files.
import { readdir, rm, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { KNOWLEDGE_DIR } from './constants.js'
import { isValidSlug } from './slug.js'

// --- orphan GC ---------------------------------------------------------------
const lastGc = new Map<string, number>()

/** Remove abandoned upload parts (>7d) and stale PDF text caches. Best-effort. */
export async function gcRoot(root: string): Promise<void> {
  const week = Date.now() - 7 * 86400_000
  for (const t of await readdir(join(root, '.trash')).catch(() => [] as string[])) {
    const at = Number(/-(\d{10,})$/.exec(t)?.[1]) // deletion time is in the name (rename keeps the old mtime)
    if (at && at < Date.now() - 14 * 86400_000) await rm(join(root, '.trash', t), { recursive: true, force: true })
  }
  for (const slug of await readdir(root).catch(() => [] as string[])) {
    if (!isValidSlug(slug)) continue
    const kd = join(root, slug, KNOWLEDGE_DIR)
    for (const f of await readdir(kd, { recursive: true }).catch(() => [] as string[])) {
      if (!basename(f).startsWith('.parts-')) continue
      const st = await stat(join(kd, f)).catch(() => null)
      if (st && st.mtimeMs < week) await rm(join(kd, f), { force: true })
    }
    const idx = join(root, slug, '.index')
    for (const f of await readdir(idx).catch(() => [] as string[])) {
      // <name with / as __>.<size>.<mtimeMs>.txt
      if (f.endsWith('.tmp')) { // leftovers of an interrupted index write
        const t = await stat(join(idx, f)).catch(() => null)
        if (t && t.mtimeMs < Date.now() - 3600_000) await rm(join(idx, f), { force: true })
        continue
      }
      const m = /^(.*)\.(\d+)\.(\d+)\.txt$/.exec(f)
      if (!m) continue // search.v1.json and anything else stays
      const st = await stat(join(kd, m[1].replaceAll('__', '/'))).catch(() => null)
      if (!st || st.size !== Number(m[2]) || Math.floor(st.mtimeMs) !== Number(m[3])) await rm(join(idx, f), { force: true })
    }
  }
}

/** Fire-and-forget gcRoot, at most once an hour per root. */
export function gcRootLazy(root: string, log: (e: unknown) => void = () => {}): void {
  if (Date.now() - (lastGc.get(root) ?? 0) < 3600_000) return
  lastGc.set(root, Date.now())
  void gcRoot(root).catch(log)
}
