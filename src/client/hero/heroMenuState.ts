import { useSyncExternalStore } from 'react'

export const heroMenu = { open: false, anchor: null as HTMLElement | null, selected: undefined as string | undefined, subs: new Set<() => void>() }

export function setHeroMenu(open: boolean, anchor?: HTMLElement | null, selected?: string): void {
  heroMenu.open = open
  if (anchor !== undefined) heroMenu.anchor = anchor
  if (selected !== undefined || open) heroMenu.selected = selected
  for (const fn of heroMenu.subs) fn()
}

export function useHeroMenuOpen(): boolean {
  return useSyncExternalStore((cb) => { heroMenu.subs.add(cb); return () => { heroMenu.subs.delete(cb) } }, () => heroMenu.open)
}
