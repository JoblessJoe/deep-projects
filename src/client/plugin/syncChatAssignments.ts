import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { getJson, postJson } from '../api/hostApi.js'
import { appCtx } from '../state/appContext.js'
import { assignments, setAssignments } from '../state/chatAssignments.js'
import { projectsChangedListeners } from '../state/projectsChanged.js'

/** Loads the recorded chat→project moves and prunes records of deleted chats. */
export function syncChatAssignments(ctx: ClientContext): void {
  // Explicit chat→project assignments (the move route records them), so chat
  // matching never has to guess from cwd.
  ctx.effect(() => {
    const loadAssignments = (): void => {
      getJson('assignments')
        .then((r) => { if (r?.ok && Array.isArray(r.assignments)) setAssignments(r.assignments) })
        .catch(() => {})
    }
    loadAssignments()
    projectsChangedListeners.add(loadAssignments)
    return () => { projectsChangedListeners.delete(loadAssignments) }
  }, 'deep-projects: chat assignments')

  // W10: prune move records for chats deleted in dsh (no delete event exists
  // to hook). Only when we actually hold records, and at most once per
  // minute, so idle tabs never spam the host.
  ctx.effect(() => {
    let lastPrune = 0
    let inflight = false
    const maybePrune = (): void => {
      if (assignments.size === 0 || inflight) return
      const now = Date.now()
      if (now - lastPrune < 60_000) return
      lastPrune = now
      const rows = Object.keys((appCtx?.sessions.list.getSnapshot().byId ?? {}) as object)
      if (rows.length === 0) return // snapshot not ready yet — try on the next change
      inflight = true
      postJson('assignments-prune', { live: rows })
        .then((r) => { if (r?.ok) { lastPrune = Date.now(); loadAssignmentsOnce() } })
        .catch(() => {})
        .finally(() => { inflight = false })
    }
    const loadAssignmentsOnce = (): void => {
      getJson('assignments')
        .then((r) => { if (r?.ok && Array.isArray(r.assignments)) setAssignments(r.assignments) })
        .catch(() => {})
    }
    const off = ctx.sessions.list.subscribe(maybePrune)
    maybePrune()
    return off
  }, 'deep-projects: assignment prune')
}
