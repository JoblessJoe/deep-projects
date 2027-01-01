import { useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { getJson } from '../api/hostApi.js'
import { ErrorBox } from '../components/ErrorBox.js'
import { CreateForm } from '../dialogs/CreateForm.js'
import { ProjectTile } from './ProjectTile.js'
import { ProjectsToolbar } from './ProjectsToolbar.js'
import { SharedProjectTile } from './SharedProjectTile.js'
import { lastActive } from '../sessions/sessionRows.js'
import { pendingRequests } from '../state/pendingRequests.js'
import { notifyProjectsChanged, useOnProjectsChanged } from '../state/projectsChanged.js'
import { selectProject } from '../state/selection.js'
import { sharingEnabled } from '../state/sharing.js'
import type { ProjectRow, SessionRow, SharedRow, Translate } from '../types.js'

// Projects page: header (tabs, search, sort, new) + 2-column tile grid
export function ProjectsGrid({ t, allSessions }: { t: Translate; allSessions: SessionRow[] }): ReactNode {
  const [rows, setRows] = useState<ProjectRow[] | null>(null)
  const [shared, setShared] = useState<SharedRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const checkCreate = useCallback(() => { if (pendingRequests.create) { pendingRequests.create = false; setCreating(true) } }, [])
  useEffect(checkCreate, [checkCreate])
  useOnProjectsChanged(checkCreate)
  const [archived, setArchived] = useState(false)
  const [byName, setByName] = useState(false)

  const load = useCallback(() => {
    setError(null)
    getJson('list')
      .then((d) => { setRows(Array.isArray(d?.projects) ? d.projects : []); setShared(Array.isArray(d?.shared) ? d.shared : []) })
      .catch(() => setError(t('error.generic')))
  }, [t])
  useEffect(load, [load])
  useOnProjectsChanged(load)

  const f = (filter ?? '').trim().toLowerCase()
  const visible = (rows ?? [])
    .filter(p => !!p.archived === archived)
    .filter(p => !f || p.name.toLowerCase().includes(f) || (p.description ?? '').toLowerCase().includes(f))
    .map(p => ({ p, at: lastActive(p, allSessions) }))
    .sort((a, b) => Number(!!b.p.starred) - Number(!!a.p.starred) || (byName ? a.p.name.localeCompare(b.p.name) : b.at - a.at))

  return (
    <div className="dshpx-page-inner">
      <h1 className="dshpx-page-title">{t('tree.title')}</h1>
      <ProjectsToolbar
        t={t} archived={archived} onArchivedChange={setArchived} filter={filter} onFilterChange={setFilter}
        byName={byName} onToggleSort={() => setByName(v => !v)} onCreate={() => setCreating(true)}
      />

      {creating && (
        <CreateForm t={t} onDone={(p) => { setCreating(false); notifyProjectsChanged(); selectProject(p.slug) }} onCancel={() => setCreating(false)} />
      )}
      {error && <ErrorBox t={t} message={error} onRetry={load} />}
      {!error && rows === null && <p className="dshpx-muted">{t('loading')}</p>}
      {!error && rows !== null && visible.length === 0 && (
        <p className="dshpx-muted">{rows.length === 0 ? t('empty.hint') : '—'}</p>
      )}

      <div className="dshpx-tiles">
        {visible.map(({ p, at }) => <ProjectTile key={p.slug} t={t} project={p} lastActiveAt={at} />)}
      </div>

      {sharingEnabled && !archived && shared.length > 0 && (
        <>
          <h2 className="dshpx-recent-h">{t('shared.title')}</h2>
          <div className="dshpx-tiles">
            {shared.filter(p => !f || p.name.toLowerCase().includes(f)).map(p => <SharedProjectTile key={p.ref} t={t} project={p} />)}
          </div>
        </>
      )}
    </div>
  )
}
