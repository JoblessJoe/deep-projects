import { useState } from 'react'
import type { ReactNode } from 'react'
import { postJson } from '../api/hostApi.js'
import { notifyProjectsChanged } from '../state/projectsChanged.js'
import type { ProjectDetail, Translate } from '../types.js'

export function EditProject({ t, detail, onDone }: { t: Translate; detail: ProjectDetail; onDone: () => void }): ReactNode {
  const [v, setV] = useState({ name: detail.name, description: detail.description ?? '', goal: detail.goal ?? '' })
  const [err, setErr] = useState(false)
  const save = async () => {
    const d = await postJson('rename?slug=' + encodeURIComponent(detail.slug), v).catch(() => null)
    if (!d?.ok) { setErr(true); return }
    notifyProjectsChanged(); onDone()
  }
  return (
    <div className="dshpx-head dshpx-edit">
      <label className="dshpx-label">{t('create.name')}
        <input className="dshpx-input" value={v.name} maxLength={60} autoFocus onChange={(e) => setV({ ...v, name: e.target.value })} />
      </label>
      <label className="dshpx-label">{t('create.description')}
        <input className="dshpx-input" value={v.description} placeholder={t('create.description.placeholder')} onChange={(e) => setV({ ...v, description: e.target.value })} />
      </label>
      <label className="dshpx-label">{t('goal.title')}
        <textarea className="dshpx-textarea dshpx-goal-input" value={v.goal} placeholder={t('goal.placeholder')} maxLength={2000} onChange={(e) => setV({ ...v, goal: e.target.value })} />
      </label>
      <div className="dshpx-btns">
        {err && <span className="dshpx-err">{t('create.invalid')}</span>}
        <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={onDone}>{t('create.cancel')}</button>
        <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={!v.name.trim()} onClick={() => void save()}>{t('instructions.save')}</button>
      </div>
    </div>
  )
}
