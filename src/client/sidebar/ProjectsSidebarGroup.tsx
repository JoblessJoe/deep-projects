import { useEffect, useMemo, useState, useSyncExternalStore, useCallback } from 'react'
import type { ReactNode } from 'react'
import { IconNewChatOutlineRegular as NewChatIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { getJson } from '../api/hostApi.js'
import { LeadSlot } from '../components/LeadSlot.js'
import { MoreButton } from '../components/MoreButton.js'
import { openChatMenu, openProjectMenu, showProject } from '../menus/contextMenus.js'
import { ChatStatusDot } from '../sessions/ChatStatusDot.js'
import { openChat, startProjectChat } from '../sessions/chatActions.js'
import { EMPTY_SESSIONS, sessionTitle, sessionsFor } from '../sessions/sessionRows.js'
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
  const openProject = showProject

  return (
    <nav className="dshpx-side" aria-label={t('nav')}>
      {rows.map((p) => {
        const isOpen = expanded.has(p.slug)
        const chats = sessionsFor(p, allSessions)
        return (
          <div key={p.slug}>
            <div
              className={`dshpx-side-row${isOpen ? ' dshpx-side-row-open' : ''}`}
              role="button"
              tabIndex={0}
              aria-expanded={isOpen}
              title={p.name}
              onClick={() => openProject(p.slug)}
              onKeyDown={(e) => { if (e.key === 'Enter') openProject(p.slug) }}
            >
              <LeadSlot open={isOpen} onToggle={() => toggle(p.slug)} label={isOpen ? t('tree.collapse') : t('tree.expand')} />
              <span className="dshpx-side-row-name">{p.name}</span>
              <span className="dshpx-side-actions">
                <MoreButton label={t('menu.more')} onClick={(e) => openProjectMenu(e, p)} />
                <button
                  className="dshpx-icon-btn"
                  title={t('row.newChat')}
                  disabled={!p.path}
                  onClick={(e) => { e.stopPropagation(); if (p.path) void startProjectChat(p.path) }}
                >
                  <NewChatIcon size={16} />
                </button>
              </span>
            </div>
            {isOpen && (
              <div className="dshpx-side-children">
                {chats.length === 0 && (
                  <span className="dshpx-empty">{t('sessions.empty')}</span>
                )}
                {chats.map((r) => (
                  <div key={r.id} className="dshpx-side-child" role="button" tabIndex={0} onClick={() => openChat(r.id)} onKeyDown={(e) => { if (e.key === 'Enter') openChat(r.id) }} title={sessionTitle(r, t)}>
                    <ChatStatusDot sessionId={r.id} />
                    <span className="dshpx-side-child-title">{sessionTitle(r, t)}</span>
                    <span className="dshpx-side-actions"><MoreButton label={t('menu.more')} onClick={(e) => openChatMenu(e, r.id, sessionTitle(r, t))} /></span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}
