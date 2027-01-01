import { useEffect, useState } from 'react'
import { cwdOf } from '../sessions/sessionRows.js'
import { appCtx } from '../state/appContext.js'
import type { SessionRow } from '../types.js'

/**
 * dsh's model choice belongs to a session, so the project composer keeps one
 * empty draft chat in the project folder: reuse the blank one there, else
 * create it. Sending goes into this draft; blank chats stay out of "Recent".
 * The reuse check goes through dsh's own create(sessionId) so blankness is
 * re-validated under its writer — two views opening the same project at once
 * cannot mint two drafts (the old snapshot-find-then-create raced).
 */
export function useDraftSession(cwd: string | undefined): string | null {
  const [id, setId] = useState<string | null>(null)
  useEffect(() => {
    setId(null)
    if (!cwd) return
    let live = true
    const rows = Object.values(appCtx!.sessions.list.getSnapshot().byId) as SessionRow[]
    const blank = rows.find(r => r.blank && r.origin !== 'subagent' && cwdOf(r) === cwd)
    void (appCtx!.get('sessions') as any)
      .create({ cwd, ...(blank ? { sessionId: blank.id } : {}) })
      .then((nid: string) => { if (live) setId(nid) })
      .catch(() => { if (live && blank) setId(blank.id) })
    return () => { live = false }
  }, [cwd])
  return id
}
