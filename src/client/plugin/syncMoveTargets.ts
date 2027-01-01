import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { getJson } from '../api/hostApi.js'
import { setMoveTargets } from '../state/moveTargets.js'
import { projectsChangedListeners } from '../state/projectsChanged.js'

/** Keeps the list of projects a chat can be moved into fresh. */
export function syncMoveTargets(ctx: ClientContext): void {
  // Move targets for the chat "…" menu, kept fresh via the change bus. Wrapped
  // in an effect so hot reload removes the old listener (a bare
  // projectsChangedListeners.add would leak one fetch-per-reload forever).
  ctx.effect(() => {
    const loadTargets = (): void => {
      getJson('list').then((r) => { setMoveTargets(r?.ok ? (r.projects ?? []) : []) }).catch(() => {})
    }
    loadTargets()
    projectsChangedListeners.add(loadTargets)
    return () => { projectsChangedListeners.delete(loadTargets) }
  }, 'deep-projects: move targets')
}
