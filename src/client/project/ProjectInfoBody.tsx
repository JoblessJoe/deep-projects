import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { getJson } from '../api/hostApi.js'
import { ProjectContent } from './ProjectContent.js'
import { projectOfSession } from '../sessions/sessionRows.js'
import { useAssignments } from '../state/chatAssignments.js'
import { projectsChangedListeners } from '../state/projectsChanged.js'
import type { ProjectRow, SessionRow } from '../types.js'

/**
 * Right-sidebar "Project" tab body. The tab is opened for the session whose cwd
 * maps to a project; it resolves that project from the session's cwd and renders
 * the shared content in the narrow tab column.
 */
export function ProjectInfoBody(props: PropsRuntime<'sidebar.right.pane.tab'> & PropsLocale<'projects'>): ReactNode {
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

  const project = useMemo(() => projectOfSession(rows ?? [], row) ?? null, [rows, row])

  return (
    <div className="dshpx-tabpane">
      <div className="dshpx-detail-inner">
        {rows === null && <p className="dshpx-muted">{t('loading')}</p>}
        {rows !== null && project === null && (
          <div className="dshpx-placeholder">
            <p className="dshpx-h1">{t('tab.project')}</p>
            <p className="dshpx-muted">{t('tab.project.hint')}</p>
          </div>
        )}
        {project !== null && (
          <>
            <p className="dshpx-hint">{t('tab.project.hint')}</p>
            <ProjectContent t={t} slug={project.slug} compact />
          </>
        )}
      </div>
    </div>
  )
}
