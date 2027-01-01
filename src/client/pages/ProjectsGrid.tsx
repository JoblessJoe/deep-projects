import { useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { IconChevronsUpDownOutlineRegular as SortIcon, IconSearchOutlineRegular as SearchIcon, IconPinFillRegular as PinFillIcon, IconGoalOutlineRegular as ProjectIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { getJson } from '../api/hostApi.js'
import { ErrorBox } from '../components/ErrorBox.js'
import { MoreButton } from '../components/MoreButton.js'
import { CreateForm } from '../dialogs/CreateForm.js'
import { shortDate } from '../format/shortDate.js'
import { openProjectMenu } from '../menus/contextMenus.js'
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
      <div className="dshpx-toolbar">
        <div className="dshpx-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!archived} className="dshpx-tab" onClick={() => setArchived(false)}>{t('grid.yours')}</button>
          <button type="button" role="tab" aria-selected={archived} className="dshpx-tab" onClick={() => setArchived(true)}>{t('tree.archived')}</button>
        </div>
        <div className="dshpx-toolbar-end">
          {filter !== null && (
            <label className="dshpx-search">
              <SearchIcon size={13} />
              <input autoFocus value={filter} placeholder={t('tree.search')} onChange={(e) => setFilter(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setFilter(null) }} />
            </label>
          )}
          <button type="button" className="dshpx-icon-btn" title={t('tree.search')} aria-pressed={filter !== null} onClick={() => setFilter(filter === null ? '' : null)}>
            <SearchIcon size={16} />
          </button>
          <button type="button" className="dshpx-icon-btn" title={byName ? t('grid.sort.name') : t('grid.sort.recent')} onClick={() => setByName(v => !v)}>
            <SortIcon size={16} />
          </button>
          <button type="button" className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" onClick={() => setCreating(true)}>{t('create.title')}</button>
        </div>
      </div>

      {creating && (
        <CreateForm t={t} onDone={(p) => { setCreating(false); notifyProjectsChanged(); selectProject(p.slug) }} onCancel={() => setCreating(false)} />
      )}
      {error && <ErrorBox t={t} message={error} onRetry={load} />}
      {!error && rows === null && <p className="dshpx-muted">{t('loading')}</p>}
      {!error && rows !== null && visible.length === 0 && (
        <p className="dshpx-muted">{rows.length === 0 ? t('empty.hint') : '—'}</p>
      )}

      <div className="dshpx-tiles">
        {visible.map(({ p, at }) => (
          <div key={p.slug} className="dshpx-tile" role="button" tabIndex={0}
            onClick={() => selectProject(p.slug)} onKeyDown={(e) => { if (e.key === 'Enter') selectProject(p.slug) }}>
            <span className="dshpx-tile-icon"><ProjectIcon size={18} /></span>
            <span className="dshpx-tile-text">
              <span className="dshpx-tile-name">{p.name}</span>
              <span className="dshpx-tile-date">{shortDate(at)}</span>
            </span>
            {p.starred && <PinFillIcon size={16} className="dshpx-tile-pin" />}
            <span className="dshpx-tile-more"><MoreButton label={t('menu.more')} onClick={(e) => openProjectMenu(e, p)} /></span>
          </div>
        ))}
      </div>

      {sharingEnabled && !archived && shared.length > 0 && (
        <>
          <h2 className="dshpx-recent-h">{t('shared.title')}</h2>
          <div className="dshpx-tiles">
            {shared.filter(p => !f || p.name.toLowerCase().includes(f)).map(p => (
              <div key={p.ref} className="dshpx-tile" role="button" tabIndex={0}
                onClick={() => selectProject(p.ref)} onKeyDown={(e) => { if (e.key === 'Enter') selectProject(p.ref) }}>
                <span className="dshpx-tile-icon"><ProjectIcon size={18} /></span>
                <span className="dshpx-tile-text">
                  <span className="dshpx-tile-name">{p.name}</span>
                  <span className="dshpx-tile-date">{t('shared.by').replace('{owner}', p.owner)}</span>
                </span>
                <span className="dshpx-badge">{t('shared.badge')}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
