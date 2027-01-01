import { useEffect, useRef, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { IconChevronLeftOutlineRegular as BackIcon, IconNewChatOutlineRegular as NewChatIcon, IconDeliverDocRegular as DocIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { getJson } from '../api/hostApi.js'
import { ErrorBox } from '../components/ErrorBox.js'
import { formatBytes } from '../format/formatBytes.js'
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
            <section className="dshpx-card">
              <h2 className="dshpx-h2">{t('section.instructions')}</h2>
              {detail.instructions ? <p className="dshpx-side-goal" style={{ margin: 0 }}>{detail.instructions}</p> : <p className="dshpx-muted">{t('page.notSet')}</p>}
            </section>
            <section className="dshpx-card">
              <h2 className="dshpx-h2">{t('memory.title')}</h2>
              {lines.length === 0 ? <p className="dshpx-muted">{t('note.empty')}</p> : (
                <ul className="dshpx-notes">
                  {lines.map((l, i) => {
                    const h = /^(#{1,6})\s+(.*)$/.exec(l)
                    return h ? <li key={i} className={`dshpx-note-h dshpx-note-h${Math.min(h[1].length, 4)}`}>{h[2]}</li>
                      : <li key={i} className="dshpx-note">{l.replace(/^[-*]\s+/, '')}</li>
                  })}
                </ul>
              )}
            </section>
            <section className="dshpx-card">
              <h2 className="dshpx-h2">{t('section.knowledge')}</h2>
              {detail.knowledge.length === 0 ? <p className="dshpx-muted">{t('page.files').replace('{n}', '0')}</p> : (
                <ul className="dshpx-files">
                  {detail.knowledge.map(f => (
                    <li key={f.name} className="dshpx-file">
                      <DocIcon size={15} />
                      <span className="dshpx-file-name" title={f.name}>{f.dir ? f.name + '/' : f.name}</span>
                      <span className="dshpx-file-size">{formatBytes(f.size)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  )
}
