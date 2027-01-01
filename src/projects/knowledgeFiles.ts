// Knowledge files inside <project>/knowledge/: listing, import, delete, name checks.
import { cp, lstat, mkdir, readdir, realpath, rm, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { checkFileSize, checkQuota, invalidateUsage } from '../quota.js'
import { KNOWLEDGE_DIR } from './constants.js'
import { listProjects } from './projectState.js'
import { assertSlug } from './slug.js'
import type { KnowledgeFile } from './types.js'

/** Recursive file list of a folder (relative paths, '/'-separated, dot files skipped). */
async function listFilesRecursively(dir: string, rel = ''): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...await listFilesRecursively(dir, r))
    else if (e.isFile()) out.push(r)
  }
  return out
}
export async function treeSize(dir: string): Promise<number> {
  let n = 0
  for (const f of await listFilesRecursively(dir)) n += (await stat(join(dir, f))).size
  return n
}


/** Files and folders directly inside a project's knowledge/ (dot files hidden; folders carry their total size). */
export async function listKnowledgeFiles(root: string, slug: string): Promise<KnowledgeFile[]> {
  try {
    const files = (await readdir(join(root, slug, KNOWLEDGE_DIR))).filter(f => !f.startsWith('.'))
    return (await Promise.all(files.map(async f => {
      const st = await stat(join(root, slug, KNOWLEDGE_DIR, f))
      if (st.isDirectory()) return { name: f, size: await treeSize(join(root, slug, KNOWLEDGE_DIR, f)), mtime: st.mtimeMs, dir: true }
      if (!st.isFile()) return null
      return { name: f, size: st.size, mtime: st.mtimeMs }
    }))).filter(Boolean) as KnowledgeFile[]
  } catch { return [] /* no knowledge dir yet */ }
}

/** Copy a file (or directory) into <root>/<slug>/knowledge/. Returns the stored name. */
export async function importKnowledge(
  root: string, slug: string, src: string,
): Promise<string> {
  assertSlug(slug)
  const rec = (await listProjects(root)).find(r => r.slug === slug)
  if (!rec) throw new Error('no such project')
  const destDir = join(root, slug, KNOWLEDGE_DIR)
  await mkdir(destDir, { recursive: true })
  const name = basename(src)
  const dest = join(destDir, name)
  // symlinks are refused: they would point outside the project and be followed by search/read
  const srcStat = await lstat(src)
  if (srcStat.isSymbolicLink()) throw new Error('symlinks are not allowed')
  if (srcStat.isFile()) checkFileSize(srcStat.size)
  await checkQuota(root, srcStat.isDirectory() ? await treeSize(src) : srcStat.size)
  // overwrite silently — re-uploading the same file is an update
  await cp(src, dest, { recursive: true, filter: async (s) => !(await lstat(s)).isSymbolicLink() })
  invalidateUsage(root)
  return name
}

/** A knowledge file name: plain, or a relative path from a folder upload. Every segment is a plain
 *  name (not empty, no leading dot so no `..`), no backslash, no NUL. */
export function validKnowledgeName(name: unknown): name is string {
  return typeof name === 'string' && !!name && !/[\\\0]/.test(name) && name.split('/').every(x => x && !x.startsWith('.'))
}

/** A (symlinked) folder inside knowledge/ must not lead out of the project: realpath the directory. */
export async function assertInsideKnowledge(root: string, slug: string, dir: string): Promise<void> {
  const base = await realpath(join(root, slug, KNOWLEDGE_DIR)).catch(() => null)
  if (base === null) return // no knowledge dir yet: nothing to escape through
  const real = await realpath(dir).catch(() => null)
  if (real !== null && real !== base && !real.startsWith(base + '/')) throw new Error('invalid file name')
}

export async function deleteKnowledge(
  root: string, slug: string, name: string,
): Promise<void> {
  assertSlug(slug)
  const rec = (await listProjects(root)).find(r => r.slug === slug)
  if (!rec) throw new Error('no such project')
  if (!validKnowledgeName(name)) throw new Error('invalid file name')
  const target = join(root, slug, KNOWLEDGE_DIR, ...name.split('/'))
  await assertInsideKnowledge(root, slug, dirname(target))
  await rm(target, { recursive: true, force: true })
  invalidateUsage(root)
}
