import { useSyncExternalStore, useEffect, useState, useCallback, useMemo } from 'react'
import type { ReactNode } from 'react'
import { getJson } from '../api/hostApi.js'
import { EMPTY_SESSIONS, sessionsFor } from '../sessions/sessionRows.js'
import { SidebarProjectRow } from './SidebarProjectRow.js'
import { appCtx } from '../state/appContext.js'
import { useAssignments } from '../state/chatAssignments.js'
import { useOnProjectsChanged } from '../state/projectsChanged.js'
import { useSelection } from '../state/selection.js'
import type { ProjectRow, SessionRow } from '../types.js'

// Sidebar group: pinned projects in the sidebar column.
// Mounted by mountSidebarSeat right above dsh's workspace list:
// sits between the panel buttons and the session list. Row click opens the
// project page; the arrow (shown on hover) expands its chats. Only pinned projects appear — pin a project to list it here.
export function ProjectsSidebarGroup(): ReactNode {
  useAssignments() // chat children re-render when a move records a new assignment
  const [rows, setRows] = useState<ProjectRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const selected = useSelection()
  const t = appCtx?.locale.bind('projects')

  const load = useCallback(() => {
    setError(null)
    getJson('list')
      .then((d) => {
        const list: ProjectRow[] = Array.isArray(d?.projects) ? d.projects : []
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        setRows(list.filter(p => p.starred && !p.archived))
      })
      .catch(() => {
        if (t) setError(t('error.generic'))
        setRows([])
      })
  }, [t])

  // Mount, and again whenever the selected project changes (pin toggles
  // happen in the detail pane and must surface here without a refresh).
  useEffect(() => { load() }, [load, selected])
  useOnProjectsChanged(load)

  // Sessions snapshot for chat children — always mounted so hook order stays
  // stable across the conditional returns below.
  const list = appCtx?.sessions.list
  const snapshot = useSyncExternalStore(
    (cb) => list?.subscribe(cb) ?? (() => () => {}),
    () => list?.getSnapshot() ?? EMPTY_SESSIONS,
  )
  const allSessions = useMemo(
    () => Object.values(snapshot.byId) as SessionRow[],
    [snapshot],
  )

  if (!t) return null
  if (error) return <span style={{ padding: '2px 8px', fontSize: 12, opacity: 0.7 }} title={t('error.generic')}>⚠</span>
  if (rows === null) return null
  if (rows.length === 0) return null

  const toggle = (slug: string) => {
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(slug)) next.delete(slug); else next.add(slug)
      return next
    })
  }

  return (
    <nav className="dshpx-side" aria-label={t('nav')}>
      {rows.map((p) => (
        <SidebarProjectRow
          key={p.slug} t={t} project={p} open={expanded.has(p.slug)}
          chats={sessionsFor(p, allSessions)} onToggle={() => toggle(p.slug)}
        />
      ))}
    </nav>
  )
}
