import { useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { IconEditOutlineRegular as EditIcon, IconUnarchiveOutlineRegular as UnarchiveIcon, IconPinFillRegular as PinFillIcon, IconPinOutlineRegular as PinOutlineIcon, IconNewChatOutlineRegular as NewChatIcon, IconTrashOutlineRegular as TrashIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { getJson, postJson } from '../api/hostApi.js'
import { ErrorBox } from '../components/ErrorBox.js'
import { confirmDelete } from '../components/confirmDelete.js'
import { InstructionsEditor } from './InstructionsEditor.js'
import { KnowledgeFiles } from './KnowledgeFiles.js'
import { Memory } from './Memory.js'
import { startProjectChat } from '../sessions/chatActions.js'
import { pendingRequests } from '../state/pendingRequests.js'
import { notifyProjectsChanged, useOnProjectsChanged } from '../state/projectsChanged.js'
import { selectProject } from '../state/selection.js'
import type { ProjectDetail, Translate } from '../types.js'

/**
 * Shared project content (head + quick memory + notes + knowledge +
 * instructions). Used by the main panel's right pane and by the right-sidebar
 * "Project" tab. `compact` trims the delete control for the narrow tab.
 */
export function ProjectContent({ t, slug, compact }: { t: Translate; slug: string; compact?: boolean }): ReactNode {
  const [detail, setDetail] = useState<ProjectDetail | null>(null)
  const [notes, setNotes] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setError(null)
    Promise.all([
      getJson('detail?slug=' + encodeURIComponent(slug)),
      getJson('notes?slug=' + encodeURIComponent(slug)),
    ])
      .then(([d, n]) => {
        if (d?.ok && d.project) { setDetail(d.project); setNotes(n?.notes ?? '') }
        else setError(t('error.generic'))
      })
      .catch(() => setError(t('error.generic')))
  }, [slug, t])

  useEffect(load, [load])
  const [editing, setEditing] = useState<{ name: string; description: string; goal: string } | null>(null)
  const [editErr, setEditErr] = useState(false)
  const checkEdit = useCallback(() => {
    if (pendingRequests.edit === slug && detail) { pendingRequests.edit = null; setEditing({ name: detail.name, description: detail.description ?? '', goal: detail.goal ?? '' }) }
  }, [slug, detail])
  useEffect(checkEdit, [checkEdit])
  useOnProjectsChanged(load)
  useOnProjectsChanged(checkEdit)
  useEffect(() => { setEditing(null) }, [slug])

  const saveEdit = async () => {
    if (!detail || !editing) return
    const d = await postJson('rename?slug=' + encodeURIComponent(detail.slug), { name: editing.name, description: editing.description, goal: editing.goal }).catch(() => null)
    if (!d?.ok) { setEditErr(true); return }
    setEditErr(false); setEditing(null); notifyProjectsChanged()
  }
  const togglePin = async () => {
    if (!detail) return
    await postJson('star?slug=' + encodeURIComponent(detail.slug), { starred: !detail.starred }).catch(() => {})
    notifyProjectsChanged()
  }
  const remove = async () => {
    if (!detail) return
    if (!await confirmDelete(detail.name)) return
    await postJson('delete?force=1&slug=' + encodeURIComponent(detail.slug)).catch(() => {})
    selectProject(null)
    notifyProjectsChanged()
  }

  return (
    <>
      {error && <ErrorBox t={t} message={error} onRetry={load} />}
      {!error && detail === null && <p className="dshpx-muted">{t('loading')}</p>}

      {!error && detail !== null && (
        <>
          {editing ? (
            <div className="dshpx-head dshpx-edit">
              <input className="dshpx-input dshpx-edit-name" value={editing.name} maxLength={60} autoFocus aria-label={t('create.name')}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') void saveEdit(); if (e.key === 'Escape') setEditing(null) }} />
              <input className="dshpx-input" value={editing.description} placeholder={t('create.description.placeholder')} aria-label={t('create.description')}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') void saveEdit(); if (e.key === 'Escape') setEditing(null) }} />
              <label className="dshpx-label">{t('goal.title')}
                <textarea className="dshpx-textarea dshpx-goal-input" value={editing.goal} placeholder={t('goal.placeholder')} maxLength={2000}
                  onChange={(e) => setEditing({ ...editing, goal: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null) }} />
              </label>
              <div className="dshpx-btns">
                {editErr && <span className="dshpx-err">{t('create.invalid')}</span>}
                <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => { setEditing(null); setEditErr(false) }}>{t('create.cancel')}</button>
                <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={!editing.name.trim()} onClick={() => void saveEdit()}>{t('instructions.save')}</button>
              </div>
            </div>
          ) : (
          <div className="dshpx-head">
            <div className="dshpx-head-row">
              <h1 className="dshpx-h1">{detail.name}</h1>
              <div className="dshpx-head-actions">
                {detail.archived && (
                  <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" type="button"
                    onClick={async () => { await postJson('archive?slug=' + encodeURIComponent(detail.slug), { archived: false }).catch(() => {}); notifyProjectsChanged() }}>
                    <UnarchiveIcon size={14} /> {t('menu.unarchive')}
                  </button>
                )}
                <button className="dshpx-icon-btn" type="button" title={t('menu.edit')} onClick={() => setEditing({ name: detail.name, description: detail.description ?? '', goal: detail.goal ?? '' })}>
                  <EditIcon size={16} />
                </button>
                <button className="dshpx-icon-btn" type="button" title={detail.starred ? t('detail.unstar') : t('detail.star')} onClick={() => void togglePin()}>
                  {detail.starred ? <PinFillIcon size={16} className="dshpx-pin-on" /> : <PinOutlineIcon size={16} />}
                </button>
                {!compact && (
                  <button className="dshpx-icon-btn dshpx-icon-btn-danger" type="button" title={t('detail.delete')} onClick={() => void remove()}>
                    <TrashIcon size={16} />
                  </button>
                )}
                <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" type="button" disabled={!detail.path} onClick={() => { if (detail.path) void startProjectChat(detail.path) }}>
                  <NewChatIcon size={14} />
                  {t('detail.newChat')}
                </button>
              </div>
            </div>
            {detail.description && <p className="dshpx-desc">{detail.description}</p>}
            {detail.path && <p className="dshpx-path">{detail.path}</p>}
            {detail.goal ? (
              <div className="dshpx-goal"><span className="dshpx-goal-label">{t('goal.title')}</span><p>{detail.goal}</p></div>
            ) : (
              <button type="button" className="dshpx-goal dshpx-goal-empty" onClick={() => setEditing({ name: detail.name, description: detail.description ?? '', goal: '' })}>
                <span className="dshpx-goal-label">{t('goal.title')}</span><p>{t('goal.empty')}</p>
              </button>
            )}
          </div>
          )}

          <div className="dshpx-grid">
            <Memory t={t} slug={detail.slug} notes={notes} onSaved={setNotes} />
            <KnowledgeFiles t={t} detail={detail} onChange={load} />
          </div>

          <InstructionsEditor t={t} detail={detail} onChange={load} />
        </>
      )}
    </>
  )
}
