// The .projects.json cache: read, reconcile against the directories on disk, save.
import { mkdir, readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { STATE_NAME } from './constants.js'
import { writeFileAtomically } from './atomicWrite.js'
import { isValidSlug } from './slug.js'
import type { ChatAssignment, ProjectRecord, ProjectsState } from './types.js'

export function statePath(root: string) { return join(root, STATE_NAME) }

export async function loadState(root: string): Promise<ProjectsState> {
  try {
    const raw = await readFile(statePath(root), 'utf8')
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return { records: parsed as ProjectRecord[], assignments: [] }
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.records)) {
      return {
        version: 1,
        records: parsed.records as ProjectRecord[],
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments as ChatAssignment[] : [],
      }
    }
  } catch { /* first run or corrupt → rebuild from disk */ }
  return reconcile(root, { records: [], assignments: [] })
}

export async function saveState(root: string, state: ProjectsState): Promise<void> {
  await mkdir(root, { recursive: true })
  await writeFileAtomically(statePath(root), JSON.stringify({ version: 1, ...state }, null, 2))
}

/** Disk is truth: rebuild the cache from directories that look like projects. */
export async function reconcile(root: string, state: ProjectsState): Promise<ProjectsState> {
  const records = state.records
  let entries: string[] = []
  try {
    entries = (await readdir(root)).filter(n =>
      !n.startsWith('.') && !n.endsWith(STATE_NAME))
  } catch {
    return state
  }
  const bySlug = new Map(records.map(r => [r.slug, r]))
  const out: ProjectRecord[] = []
  for (const name of entries.sort()) {
    let st
    try {
      st = await stat(join(root, name))
      if (!st.isDirectory()) continue
    } catch { continue }
    if (!isValidSlug(name)) continue // would be listed but every action on it fails
    const existing = bySlug.get(name)
    if (existing) { out.push(existing); continue }
    // stable across reads: from the folder itself, not "now"
    const born = st.birthtimeMs > 0 ? st.birthtime : st.mtime
    out.push({
      slug: name,
      name,
      createdAt: born.toISOString(),
    })
  }
  return { ...state, records: out }
}

export async function listProjects(root: string): Promise<ProjectRecord[]> {
  return (await loadFullState(root)).records
}

/** Loaded + reconciled view. Never writes: reads can't clobber a concurrent
 *  mutation. Mutators (inside withRootLock) persist via saveState. */
export async function loadFullState(root: string): Promise<ProjectsState> {
  return reconcile(root, await loadState(root))
}
