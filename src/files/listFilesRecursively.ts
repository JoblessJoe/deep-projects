import { readdir } from 'node:fs/promises'
import { join } from 'node:path'

/** Recursive file list of a folder (relative paths, '/'-separated, dot files skipped). */
export async function listFilesRecursively(dir: string, rel = ''): Promise<string[]> {
  const out: string[] = []
  for (const e of await readdir(join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...await listFilesRecursively(dir, r))
    else if (e.isFile()) out.push(r)
  }
  return out
}
