import { mkdir, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { invalidateUsage } from '../quota/index.js'
import { loadFullState, saveState } from './projectState.js'
import { withRootLock } from './rootLock.js'
import { assertSlug } from './slug.js'

export async function deleteProject(root: string, slug: string): Promise<void> {
  assertSlug(slug)
  await withRootLock(root, async () => {
    const state = await loadFullState(root)
    if (!state.records.some(r => r.slug === slug)) throw new Error('no such project')
    state.records = state.records.filter(r => r.slug !== slug)
    // chats assigned to a deleted project fall out of it (cwd stays; the client
    // then shows them as plain chats until moved again)
    state.assignments = state.assignments.filter(a => a.slug !== slug)
    await saveState(root, state)
    // recoverable for 14 days (gcRoot purges): a prompt-injected or mistaken delete is not final
    await mkdir(join(root, '.trash'), { recursive: true })
    await rename(join(root, slug), join(root, '.trash', `${slug}-${Date.now()}`)).catch(() => rm(join(root, slug), { recursive: true, force: true }))
    invalidateUsage(root)
  })
}
