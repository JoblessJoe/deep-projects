import { useState } from 'react'
import type { ReactNode } from 'react'
import { IconPlusOutlineRegular as AddIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import { postJson } from '../api/hostApi.js'
import type { Translate } from '../types.js'

// Memory card — the project memory (AGENTS.local.md, auto-loaded into every
// chat). Quick-add one line, or edit the whole list; agents update it too.
export function Memory({ t, slug, notes, onSaved }: { t: Translate; slug: string; notes: string; onSaved: (notes: string) => void }): ReactNode {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const lines = notes.split('\n').filter(l => l.trim())
  const count = lines.filter(l => /^\s*[-*]\s/.test(l)).length

  const send = async (path: string, body: { text: string }) => {
    setStatus('saving')
    try {
      const d = await postJson(path + '?slug=' + encodeURIComponent(slug), body)
      if (!d?.ok) { setStatus('error'); return false }
      onSaved(d.notes ?? '')
      setStatus('idle')
      return true
    } catch { setStatus('error'); return false }
  }
  const add = async () => {
    if (text.trim() && status !== 'saving' && await send('note', { text })) setText('')
  }
  const save = async () => {
    if (draft !== null && await send('notes', { text: draft })) setDraft(null)
  }

  return (
    <section className="dshpx-card">
      <div className="dshpx-row-head">
        <h2 className="dshpx-h2">{t('memory.title')} {count > 0 && <span className="dshpx-count">{count}</span>}</h2>
        {draft === null && (
          <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => setDraft(notes)}>{t('memory.edit')}</button>
        )}
      </div>
      <p className="dshpx-hint">{t('memory.hint')}</p>
      {draft !== null ? (
        <>
          <textarea className="dshpx-textarea" value={draft} placeholder={t('memory.placeholder.edit')} onChange={(e) => setDraft(e.target.value)} autoFocus />
          <div className="dshpx-btns">
            {status === 'error' && <span className="dshpx-err">{t('note.error')}</span>}
            <button className="dshpx-btn dshpx-btn-ghost dshpx-btn-sm" onClick={() => { setDraft(null); setStatus('idle') }}>{t('create.cancel')}</button>
            <button className="dshpx-btn dshpx-btn-primary dshpx-btn-sm" disabled={status === 'saving' || draft === notes} onClick={() => void save()}>{t('instructions.save')}</button>
          </div>
        </>
      ) : (
        <>
          <div className="dshpx-input-row">
            <input
              className="dshpx-input" value={text} placeholder={t('note.placeholder')} maxLength={2000}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void add() }}
            />
            <button className="dshpx-btn dshpx-btn-primary" disabled={!text.trim() || status === 'saving'} onClick={() => void add()}>
              <AddIcon size={14} /> {t('note.add')}
            </button>
          </div>
          {status === 'error' && <span className="dshpx-err">{t('note.error')}</span>}
          {lines.length === 0 ? (
            <p className="dshpx-muted">{t('note.empty')}</p>
          ) : (
            <ul className="dshpx-notes">
              {lines.map((l, i) => {
                const h = /^(#{1,6})\s+(.*)$/.exec(l)
                if (h) return <li key={i} className={`dshpx-note-h dshpx-note-h${Math.min(h[1].length, 4)}`}>{h[2]}</li>
                const m = /^(.*?)\s*_\((\d{4}-\d\d-\d\d)\)_\s*$/.exec(l.replace(/^[-*]\s+/, ''))
                return <li key={i} className="dshpx-note">{m ? m[1] : l.replace(/^[-*]\s+/, '')}{m && <span className="dshpx-note-date">{m[2]}</span>}</li>
              })}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
