import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { StateDot } from '@deepseek-ai/dsh-client-ui-primitives'
import { EMPTY_SESSIONS } from './sessionRows.js'
import { appCtx } from '../state/appContext.js'
import type { ChatStatus } from '../types.js'

export const NO_STATUS: ReadonlyMap<string, ChatStatus> = new Map()

// Stable store handles: inline subscribe/getSnapshot closures would be new
// identities every render, and useSyncExternalStore resubscribes on every
// change — ChatStatusDot renders once per chat row, so keep these module-level.
export const sessionStatusStore = {
  subscribe(cb: () => void): () => void {
    const src = (appCtx?.get('uiSession') as any)?.sessionStatus
    return src?.subscribe(cb) ?? (() => {})
  },
  getSnapshot(): ReadonlyMap<string, ChatStatus> {
    return (appCtx?.get('uiSession') as any)?.sessionStatus?.getSnapshot() ?? NO_STATUS
  },
}

export const sessionListStore = {
  subscribe(cb: () => void): () => void {
    return appCtx?.sessions.list?.subscribe(cb) ?? (() => {})
  },
  getSnapshot(): any {
    return appCtx?.sessions.list?.getSnapshot() ?? EMPTY_SESSIONS
  },
}

/** dsh's sidebar status dot for a chat: orange = waits for you, spinner = running
 * (itself or a subagent), green = finished unread. Nothing when idle, like dsh. */
export function ChatStatusDot({ sessionId }: { sessionId: string }): ReactNode {
  const statuses = useSyncExternalStore(sessionStatusStore.subscribe, sessionStatusStore.getSnapshot)
  const list = useSyncExternalStore(sessionListStore.subscribe, sessionListStore.getSnapshot) as any
  const runs = (id: string) => (statuses.get(id)?.running ?? list.byId[id]?.running) === true
  const s = statuses.get(sessionId)
  const pending = ['approval', 'plan-review', 'question'].includes(s?.pendingInteraction?.kind ?? '')
  const subRunning = (list.projectionsBySession?.[sessionId]?.values?.subagentCatalog ?? []).some((c: { id: string }) => runs(c.id))
  const state = pending ? 'warning' : runs(sessionId) || subRunning ? 'ongoing' : s?.completionUnread ? 'done' : null
  return state ? <span className="dshpx-dot"><StateDot state={state} /></span> : null
}
