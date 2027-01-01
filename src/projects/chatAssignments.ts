// Which chat (session) was explicitly moved into which project.
import { assertSlug } from './slug.js'
import { withRootLock } from './rootLock.js'
import { loadFullState, saveState } from './projectState.js'
import type { ChatAssignment } from './types.js'

/** Record that a chat was explicitly moved into (slug) or out of (null) a project. */
export async function setChatProject(root: string, sessionId: string, slug: string | null): Promise<void> {
  await withRootLock(root, async () => {
    const state = await loadFullState(root)
    if (slug !== null) {
      assertSlug(slug)
      if (!state.records.some(r => r.slug === slug)) throw new Error('no such project')
    }
    const at = new Date().toISOString()
    const rest = state.assignments.filter(a => a.sessionId !== sessionId)
    await saveState(root, {
      version: 1,
      records: state.records,
      assignments: slug === null ? rest : [...rest, { sessionId, slug, at }],
    })
  })
}

/** All recorded chat→project assignments (newest wins per session). */
export async function listChatProjects(root: string): Promise<ChatAssignment[]> {
  return (await loadFullState(root)).assignments
}

/** Drop assignments for sessions that no longer exist (best-effort caller hook). */
export async function pruneChatProjects(root: string, liveSessionIds: readonly string[]): Promise<void> {
  await withRootLock(root, async () => {
    const state = await loadFullState(root)
    if (liveSessionIds.length === 0) return // empty list = caller error, never wipe
    const live = new Set(liveSessionIds)
    const cutoff = Date.now() - 24 * 3600_000
    // only old assignments can be dropped: a fresh chat may not be in the client's list yet
    const kept = state.assignments.filter(a => live.has(a.sessionId) || Date.parse(a.at) > cutoff)
    if (kept.length !== state.assignments.length) {
      await saveState(root, { version: 1, records: state.records, assignments: kept })
    }
  })
}
