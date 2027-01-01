import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { appCtx } from '../state/appContext.js'

/**
 * dsh's own composer model picker (the `conversation.input.model` seat),
 * rendered for the draft session. Hidden if dsh has no such seat.
 * ponytail: renders the slot entry's component directly; if dsh changes the
 * seat's props, the picker disappears and chats use dsh's default model —
 * warn once so the degradation is visible in the console.
 */
export let modelPickerWarned = false

export function ModelPicker({ sessionId }: { sessionId: string }): ReactNode {
  // dsh's picker needs the session's scope, so hold it open while shown.
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(false)
    let ref: { ready: Promise<unknown>; release(): void } | undefined
    try { ref = (appCtx!.sessions as any).retain(sessionId, { source: 'controllerOperation' }) } catch { return }
    let live = true
    ref!.ready.then(() => { if (live) setReady(true) }).catch(() => {})
    return () => { live = false; ref?.release() }
  }, [sessionId])
  const entry = (appCtx!.slots as any).entriesOfSlot?.('conversation.input.model')?.[0] as
    { component: (p: any) => ReactNode; inject?: (id: string) => Record<string, unknown> } | undefined
  const injected = useMemo(() => {
    if (!ready || !entry) return undefined
    try { return entry.inject?.(sessionId) } catch { return undefined }
  }, [entry, sessionId, ready])
  if (!entry) {
    if (!modelPickerWarned) {
      modelPickerWarned = true
      console.warn('deep-projects: no "conversation.input.model" slot found — the project composer\'s model picker is unavailable (chats use the default model).')
    }
    return null
  }
  if (!injected) return null
  const Picker = entry.component
  return <Picker locked={false} {...injected} t={appCtx!.locale.bind('model' as any)} renderSlot={(_n: string, _p: unknown, o?: { fallback?: ReactNode }) => o?.fallback ?? null} />
}
