import { mkdir, rm, readdir, stat, cp } from 'node:fs/promises'
import { join } from 'node:path'
import { assertSlug } from './slug.js'

const HISTORY_DIR = '.history'
const HISTORY_KEEP = 10

/** Copy <project>/<name> to <project>/.history/<name>.<timestamp> (newest 10 kept) before an overwrite.
 *  Call inside withRootLock. No-op when the file does not exist yet. */
export async function snapshotFile(root: string, slug: string, name: string): Promise<void> {
  assertSlug(slug)
  const src = join(root, slug, name)
  try { await stat(src) } catch { return }
  const dir = join(root, slug, HISTORY_DIR)
  await mkdir(dir, { recursive: true })
  const base = `${name}.${new Date().toISOString().replace(/[:.]/g, '-')}`
  let dest = join(dir, base)
  for (let i = 1; await stat(dest).then(() => true, () => false); i++) dest = join(dir, `${base}-${i}`) // same-ms overwrite
  await cp(src, dest)
  const old = (await readdir(dir)).filter(f => f.startsWith(name + '.')).sort()
  for (const f of old.slice(0, Math.max(0, old.length - HISTORY_KEEP))) await rm(join(dir, f), { force: true })
}
