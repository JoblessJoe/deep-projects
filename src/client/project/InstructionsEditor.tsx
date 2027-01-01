import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { postJson } from '../api/hostApi.js'
import type { ProjectDetail, Translate } from '../types.js'

// Instructions editor
export function InstructionsEditor({
  t, detail, onChange,
}: { t: Translate; detail: ProjectDetail; onChange: () => void }): ReactNode {
  const [text, setText] = useState(detail.instructions)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  useEffect(() => {
    setText(detail.instructions)
    setStatus('idle')
  }, [detail.slug, detail.instructions])

  const save = async () => {
    setStatus('saving')
    const d = await postJson('instructions?slug=' + encodeURIComponent(detail.slug), { text }).catch(() => null)
    setStatus(d?.ok ? 'saved' : 'error')
    if (d?.ok) onChange()
  }

  return (
    <section className="dshpx-card">
      <div className="dshpx-card-head">
        <h2 className="dshpx-h2">{t('section.instructions')}</h2>
        <p className="dshpx-hint">{t('instructions.hint')}</p>
      </div>
      <textarea
        className="dshpx-textarea" value={text}
        placeholder={t('instructions.placeholder')}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="dshpx-btns">
        {status === 'saved' && text === detail.instructions && <span className="dshpx-ok">{t('instructions.saved')}</span>}
        {status === 'error' && <span className="dshpx-err">{t('instructions.error')}</span>}
        <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={status === 'saving' || text === detail.instructions} onClick={() => void save()}>
          {t('instructions.save')}
        </button>
      </div>
    </section>
  )
}
