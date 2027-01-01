import { useSyncExternalStore } from 'react'

/** Explicit chat→project moves recorded by the host (never guessed from cwd).
 *  A session present here belongs to `slug` (null = moved out), regardless of
 *  its folder; sessions without a record fall back to a cwd prefix match. */
export let assignments: ReadonlyMap<string, string | null> = new Map()

export const assignmentListeners = new Set<() => void>()

export function setAssignments(list: Array<{ sessionId: string; slug: string | null }>): void {
  const m = new Map<string, string | null>()
  for (const a of list) m.set(a.sessionId, a.slug) // later record wins
  assignments = m
  for (const l of assignmentListeners) l()
}

export function useAssignments(): ReadonlyMap<string, string | null> {
  return useSyncExternalStore(
    (cb) => { assignmentListeners.add(cb); return () => { assignmentListeners.delete(cb) } },
    () => assignments,
  )
}
