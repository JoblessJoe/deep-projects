import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { IconFolderCloseRegular as FolderClosedIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { getJson } from '../api/hostApi.js'
import { projectOfSession } from '../sessions/sessionRows.js'
import { appCtx } from '../state/appContext.js'
import { useAssignments } from '../state/chatAssignments.js'
import { projectsChangedListeners } from '../state/projectsChanged.js'
import type { ProjectRow, SessionRow } from '../types.js'

/** Folder glyph in the chat header's utilities row, shown only when the session's cwd maps to a project.
 *  Clicking opens the project's info tab (memories, instructions, knowledge). */
export function ProjectHeaderButton(props: PropsRuntime<'conversation.session.header.utilities'>): ReactNode {
  const t = props.t
  const { sessionId, useSessions } = props
  const row = useSessions(s => s.byId[sessionId] as SessionRow | undefined)
  const [rows, setRows] = useState<ProjectRow[] | null>(null)
  useAssignments() // re-render when a move records a new assignment

  // Reload on mount AND whenever a project changes elsewhere (create/move/
  // delete/pin) — a one-shot fetch goes stale for the life of the component.
  useEffect(() => {
    let live = true
    const load = (): void => {
      getJson('list')
        .then((r) => { if (live) setRows(r?.ok ? (r.projects ?? []) : null) })
        .catch(() => { if (live) setRows(null) })
    }
    load()
    projectsChangedListeners.add(load)
    return () => { live = false; projectsChangedListeners.delete(load) }
  }, [])

  const inProject = useMemo(() => !!projectOfSession(rows ?? [], row), [rows, row])

  if (!inProject) return null
  return (
    <button
      className="dshpx-header-btn"
      type="button"
      title={t('header.open')}
      onClick={() => appCtx?.sidebarRight.openTab('project')}
    >
      <FolderClosedIcon size={16} />
    </button>
  )
}
