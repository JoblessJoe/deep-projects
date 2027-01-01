import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { checkProjectCount, checkQuota } from '../quota/index.js'
import { writeFileAtomically } from './atomicWrite.js'
import { AGENTS_NAME, DEFAULT_AGENTS, KNOWLEDGE_DIR } from './constants.js'
import { loadFullState, saveState } from './projectState.js'
import { withRootLock } from './rootLock.js'
import { slugify } from './slug.js'
import type { CreateResult } from './types.js'

export async function createProject(
  root: string, name: string, description: string,
): Promise<CreateResult> {
  if (typeof name !== 'string' || typeof description !== 'string') throw new Error('name and description must be strings')
  if (description.length > 500) throw new Error('description too long (max 500)')
  return withRootLock(root, async () => {
    const state = await loadFullState(root)
    checkProjectCount(state.records.length)
    await checkQuota(root, description.length)
    const slugs = new Set(state.records.map(r => r.slug))
    let slug = slugify(name)
    if (slugs.has(slug)) {
      // find first free variant (inside the lock: no TOCTOU against concurrent creates)
      let n = 2
      const base = slug
      const next = () => `${base.slice(0, 60 - String(n).length - 1)}-${n}`
      while (slugs.has(next())) n++
      slug = next()
    }
    const dir = join(root, slug)
    await mkdir(join(dir, KNOWLEDGE_DIR), { recursive: true })
    await writeFileAtomically(join(dir, AGENTS_NAME), DEFAULT_AGENTS)
    const createdAt = new Date().toISOString()
    if (description.trim()) {
      await writeFileAtomically(join(dir, 'README.md'), description.trim() + '\n')
    }
    state.records.push({ slug, name: name.trim(), description: description.trim() || undefined, createdAt })
    await saveState(root, state)
    return { slug, name: name.trim(), description: description.trim(), createdAt }
  })
}
