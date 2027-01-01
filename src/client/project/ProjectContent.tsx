import { useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { getJson, postJson } from '../api/hostApi.js'
import { ErrorBox } from '../components/ErrorBox.js'
import { confirmDelete } from '../components/confirmDelete.js'
import { InstructionsEditor } from './InstructionsEditor.js'
import { KnowledgeFiles } from './KnowledgeFiles.js'
import { Memory } from './Memory.js'
import { ProjectHeader } from './ProjectHeader.js'
import { ProjectInlineEditor } from './ProjectInlineEditor.js'
import type { ProjectEdit } from './ProjectInlineEditor.js'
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
  const [editing, setEditing] = useState<ProjectEdit | null>(null)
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
            <ProjectInlineEditor
              t={t} value={editing} error={editErr} onChange={setEditing} onSave={() => void saveEdit()}
              onEscape={() => setEditing(null)} onCancel={() => { setEditing(null); setEditErr(false) }}
            />
          ) : (
            <ProjectHeader
              t={t} detail={detail} compact={compact} onEdit={setEditing}
              onTogglePin={() => void togglePin()} onRemove={() => void remove()}
            />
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
