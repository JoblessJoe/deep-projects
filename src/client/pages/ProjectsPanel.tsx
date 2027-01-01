import { useMemo, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { ProjectPage } from './ProjectPage.js'
import { ProjectsGrid } from './ProjectsGrid.js'
import { SharedPage } from './SharedPage.js'
import { appCtx } from '../state/appContext.js'
import { useAssignments } from '../state/chatAssignments.js'
import { useSelection } from '../state/selection.js'
import { isRef } from '../state/sharing.js'
import type { SessionRow } from '../types.js'

export function ProjectsPanel(): ReactNode {
  useAssignments() // chat lists re-render when a move records a new assignment
  const ctx = appCtx
  if (!ctx) return null
  const t = ctx.locale.bind('projects')
  const list = ctx.sessions.list
  const snapshot = useSyncExternalStore(
    (cb) => list.subscribe(cb),
    () => list.getSnapshot(),
  )
  const allSessions = useMemo(
    () => Object.values(snapshot.byId) as SessionRow[],
    [snapshot],
  )
  const selected = useSelection()
  return (
    <div className="dshpx-root dshpx-page">
      {isRef(selected)
        ? <SharedPage t={t} refId={selected} />
        : selected
        ? <ProjectPage t={t} slug={selected} allSessions={allSessions} />
        : <ProjectsGrid t={t} allSessions={allSessions} />}
    </div>
  )
}
