import { useEffect } from 'react'

// Change bus: any view that mutates a project calls notifyProjectsChanged(); every
// list/detail view reloads. pendingRequests (below) carries one-shot asks such as
// "open the inline editor" (set from the "…" menu).
export const projectsChangedListeners = new Set<() => void>()

export function notifyProjectsChanged(): void { for (const fn of projectsChangedListeners) fn() }

export function useOnProjectsChanged(fn: () => void): void {
  useEffect(() => { projectsChangedListeners.add(fn); return () => { projectsChangedListeners.delete(fn) } }, [fn])
}
