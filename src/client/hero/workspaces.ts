import { appCtx } from '../state/appContext.js'
import type { WorkspaceItem } from '../types.js'

export function workspaceList(): { phase: string; items: WorkspaceItem[] } | undefined {
  return (appCtx?.get('workspaces') as any)?.list.getSnapshot()
}

export function workspaceTitle(title: string, localizedDefault: string): string {
  return title === 'default-workspace' ? localizedDefault : title
}
