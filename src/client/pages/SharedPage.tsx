import { useEffect, useState, useCallback, useRef } from 'react'
import type { ReactNode } from 'react'
import { IconNewChatOutlineRegular as NewChatIcon, IconChevronLeftOutlineRegular as BackIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { getJson } from '../api/hostApi.js'
import { ErrorBox } from '../components/ErrorBox.js'
import { SharedProjectSections } from './SharedProjectSections.js'
import { useOnProjectsChanged } from '../state/projectsChanged.js'
import { selectProject } from '../state/selection.js'
import type { ProjectDetail, Translate } from '../types.js'

/** Read-only view of a project shared with me: goal, instructions, memory, file names. No edit, no chat. */
export function SharedPage({ t, refId }: { t: Translate; refId: string }): ReactNode {
  const [detail, setDetail] = useState<ProjectDetail | null>(null)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const cur = useRef(refId)
  cur.current = refId
  const load = useCallback(() => {
    setError(null)
    const r = encodeURIComponent(refId)
    const stale = () => cur.current !== refId // a newer project was opened meanwhile
    Promise.all([getJson('detail?slug=' + r), getJson('notes?slug=' + r)])
      .then(([d, n]) => {
        if (stale()) return
        if (d?.ok && d.project) { setDetail(d.project); setNotes(n?.notes ?? '') }
        else setError(d?.code === 'notFound' ? t('shared.gone') : t('error.generic'))
      })
      .catch(() => { if (!stale()) setError(t('error.generic')) })
  }, [refId, t])
  useEffect(() => { setDetail(null); setNotes('') }, [refId])
  useEffect(load, [load])
  useOnProjectsChanged(load)
  const lines = notes.split('\n').filter(l => l.trim())
  return (
    <>
      <div className="dshpx-crumbs">
        <button type="button" className="dshpx-icon-btn dshpx-back" title={t('detail.back')} aria-label={t('detail.back')} onClick={() => selectProject(null)}><BackIcon size={16} /></button>
        <button type="button" className="dshpx-crumb" onClick={() => selectProject(null)}>{t('tree.title')}</button>
        <span className="dshpx-crumb-sep">/</span>
        <span className="dshpx-crumb dshpx-crumb-cur">{detail?.name ?? refId}</span>
      </div>
      <div className="dshpx-page-inner">
        {error && <ErrorBox t={t} message={error} onRetry={load} />}
        {!error && detail === null && <p className="dshpx-muted">{t('loading')}</p>}
        {!error && detail !== null && (
          <div className="dshpx-grid">
            <div className="dshpx-head">
              <div className="dshpx-head-row">
                <h1 className="dshpx-h1">{detail.name}</h1>
                <div className="dshpx-head-actions">
                  <span className="dshpx-badge">{t('shared.badge')}</span>
                  <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" type="button" disabled title={t('shared.noChat')}>
                    <NewChatIcon size={14} />{t('detail.newChat')}
                  </button>
                </div>
              </div>
              <p className="dshpx-desc">{t('shared.by').replace('{owner}', refId.slice(0, refId.indexOf(':')))}{detail.description ? ' · ' + detail.description : ''}</p>
              {detail.goal && <div className="dshpx-goal"><span className="dshpx-goal-label">{t('goal.title')}</span><p>{detail.goal}</p></div>}
            </div>
            <SharedProjectSections t={t} detail={detail} lines={lines} />
          </div>
        )}
      </div>
    </>
  )
}
