import { PANEL_ID } from '../plugin/pluginConstants.js'
import { appCtx } from '../state/appContext.js'
import { selectProject } from '../state/selection.js'
import type { Menus, Point, ProjectRow } from '../types.js'

export const contextMenuService = (): Menus => (appCtx as any).contextMenus as Menus

export function pointOf(e: { currentTarget: Element }): Point {
  const r = e.currentTarget.getBoundingClientRect()
  return { x: r.left, y: r.bottom }
}

export function toggleMenu(kind: string, value: Record<string, unknown>, match: (v: any) => boolean, point: Point): void {
  const active = contextMenuService().active.getSnapshot()
  if (active?.kind === kind && match(active.value)) contextMenuService().close()
  else contextMenuService().open({ kind, value }, point)
}

/** dsh's own chat menu (rename, pin, archive, fork, …) for a session row. */
export function openChatMenu(e: { currentTarget: Element; stopPropagation(): void }, sessionId: string, displayTitle: string): void {
  e.stopPropagation()
  toggleMenu('session', { sessionId, displayTitle }, v => v.sessionId === sessionId, pointOf(e))
}

/** The project menu registered in apply() (open, new chat, edit, pin, delete). */
export function openProjectMenu(e: { currentTarget: Element; stopPropagation(): void }, p: ProjectRow): void {
  e.stopPropagation()
  toggleMenu('dsh-project', { slug: p.slug, name: p.name, path: p.path, starred: !!p.starred, archived: !!p.archived }, v => v.slug === p.slug, pointOf(e))
}

export function showProject(slug: string): void {
  selectProject(slug)
  appCtx!.layout.selectPanel(PANEL_ID)
}
