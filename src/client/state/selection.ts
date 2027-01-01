import { useSyncExternalStore } from 'react'

// Shared selection store — lets the panel remember which project is open.
export let selectedSlug: string | null = null

export const selectionListeners = new Set<() => void>()

export function selectProject(slug: string | null): void {
  if (selectedSlug === slug) return
  selectedSlug = slug
  for (const l of selectionListeners) l()
}

/** Slug (or `owner:slug` ref) of the open project; null on the tiles page. */
export function getSelectedSlug(): string | null { return selectedSlug }

export function subscribeSelection(cb: () => void): () => void {
  selectionListeners.add(cb)
  return () => { selectionListeners.delete(cb) }
}

export function useSelection(): string | null {
  return useSyncExternalStore(subscribeSelection, () => selectedSlug, () => selectedSlug)
}
